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

    // Each filter is switched off by a NULL parameter, so the SQL text is fixed.
    private const string QuerySql = SelectSql + """
         WHERE (@Keyword IS NULL OR Description LIKE @Keyword)
           AND (@IsDraft IS NULL OR IsDraft = @IsDraft)
           AND (@IsPublished IS NULL OR IsPublished = @IsPublished)
           AND (@IsDiscontinued IS NULL OR IsDiscontinued = @IsDiscontinued)
         ORDER BY pkid
        """;

    public async Task<IEnumerable<PublishStatus>> QueryAsync(PublishStatusQuery query)
    {
        var keyword = string.IsNullOrWhiteSpace(query.Keyword) ? null : $"%{EscapeLike(query.Keyword.Trim())}%";
        var p = new
        {
            Keyword = keyword,
            query.IsDraft,
            query.IsPublished,
            query.IsDiscontinued,
        };

        using var conn = db.Create();
        return await conn.QueryAsync<PublishStatus>(QuerySql, p);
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
