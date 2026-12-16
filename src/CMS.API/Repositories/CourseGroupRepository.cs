using CMS.API.Data;
using CMS.API.Models;
using Dapper;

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

    public async Task<CourseGroup?> GetByIdAsync(int pkid)
    {
        using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<CourseGroup>($"{SelectSql} WHERE pkid = @pkid", new { pkid });
    }

    public async Task<int> CreateAsync(CourseGroupRequest request)
    {
        using var conn = db.Create();
        return await conn.ExecuteScalarAsync<int>("""
            INSERT INTO CourseGroup (Description) VALUES (@Description);
            SELECT CAST(SCOPE_IDENTITY() AS int);
            """, request);
    }

    public async Task<bool> UpdateAsync(CourseGroupRequest request)
    {
        using var conn = db.Create();
        return await conn.ExecuteAsync("UPDATE CourseGroup SET Description = @Description WHERE pkid = @Pkid", request) > 0;
    }

    public async Task<bool> DeleteAsync(int pkid)
    {
        using var conn = db.Create();
        return await conn.ExecuteAsync("DELETE FROM CourseGroup WHERE pkid = @pkid", new { pkid }) > 0;
    }

    private static string EscapeLike(string s) =>
        s.Replace("[", "[[]").Replace("%", "[%]").Replace("_", "[_]");
}
