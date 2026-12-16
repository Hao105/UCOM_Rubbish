using CMS.API.Data;
using CMS.API.Models;
using CMS.API.Services;
using Dapper;

namespace CMS.API.Repositories;

public class PublishStatusRepository(IDbConnectionFactory db, IRowAuditWriter audit) : IPublishStatusRepository
{
    private const string SelectSql = """
        SELECT pkid, Description, IsDraft, IsPublished, IsDiscontinued
        FROM PublishStatus
        """;

    public async Task<IEnumerable<PublishStatus>> GetAllAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<PublishStatus>($"{SelectSql} ORDER BY pkid");
    }

    public async Task<IEnumerable<PublishStatus>> QueryAsync(PublishStatusQuery query)
    {
        var where = new List<string>();
        var p = new DynamicParameters();

        if (!string.IsNullOrWhiteSpace(query.Keyword))
        {
            where.Add("Description LIKE @Keyword");
            p.Add("Keyword", $"%{EscapeLike(query.Keyword.Trim())}%");
        }
        if (query.IsDraft is not null) { where.Add("IsDraft = @IsDraft"); p.Add("IsDraft", query.IsDraft); }
        if (query.IsPublished is not null) { where.Add("IsPublished = @IsPublished"); p.Add("IsPublished", query.IsPublished); }
        if (query.IsDiscontinued is not null) { where.Add("IsDiscontinued = @IsDiscontinued"); p.Add("IsDiscontinued", query.IsDiscontinued); }

        var sql = SelectSql + (where.Count > 0 ? " WHERE " + string.Join(" AND ", where) : "") + " ORDER BY pkid";
        using var conn = db.Create();
        return await conn.QueryAsync<PublishStatus>(sql, p);
    }

    public async Task<PublishStatus?> GetByIdAsync(int pkid)
    {
        using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<PublishStatus>($"{SelectSql} WHERE pkid = @pkid", new { pkid });
    }

    public async Task<bool> PkidExistsAsync(int pkid)
    {
        using var conn = db.Create();
        return await conn.ExecuteScalarAsync<bool>(
            "SELECT CASE WHEN EXISTS (SELECT 1 FROM PublishStatus WHERE pkid = @pkid) THEN 1 ELSE 0 END", new { pkid });
    }

    public async Task CreateAsync(PublishStatusRequest request)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        await conn.ExecuteAsync("""
            INSERT INTO PublishStatus (pkid, Description, IsDraft, IsPublished, IsDiscontinued)
            VALUES (@Pkid, @Description, @IsDraft, @IsPublished, @IsDiscontinued)
            """, request, tx);
        var inserted = await LoadAsync(conn, tx, request.Pkid);
        await audit.LogInsertAsync(conn, tx, "PublishStatus", inserted!);
        tx.Commit();
    }

    /// <summary>pkid identifies the row and is not changed.</summary>
    public async Task<bool> UpdateAsync(PublishStatusRequest request)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        var before = await LoadAsync(conn, tx, request.Pkid);
        if (before is null) return false;

        var rows = await conn.ExecuteAsync("""
            UPDATE PublishStatus
            SET Description = @Description, IsDraft = @IsDraft, IsPublished = @IsPublished, IsDiscontinued = @IsDiscontinued
            WHERE pkid = @Pkid
            """, request, tx);
        if (rows == 0) return false;
        var after = await LoadAsync(conn, tx, request.Pkid);
        await audit.LogUpdateAsync(conn, tx, "PublishStatus", before, after!);
        tx.Commit();
        return true;
    }

    public async Task<bool> DeleteAsync(int pkid)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        var before = await LoadAsync(conn, tx, pkid);
        if (before is null) return false;
        var rows = await conn.ExecuteAsync("DELETE FROM PublishStatus WHERE pkid = @pkid", new { pkid }, tx);
        if (rows == 0) return false;
        await audit.LogDeleteAsync(conn, tx, "PublishStatus", before);
        tx.Commit();
        return true;
    }

    private static Task<PublishStatus?> LoadAsync(System.Data.IDbConnection conn, System.Data.IDbTransaction tx, int pkid) =>
        conn.QuerySingleOrDefaultAsync<PublishStatus>($"{SelectSql} WHERE pkid = @pkid", new { pkid }, tx);

    private static string EscapeLike(string s) =>
        s.Replace("[", "[[]").Replace("%", "[%]").Replace("_", "[_]");
}
