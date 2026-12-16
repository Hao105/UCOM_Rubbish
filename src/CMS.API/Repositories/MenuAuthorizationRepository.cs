using CMS.API.Data;
using CMS.API.Models;
using CMS.API.Services;
using Dapper;

namespace CMS.API.Repositories;

public class MenuAuthorizationRepository(IDbConnectionFactory db, IRowAuditWriter audit) : IMenuAuthorizationRepository
{
    private const string TableName = "RoleMenuItem";
    private const string GrantSql = "SELECT pkid AS Pkid, RoleId, MenuItemId FROM RoleMenuItem";

    public async Task<bool> RoleExistsAsync(string roleId)
    {
        using var conn = db.Create();
        return await conn.ExecuteScalarAsync<int>("SELECT COUNT(1) FROM AppRole WHERE RoleId = @roleId", new { roleId }) > 0;
    }

    public async Task<IReadOnlyCollection<int>> GetGrantedItemIdsAsync(string roleId)
    {
        using var conn = db.Create();
        var ids = await conn.QueryAsync<int>(
            "SELECT MenuItemId FROM RoleMenuItem WHERE RoleId = @roleId ORDER BY MenuItemId", new { roleId });
        return ids.ToList();
    }

    public async Task<MenuAuthorizationWrite> ReplaceGrantsAsync(string roleId, IReadOnlyCollection<int> menuItemIds)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        var roleExists = await conn.ExecuteScalarAsync<int>(
            "SELECT COUNT(1) FROM AppRole WHERE RoleId = @roleId", new { roleId }, tx) > 0;
        if (!roleExists) return MenuAuthorizationWrite.RoleNotFound;

        var current = (await conn.QueryAsync<RoleMenuGrant>($"{GrantSql} WHERE RoleId = @roleId", new { roleId }, tx)).ToList();
        var wanted = menuItemIds.ToHashSet();
        var currentIds = current.Select(g => g.MenuItemId).ToHashSet();

        foreach (var gone in current.Where(g => !wanted.Contains(g.MenuItemId)))
        {
            await conn.ExecuteAsync("DELETE FROM RoleMenuItem WHERE pkid = @Pkid", new { gone.Pkid }, tx);
            await audit.LogDeleteAsync(conn, tx, TableName, gone);
        }

        foreach (var menuItemId in wanted.Where(id => !currentIds.Contains(id)))
        {
            var pkid = await conn.ExecuteScalarAsync<int>("""
                INSERT INTO RoleMenuItem (RoleId, MenuItemId) VALUES (@roleId, @menuItemId);
                SELECT CAST(SCOPE_IDENTITY() AS int);
                """, new { roleId, menuItemId }, tx);
            var inserted = await conn.QuerySingleAsync<RoleMenuGrant>($"{GrantSql} WHERE pkid = @pkid", new { pkid }, tx);
            await audit.LogInsertAsync(conn, tx, TableName, inserted);
        }

        tx.Commit();
        return MenuAuthorizationWrite.Ok;
    }
}
