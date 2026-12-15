using CMS.API.Data;
using CMS.API.Models;
using Dapper;
using Microsoft.Data.SqlClient;

namespace CMS.API.Repositories;

public class HotCourseRepository(IDbConnectionFactory db) : IHotCourseRepository
{
    private const string SelectSql = """
        SELECT h.pkid, h.DisplayOrder, h.Course_pkid AS CoursePkid, h.Enable,
               c.CourseId, c.Title AS CourseTitle
        FROM HotCourse h
        JOIN Course c ON c.pkid = h.Course_pkid
        """;

    private const string OrderBySql = " ORDER BY h.DisplayOrder, h.pkid DESC";
    private const int SqlForeignKeyViolation = 547;
    internal const string CourseNotFoundMessage = "找不到指定的課程";

    public async Task<IEnumerable<HotCourse>> GetAllAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<HotCourse>(SelectSql + OrderBySql);
    }

    public async Task<IEnumerable<HotCourse>> QueryAsync(HotCourseQuery query)
    {
        var p = new DynamicParameters();
        var where = new List<string>();

        if (!string.IsNullOrWhiteSpace(query.Keyword))
        {
            where.Add("(c.CourseId LIKE @Keyword OR c.Title LIKE @Keyword)");
            p.Add("Keyword", $"%{EscapeLike(query.Keyword.Trim())}%");
        }
        if (query.CoursePkid is { } coursePkid)
        {
            where.Add("h.Course_pkid = @CoursePkid");
            p.Add("CoursePkid", coursePkid);
        }
        if (query.Enable is { } enable)
        {
            where.Add("h.Enable = @Enable");
            p.Add("Enable", enable);
        }

        var sql = SelectSql;
        if (where.Count > 0) sql += " WHERE " + string.Join(" AND ", where);
        sql += OrderBySql;

        using var conn = db.Create();
        return await conn.QueryAsync<HotCourse>(sql, p);
    }

    public async Task<HotCourse?> GetByIdAsync(int pkid)
    {
        using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<HotCourse>($"{SelectSql} WHERE h.pkid = @pkid", new { pkid });
    }

    public async Task<int> CreateAsync(HotCourseRequest request)
    {
        try
        {
            using var conn = db.Create();
            return await conn.ExecuteScalarAsync<int>("""
                INSERT INTO HotCourse (DisplayOrder, Course_pkid, Enable) VALUES (@DisplayOrder, @CoursePkid, @Enable);
                SELECT CAST(SCOPE_IDENTITY() AS int);
                """, request);
        }
        catch (SqlException ex) when (ex.Number == SqlForeignKeyViolation)
        {
            throw new CourseNotFoundException(CourseNotFoundMessage);
        }
    }

    public async Task<bool> UpdateAsync(HotCourseRequest request)
    {
        try
        {
            using var conn = db.Create();
            var rows = await conn.ExecuteAsync("""
                UPDATE HotCourse
                SET DisplayOrder = @DisplayOrder, Course_pkid = @CoursePkid, Enable = @Enable
                WHERE pkid = @Pkid
                """, request);
            return rows > 0;
        }
        catch (SqlException ex) when (ex.Number == SqlForeignKeyViolation)
        {
            throw new CourseNotFoundException(CourseNotFoundMessage);
        }
    }

    public async Task<bool> DeleteAsync(int pkid)
    {
        using var conn = db.Create();
        return await conn.ExecuteAsync("DELETE FROM HotCourse WHERE pkid = @pkid", new { pkid }) > 0;
    }

    private static string EscapeLike(string s) =>
        s.Replace("[", "[[]").Replace("%", "[%]").Replace("_", "[_]");
}
