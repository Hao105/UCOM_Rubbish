using CMS.API.Data;
using CMS.API.Models;
using Dapper;
using Microsoft.Data.SqlClient;

namespace CMS.API.Repositories;

public class CourseGroupRepository(IDbConnectionFactory db) : ICourseGroupRepository
{
    private const string SelectSql = "SELECT pkid, Description FROM CourseGroup";

    public async Task<IEnumerable<CourseGroup>> GetAllAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<CourseGroup>($"{SelectSql} ORDER BY pkid");
    }

    public async Task<IEnumerable<CourseGroup>> QueryAsync(CourseGroupQuery query)
    {
        var p = new DynamicParameters();
        var sql = SelectSql;

        if (!string.IsNullOrWhiteSpace(query.Keyword))
        {
            sql += " WHERE Description LIKE @Keyword";
            p.Add("Keyword", $"%{EscapeLike(query.Keyword.Trim())}%");
        }

        sql += " ORDER BY pkid";

        using var conn = db.Create();
        return await conn.QueryAsync<CourseGroup>(sql, p);
    }

    public async Task<CourseGroup?> GetByIdAsync(short pkid)
    {
        using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<CourseGroup>($"{SelectSql} WHERE pkid = @pkid", new { pkid });
    }

    public async Task<short> CreateAsync(CourseGroupRequest request)
    {
        using var conn = db.Create();
        return await conn.ExecuteScalarAsync<short>("""
            INSERT INTO CourseGroup (Description) VALUES (@Description);
            SELECT CAST(SCOPE_IDENTITY() AS smallint);
            """, request);
    }

    public async Task<bool> UpdateAsync(CourseGroupRequest request)
    {
        using var conn = db.Create();
        var rows = await conn.ExecuteAsync(
            "UPDATE CourseGroup SET Description = @Description WHERE pkid = @Pkid", request);
        return rows > 0;
    }

    public async Task<CourseGroupDeleteResult> DeleteAsync(short pkid)
    {
        using var conn = db.Create();

        // Guard: Course.CourseGroup_pkid is ON DELETE CASCADE, so block the delete instead of
        // letting the database silently remove courses.
        var exists = await conn.ExecuteScalarAsync<bool>(
            "SELECT CASE WHEN EXISTS (SELECT 1 FROM CourseGroup WHERE pkid = @pkid) THEN 1 ELSE 0 END",
            new { pkid });
        if (!exists) return CourseGroupDeleteResult.NotFound;

        var inUse = await conn.ExecuteScalarAsync<bool>(
            "SELECT CASE WHEN EXISTS (SELECT 1 FROM Course WHERE CourseGroup_pkid = @pkid) THEN 1 ELSE 0 END",
            new { pkid });
        if (inUse) return CourseGroupDeleteResult.InUse;

        try
        {
            var rows = await conn.ExecuteAsync("DELETE FROM CourseGroup WHERE pkid = @pkid", new { pkid });
            return rows > 0 ? CourseGroupDeleteResult.Deleted : CourseGroupDeleteResult.NotFound;
        }
        catch (SqlException ex) when (ex.Number == 547) // FK violation, e.g. PartnerCourseGroup
        {
            return CourseGroupDeleteResult.InUse;
        }
    }

    private static string EscapeLike(string s) =>
        s.Replace("[", "[[]").Replace("%", "[%]").Replace("_", "[_]");
}
