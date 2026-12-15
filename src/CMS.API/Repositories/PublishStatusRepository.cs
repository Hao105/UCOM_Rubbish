using CMS.API.Data;
using CMS.API.Models;
using Dapper;
using Microsoft.Data.SqlClient;

namespace CMS.API.Repositories;

public class PublishStatusRepository(IDbConnectionFactory db) : IPublishStatusRepository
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
        if (query.IsDraft is not null)
        {
            where.Add("IsDraft = @IsDraft");
            p.Add("IsDraft", query.IsDraft);
        }
        if (query.IsPublished is not null)
        {
            where.Add("IsPublished = @IsPublished");
            p.Add("IsPublished", query.IsPublished);
        }
        if (query.IsDiscontinued is not null)
        {
            where.Add("IsDiscontinued = @IsDiscontinued");
            p.Add("IsDiscontinued", query.IsDiscontinued);
        }

        var sql = SelectSql
            + (where.Count > 0 ? " WHERE " + string.Join(" AND ", where) : "")
            + " ORDER BY pkid";

        using var conn = db.Create();
        return await conn.QueryAsync<PublishStatus>(sql, p);
    }

    public async Task<PublishStatus?> GetByIdAsync(byte pkid)
    {
        using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<PublishStatus>($"{SelectSql} WHERE pkid = @pkid", new { pkid });
    }

    public async Task<bool> ExistsAsync(byte pkid)
    {
        using var conn = db.Create();
        return await conn.ExecuteScalarAsync<bool>(
            "SELECT CASE WHEN EXISTS (SELECT 1 FROM PublishStatus WHERE pkid = @pkid) THEN 1 ELSE 0 END",
            new { pkid });
    }

    public async Task CreateAsync(PublishStatusRequest request)
    {
        using var conn = db.Create();
        await conn.ExecuteAsync("""
            INSERT INTO PublishStatus (pkid, Description, IsDraft, IsPublished, IsDiscontinued)
            VALUES (@Pkid, @Description, @IsDraft, @IsPublished, @IsDiscontinued)
            """, request);
    }

    public async Task<bool> UpdateAsync(PublishStatusRequest request)
    {
        using var conn = db.Create();
        // pkid is the key and is not changed on update.
        var rows = await conn.ExecuteAsync("""
            UPDATE PublishStatus
            SET Description = @Description, IsDraft = @IsDraft,
                IsPublished = @IsPublished, IsDiscontinued = @IsDiscontinued
            WHERE pkid = @Pkid
            """, request);
        return rows > 0;
    }

    public async Task<PublishStatusDeleteResult> DeleteAsync(byte pkid)
    {
        using var conn = db.Create();
        try
        {
            var rows = await conn.ExecuteAsync("DELETE FROM PublishStatus WHERE pkid = @pkid", new { pkid });
            return rows > 0 ? PublishStatusDeleteResult.Deleted : PublishStatusDeleteResult.NotFound;
        }
        catch (SqlException ex) when (ex.Number == 547) // FK violation
        {
            return PublishStatusDeleteResult.InUse;
        }
    }

    private static string EscapeLike(string s) =>
        s.Replace("[", "[[]").Replace("%", "[%]").Replace("_", "[_]");
}
