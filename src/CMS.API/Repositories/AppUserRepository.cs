using CMS.API.Data;
using CMS.API.Models;
using Dapper;

namespace CMS.API.Repositories;

public class AppUserRepository(IDbConnectionFactory db) : IAppUserRepository
{
    private const string SelectSql = """
        SELECT pkid, UserId, UserName, IsActive, PasswordUpdatedTime
        FROM AppUser
        """;

    public async Task<IEnumerable<AppUser>> GetAllAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<AppUser>($"{SelectSql} ORDER BY UserId");
    }

    public async Task<IEnumerable<AppUser>> QueryAsync(AppUserQuery query)
    {
        var conditions = new List<string>();
        var p = new Dapper.DynamicParameters();
        if (!string.IsNullOrWhiteSpace(query.Keyword))
        {
            conditions.Add("(UserId LIKE @Keyword OR UserName LIKE @Keyword)");
            p.Add("Keyword", $"%{EscapeLike(query.Keyword.Trim())}%");
        }
        if (query.IsActive is { } active)
        {
            conditions.Add("IsActive = @IsActive");
            p.Add("IsActive", active);
        }

        var sql = SelectSql;
        if (conditions.Count > 0) sql += " WHERE " + string.Join(" AND ", conditions);
        sql += " ORDER BY UserId";

        using var conn = db.Create();
        return await conn.QueryAsync<AppUser>(sql, p);
    }

    public async Task<AppUser?> GetByIdAsync(string userId)
    {
        using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<AppUser>($"{SelectSql} WHERE UserId = @userId", new { userId });
    }

    public async Task CreateAsync(AppUserRequest request, string passwordHash, DateTime passwordUpdatedTime)
    {
        using var conn = db.Create();
        await conn.ExecuteAsync("""
            INSERT INTO AppUser (UserId, UserName, IsActive, PasswordHash, PasswordUpdatedTime)
            VALUES (@UserId, @UserName, @IsActive, @passwordHash, @passwordUpdatedTime)
            """, new { request.UserId, request.UserName, request.IsActive, passwordHash, passwordUpdatedTime });
    }

    public async Task<bool> UpdateAsync(AppUserRequest request)
    {
        using var conn = db.Create();
        var rows = await conn.ExecuteAsync("""
            UPDATE AppUser SET UserName = @UserName, IsActive = @IsActive WHERE UserId = @UserId
            """, request);
        return rows > 0;
    }

    public async Task<bool> DeleteAsync(string userId)
    {
        using var conn = db.Create();
        return await conn.ExecuteAsync("DELETE FROM AppUser WHERE UserId = @userId", new { userId }) > 0;
    }

    private static string EscapeLike(string s) =>
        s.Replace("[", "[[]").Replace("%", "[%]").Replace("_", "[_]");
}
