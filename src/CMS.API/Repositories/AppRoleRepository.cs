using System.Data;
using CMS.API.Data;
using CMS.API.Models;
using CMS.API.Services;
using Dapper;
using Microsoft.Data.SqlClient;

namespace CMS.API.Repositories;

public class AppRoleRepository(IDbConnectionFactory db, IRowAuditWriter audit) : IAppRoleRepository
{
    private const string SelectSql = """
        SELECT r.pkid, r.RoleId, r.RoleName, r.PermissionLevel, r.Description,
               (SELECT COUNT(*) FROM AppUserRole ur WHERE ur.RoleId = r.RoleId) AS UserCount
        FROM AppRole r
        """;

    public async Task<IEnumerable<AppRole>> GetAllAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<AppRole>($"{SelectSql} ORDER BY r.RoleId");
    }

    public async Task<IEnumerable<AppRole>> QueryAsync(AppRoleQuery query)
    {
        var where = new List<string>();
        var p = new DynamicParameters();

        if (!string.IsNullOrWhiteSpace(query.Keyword))
        {
            where.Add("(r.RoleId LIKE @Keyword OR r.RoleName LIKE @Keyword OR r.Description LIKE @Keyword)");
            p.Add("Keyword", $"%{EscapeLike(query.Keyword.Trim())}%");
        }
        if (query.PermissionLevelFrom is not null)
        {
            where.Add("r.PermissionLevel >= @PermissionLevelFrom");
            p.Add("PermissionLevelFrom", query.PermissionLevelFrom);
        }
        if (query.PermissionLevelTo is not null)
        {
            where.Add("r.PermissionLevel <= @PermissionLevelTo");
            p.Add("PermissionLevelTo", query.PermissionLevelTo);
        }

        var sql = SelectSql
            + (where.Count > 0 ? " WHERE " + string.Join(" AND ", where) : "")
            + " ORDER BY r.RoleId";

        using var conn = db.Create();
        return await conn.QueryAsync<AppRole>(sql, p);
    }

    public async Task<AppRole?> GetByIdAsync(int pkid)
    {
        using var conn = db.Create();
        var role = await conn.QuerySingleOrDefaultAsync<AppRole>($"{SelectSql} WHERE r.pkid = @pkid", new { pkid });
        if (role is null) return null;

        // n-n: separate query on the same connection
        role.Users = (await conn.QueryAsync<UserLookup>("""
            SELECT u.UserId, u.UserName
            FROM AppUserRole ur
            JOIN AppUser u ON u.UserId = ur.UserId
            WHERE ur.RoleId = @RoleId
            ORDER BY u.UserName
            """, new { role.RoleId })).ToList();
        return role;
    }

    public async Task<bool> RoleIdExistsAsync(string roleId)
    {
        using var conn = db.Create();
        return await conn.ExecuteScalarAsync<bool>(
            "SELECT CASE WHEN EXISTS (SELECT 1 FROM AppRole WHERE RoleId = @roleId) THEN 1 ELSE 0 END",
            new { roleId });
    }

    public async Task<int> CreateAsync(AppRoleRequest request)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        var pkid = await conn.ExecuteScalarAsync<int>("""
            INSERT INTO AppRole (RoleId, RoleName, PermissionLevel, Description)
            VALUES (@RoleId, @RoleName, @PermissionLevel, @Description);
            SELECT CAST(SCOPE_IDENTITY() AS int);
            """, request, tx);

        await InsertUsersAsync(conn, tx, request.RoleId, request.UserIds);
        var inserted = await LoadAsync(conn, tx, pkid);
        await audit.LogInsertAsync(conn, tx, "AppRole", inserted!);
        tx.Commit();
        return pkid;
    }

    public async Task<bool> UpdateAsync(AppRoleRequest request)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        // RoleId is the table's primary key and is referenced by AppUserRole: it is not changed on update.
        var before = await LoadAsync(conn, tx, request.Pkid);
        if (before is null) return false;
        var roleId = before.RoleId;

        await conn.ExecuteAsync("""
            UPDATE AppRole
            SET RoleName = @RoleName, PermissionLevel = @PermissionLevel, Description = @Description
            WHERE pkid = @Pkid
            """, request, tx);

        // n-n: delete-then-reinsert
        await conn.ExecuteAsync("DELETE FROM AppUserRole WHERE RoleId = @roleId", new { roleId }, tx);
        await InsertUsersAsync(conn, tx, roleId, request.UserIds);

        var after = await LoadAsync(conn, tx, request.Pkid);
        await audit.LogUpdateAsync(conn, tx, "AppRole", before, after!);
        tx.Commit();
        return true;
    }

    public async Task<AppRoleDelete> DeleteAsync(int pkid)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        var before = await LoadAsync(conn, tx, pkid);
        if (before is null) return AppRoleDelete.NotFound;

        try
        {
            await conn.ExecuteAsync("DELETE FROM AppUserRole WHERE RoleId = @roleId", new { roleId = before.RoleId }, tx);
            var rows = await conn.ExecuteAsync("DELETE FROM AppRole WHERE pkid = @pkid", new { pkid }, tx);
            if (rows == 0) return AppRoleDelete.NotFound;
        }
        catch (SqlException ex) when (ex.Number == 547) // FK: still referenced (RoleMenuItem)
        {
            tx.Rollback(); // also restores the AppUserRole rows
            return AppRoleDelete.Referenced;
        }

        await audit.LogDeleteAsync(conn, tx, "AppRole", before);
        tx.Commit();
        return AppRoleDelete.Deleted;
    }

    /// <summary>Reads one row inside the caller's transaction (UserCount is included, n-n user list is not).</summary>
    private static Task<AppRole?> LoadAsync(System.Data.IDbConnection conn, System.Data.IDbTransaction tx, int pkid) =>
        conn.QuerySingleOrDefaultAsync<AppRole>($"{SelectSql} WHERE r.pkid = @pkid", new { pkid }, tx);

    private static Task InsertUsersAsync(IDbConnection conn, IDbTransaction tx, string roleId, IEnumerable<string> userIds)
    {
        var rows = userIds.Where(u => !string.IsNullOrWhiteSpace(u)).Distinct()
            .Select(userId => new { UserId = userId, RoleId = roleId }).ToList();
        return rows.Count == 0
            ? Task.CompletedTask
            : conn.ExecuteAsync("INSERT INTO AppUserRole (UserId, RoleId) VALUES (@UserId, @RoleId)", rows, tx);
    }

    private static string EscapeLike(string s) =>
        s.Replace("[", "[[]").Replace("%", "[%]").Replace("_", "[_]");
}
