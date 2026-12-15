using System.Data;
using CMS.API.Data;
using CMS.API.Models;
using Dapper;

namespace CMS.API.Repositories;

public class AppUserRepository(IDbConnectionFactory db) : IAppUserRepository
{
    // PasswordHash is never selected.
    private const string SelectSql = """
        SELECT u.pkid, u.UserId, u.UserName, u.IsActive, u.PasswordUpdatedTime,
               (SELECT COUNT(*) FROM AppUserRole ur WHERE ur.UserId = u.UserId) AS RoleCount
        FROM AppUser u
        """;

    public async Task<IEnumerable<AppUser>> GetAllAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<AppUser>($"{SelectSql} ORDER BY u.UserId");
    }

    public async Task<IEnumerable<AppUser>> QueryAsync(AppUserQuery query)
    {
        var where = new List<string>();
        var p = new DynamicParameters();

        if (!string.IsNullOrWhiteSpace(query.Keyword))
        {
            where.Add("(u.UserId LIKE @Keyword OR u.UserName LIKE @Keyword)");
            p.Add("Keyword", $"%{EscapeLike(query.Keyword.Trim())}%");
        }
        if (query.IsActive is not null)
        {
            where.Add("u.IsActive = @IsActive");
            p.Add("IsActive", query.IsActive);
        }
        if (!string.IsNullOrWhiteSpace(query.RoleId))
        {
            where.Add("EXISTS (SELECT 1 FROM AppUserRole fr WHERE fr.UserId = u.UserId AND fr.RoleId = @RoleId)");
            p.Add("RoleId", query.RoleId);
        }
        if (query.PasswordUpdatedFrom is not null)
        {
            where.Add("CAST(u.PasswordUpdatedTime AS date) >= @PasswordUpdatedFrom");
            p.Add("PasswordUpdatedFrom", query.PasswordUpdatedFrom);
        }
        if (query.PasswordUpdatedTo is not null)
        {
            where.Add("CAST(u.PasswordUpdatedTime AS date) <= @PasswordUpdatedTo");
            p.Add("PasswordUpdatedTo", query.PasswordUpdatedTo);
        }

        var sql = SelectSql
            + (where.Count > 0 ? " WHERE " + string.Join(" AND ", where) : "")
            + " ORDER BY u.UserId";

        using var conn = db.Create();
        return await conn.QueryAsync<AppUser>(sql, p);
    }

    public async Task<AppUser?> GetByIdAsync(int pkid)
    {
        using var conn = db.Create();
        var user = await conn.QuerySingleOrDefaultAsync<AppUser>($"{SelectSql} WHERE u.pkid = @pkid", new { pkid });
        if (user is null) return null;

        // n-n: separate query on the same connection
        user.Roles = (await conn.QueryAsync<RoleLookup>("""
            SELECT r.pkid, r.RoleId, r.RoleName
            FROM AppUserRole ur
            JOIN AppRole r ON r.RoleId = ur.RoleId
            WHERE ur.UserId = @UserId
            ORDER BY r.RoleId
            """, new { user.UserId })).ToList();
        return user;
    }

    public async Task<bool> UserIdExistsAsync(string userId)
    {
        using var conn = db.Create();
        return await conn.ExecuteScalarAsync<bool>(
            "SELECT CASE WHEN EXISTS (SELECT 1 FROM AppUser WHERE UserId = @userId) THEN 1 ELSE 0 END",
            new { userId });
    }

    public async Task<int> CreateAsync(AppUserRequest request)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        var configValue = await conn.ExecuteScalarAsync<string?>(
            "SELECT configValue FROM SysConfig WHERE configKey = @ConfigKey",
            new { DefaultPassword.ConfigKey }, tx);

        // PasswordUpdatedTime stays NULL: the user still has the default password.
        var pkid = await conn.ExecuteScalarAsync<int>("""
            INSERT INTO AppUser (UserId, UserName, IsActive, PasswordHash)
            VALUES (@UserId, @UserName, @IsActive, @PasswordHash);
            SELECT CAST(SCOPE_IDENTITY() AS int);
            """, new
        {
            request.UserId, request.UserName, request.IsActive,
            PasswordHash = DefaultPassword.HashFromConfig(configValue)
        }, tx);

        await InsertRolesAsync(conn, tx, request.UserId, request.RoleIds);
        tx.Commit();
        return pkid;
    }

    public async Task<bool> UpdateAsync(AppUserRequest request)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        // UserId is the table's primary key and is referenced by AppUserRole: it is not changed on update.
        var userId = await conn.ExecuteScalarAsync<string?>(
            "SELECT UserId FROM AppUser WHERE pkid = @Pkid", new { request.Pkid }, tx);
        if (userId is null) return false;

        // PasswordHash / PasswordUpdatedTime are deliberately not touched here.
        await conn.ExecuteAsync(
            "UPDATE AppUser SET UserName = @UserName, IsActive = @IsActive WHERE pkid = @Pkid",
            new { request.UserName, request.IsActive, request.Pkid }, tx);

        // n-n: delete-then-reinsert
        await conn.ExecuteAsync("DELETE FROM AppUserRole WHERE UserId = @userId", new { userId }, tx);
        await InsertRolesAsync(conn, tx, userId, request.RoleIds);

        tx.Commit();
        return true;
    }

    public async Task<bool> DeleteAsync(int pkid)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        var userId = await conn.ExecuteScalarAsync<string?>(
            "SELECT UserId FROM AppUser WHERE pkid = @pkid", new { pkid }, tx);
        if (userId is null) return false;

        await conn.ExecuteAsync("DELETE FROM AppUserRole WHERE UserId = @userId", new { userId }, tx);
        await conn.ExecuteAsync("DELETE FROM AppUser WHERE pkid = @pkid", new { pkid }, tx);
        tx.Commit();
        return true;
    }

    private static Task InsertRolesAsync(IDbConnection conn, IDbTransaction tx, string userId, IEnumerable<string> roleIds)
    {
        var rows = roleIds.Where(r => !string.IsNullOrWhiteSpace(r)).Distinct()
            .Select(roleId => new { UserId = userId, RoleId = roleId }).ToList();
        return rows.Count == 0
            ? Task.CompletedTask
            : conn.ExecuteAsync("INSERT INTO AppUserRole (UserId, RoleId) VALUES (@UserId, @RoleId)", rows, tx);
    }

    private static string EscapeLike(string s) =>
        s.Replace("[", "[[]").Replace("%", "[%]").Replace("_", "[_]");
}
