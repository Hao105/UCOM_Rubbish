using CMS.API.Data;
using CMS.API.Models;
using CMS.API.Services;
using Dapper;

namespace CMS.API.Repositories;

public class CourseGroupRepository(IDbConnectionFactory db, IRowAuditWriter audit) : ICourseGroupRepository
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
        conn.Open();
        using var tx = conn.BeginTransaction();

        var pkid = await conn.ExecuteScalarAsync<int>("""
            INSERT INTO CourseGroup (Description) VALUES (@Description);
            SELECT CAST(SCOPE_IDENTITY() AS int);
            """, request, tx);
        var inserted = await LoadAsync(conn, tx, pkid);
        await audit.LogInsertAsync(conn, tx, "CourseGroup", inserted!);
        tx.Commit();
        return pkid;
    }

    public async Task<bool> UpdateAsync(CourseGroupRequest request)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        var before = await LoadAsync(conn, tx, request.Pkid);
        if (before is null) return false;

        var rows = await conn.ExecuteAsync("UPDATE CourseGroup SET Description = @Description WHERE pkid = @Pkid", request, tx);
        if (rows == 0) return false;
        var after = await LoadAsync(conn, tx, request.Pkid);
        await audit.LogUpdateAsync(conn, tx, "CourseGroup", before, after!);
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
        var rows = await conn.ExecuteAsync("DELETE FROM CourseGroup WHERE pkid = @pkid", new { pkid }, tx);
        if (rows == 0) return false;
        await audit.LogDeleteAsync(conn, tx, "CourseGroup", before);
        tx.Commit();
        return true;
    }

    private static Task<CourseGroup?> LoadAsync(System.Data.IDbConnection conn, System.Data.IDbTransaction tx, int pkid) =>
        conn.QuerySingleOrDefaultAsync<CourseGroup>($"{SelectSql} WHERE pkid = @pkid", new { pkid }, tx);

    private static string EscapeLike(string s) =>
        s.Replace("[", "[[]").Replace("%", "[%]").Replace("_", "[_]");
}
