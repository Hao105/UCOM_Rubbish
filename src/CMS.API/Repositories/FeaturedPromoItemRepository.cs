using CMS.API.Data;
using CMS.API.Models;
using CMS.API.Services;
using Dapper;
using Microsoft.Data.SqlClient;

namespace CMS.API.Repositories;

public class FeaturedPromoItemRepository(IDbConnectionFactory db, IRowAuditWriter audit) : IFeaturedPromoItemRepository
{
    private const string TableName = "FeaturedPromoItem";

    private const string SelectSql = """
        SELECT f.pkid, f.ScheduleOn, f.TrainingCenter_pkid AS TrainingCenterPkid, tc.Name AS TrainingCenterName,
               f.Slot, f.Promotion_pkid AS PromotionPkid, p.PromoCode, f.Topic, f.Description
        FROM FeaturedPromoItem f
        JOIN TrainingCenter tc ON tc.pkid = f.TrainingCenter_pkid
        JOIN Promotion2 p ON p.pkid = f.Promotion_pkid
        """;

    private const int SqlUniqueViolation = 2601;
    private const int SqlUniqueIndexViolation = 2627;

    public async Task<IEnumerable<FeaturedPromoItem>> QueryAsync(FeaturedPromoItemQuery query)
    {
        var p = new DynamicParameters();
        var where = new List<string>();

        if (query.WeekStart is { } start && query.WeekEnd is { } end)
        {
            where.Add("f.ScheduleOn BETWEEN @WeekStart AND @WeekEnd");
            p.Add("WeekStart", start);
            p.Add("WeekEnd", end);
        }
        if (query.TrainingCenterPkid is { } tc)
        {
            where.Add("f.TrainingCenter_pkid = @TrainingCenterPkid");
            p.Add("TrainingCenterPkid", tc);
        }

        var sql = SelectSql;
        if (where.Count > 0) sql += " WHERE " + string.Join(" AND ", where);
        sql += " ORDER BY f.ScheduleOn, f.TrainingCenter_pkid, f.Slot";

        using var conn = db.Create();
        return await conn.QueryAsync<FeaturedPromoItem>(sql, p);
    }

    public async Task<FeaturedPromoItem?> GetByIdAsync(int pkid)
    {
        using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<FeaturedPromoItem>($"{SelectSql} WHERE f.pkid = @pkid", new { pkid });
    }

    public async Task<int> CreateAsync(FeaturedPromoItemRequest request)
    {
        try
        {
            using var conn = db.Create();
            conn.Open();
            using var tx = conn.BeginTransaction();

            var pkid = await conn.ExecuteScalarAsync<int>("""
                INSERT INTO FeaturedPromoItem (ScheduleOn, TrainingCenter_pkid, Slot, Promotion_pkid, Topic, Description)
                VALUES (@ScheduleOn, @TrainingCenterPkid, @Slot, @PromotionPkid, @Topic, @Description);
                SELECT CAST(SCOPE_IDENTITY() AS int);
                """, Params(request), tx);

            var inserted = await LoadAsync(conn, tx, pkid);
            await audit.LogInsertAsync(conn, tx, TableName, inserted!);
            tx.Commit();
            return pkid;
        }
        catch (SqlException ex) when (ex.Number is SqlUniqueViolation or SqlUniqueIndexViolation)
        {
            throw new DuplicateFeaturedSlotException("此日期、訓練中心的同一時段已有上稿項目");
        }
    }

    public async Task<bool> UpdateAsync(FeaturedPromoItemRequest request)
    {
        try
        {
            using var conn = db.Create();
            conn.Open();
            using var tx = conn.BeginTransaction();

            var before = await LoadAsync(conn, tx, request.Pkid);
            if (before is null) return false;

            var rows = await conn.ExecuteAsync("""
                UPDATE FeaturedPromoItem
                SET ScheduleOn = @ScheduleOn, TrainingCenter_pkid = @TrainingCenterPkid, Slot = @Slot,
                    Promotion_pkid = @PromotionPkid, Topic = @Topic, Description = @Description
                WHERE pkid = @Pkid
                """, Params(request, request.Pkid), tx);
            if (rows == 0) return false;

            var after = await LoadAsync(conn, tx, request.Pkid);
            await audit.LogUpdateAsync(conn, tx, TableName, before, after!);
            tx.Commit();
            return true;
        }
        catch (SqlException ex) when (ex.Number is SqlUniqueViolation or SqlUniqueIndexViolation)
        {
            throw new DuplicateFeaturedSlotException("此日期、訓練中心的同一時段已有上稿項目");
        }
    }

    public async Task<bool> DeleteAsync(int pkid)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        var before = await LoadAsync(conn, tx, pkid);
        if (before is null) return false;
        var rows = await conn.ExecuteAsync("DELETE FROM FeaturedPromoItem WHERE pkid = @pkid", new { pkid }, tx);
        if (rows == 0) return false;
        await audit.LogDeleteAsync(conn, tx, TableName, before);
        tx.Commit();
        return true;
    }

    public async Task<PromotionLookup?> FindPromotionByCodeAsync(string promoCode)
    {
        using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<PromotionLookup>("""
            SELECT pkid AS Pkid, PromoCode, Topic
            FROM Promotion2
            WHERE PromoCode = @promoCode
            """, new { promoCode = promoCode.Trim() });
    }

    /// <summary>Reads one row inside the caller's transaction, so before/after see the same state as the change.</summary>
    private static Task<FeaturedPromoItem?> LoadAsync(System.Data.IDbConnection conn, System.Data.IDbTransaction tx, int pkid) =>
        conn.QuerySingleOrDefaultAsync<FeaturedPromoItem>($"{SelectSql} WHERE f.pkid = @pkid", new { pkid }, tx);

    private static object Params(FeaturedPromoItemRequest r, int? pkid = null) => new
    {
        Pkid = pkid ?? 0,
        ScheduleOn = r.ScheduleOn!.Value,
        r.TrainingCenterPkid,
        r.Slot,
        r.PromotionPkid,
        r.Topic,
        r.Description,
    };
}
