using CMS.API.Data;
using CMS.API.Models;
using Dapper;
using Microsoft.Data.SqlClient;

namespace CMS.API.Repositories;

public class PartnerRepository(IDbConnectionFactory db) : IPartnerRepository
{
    private const string SelectSql = """
        SELECT pkid, Name, AppKey, NameOnPartnerMenu, NameOnCourseDetailPage, DisplayOrder, ImageFilename
        FROM Partner
        """;

    public async Task<IEnumerable<Partner>> GetAllAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<Partner>($"{SelectSql} ORDER BY DisplayOrder, pkid DESC");
    }

    public async Task<IEnumerable<Partner>> QueryAsync(PartnerQuery query)
    {
        var p = new DynamicParameters();
        var sql = SelectSql;

        if (!string.IsNullOrWhiteSpace(query.Keyword))
        {
            sql += """
                 WHERE (Name LIKE @Keyword OR AppKey LIKE @Keyword
                        OR NameOnPartnerMenu LIKE @Keyword OR NameOnCourseDetailPage LIKE @Keyword)
                """;
            p.Add("Keyword", $"%{EscapeLike(query.Keyword.Trim())}%");
        }

        sql += " ORDER BY DisplayOrder, pkid DESC";

        using var conn = db.Create();
        return await conn.QueryAsync<Partner>(sql, p);
    }

    public async Task<Partner?> GetByIdAsync(short pkid)
    {
        using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<Partner>($"{SelectSql} WHERE pkid = @pkid", new { pkid });
    }

    public async Task<short> CreateAsync(PartnerRequest request)
    {
        using var conn = db.Create();
        return await conn.ExecuteScalarAsync<short>("""
            INSERT INTO Partner (Name, AppKey, NameOnPartnerMenu, NameOnCourseDetailPage, DisplayOrder, ImageFilename)
            VALUES (@Name, @AppKey, @NameOnPartnerMenu, @NameOnCourseDetailPage, @DisplayOrder, @ImageFilename);
            SELECT CAST(SCOPE_IDENTITY() AS smallint);
            """, request);
    }

    public async Task<bool> UpdateAsync(PartnerRequest request)
    {
        using var conn = db.Create();
        var rows = await conn.ExecuteAsync("""
            UPDATE Partner
            SET Name = @Name, AppKey = @AppKey, NameOnPartnerMenu = @NameOnPartnerMenu,
                NameOnCourseDetailPage = @NameOnCourseDetailPage, DisplayOrder = @DisplayOrder,
                ImageFilename = @ImageFilename
            WHERE pkid = @Pkid
            """, request);
        return rows > 0;
    }

    public async Task<PartnerDeleteResult> DeleteAsync(short pkid)
    {
        using var conn = db.Create();
        try
        {
            var rows = await conn.ExecuteAsync("DELETE FROM Partner WHERE pkid = @pkid", new { pkid });
            return rows > 0 ? PartnerDeleteResult.Deleted : PartnerDeleteResult.NotFound;
        }
        catch (SqlException ex) when (ex.Number == 547) // FK violation
        {
            return PartnerDeleteResult.InUse;
        }
    }

    private static string EscapeLike(string s) =>
        s.Replace("[", "[[]").Replace("%", "[%]").Replace("_", "[_]");
}
