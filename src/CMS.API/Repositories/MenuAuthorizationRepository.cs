using System.Data;
using CMS.API.Data;
using CMS.API.Models;
using CMS.API.Services;
using Dapper;
using Microsoft.Data.SqlClient;

namespace CMS.API.Repositories;

public class MenuAuthorizationRepository(IDbConnectionFactory db, IRowAuditWriter audit) : IMenuAuthorizationRepository
{
    private const string TableName = "RoleMenuItem";
    private const string GrantSql = """
        SELECT rm.pkid AS Pkid, rm.RoleId, rm.MenuItemId, m.LabelZh, m.LabelEn
        FROM RoleMenuItem rm
        JOIN MenuItem m ON m.pkid = rm.MenuItemId
        """;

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

        try
        {
            var result = await ReplaceGrantsAsync(conn, tx, roleId, menuItemIds.ToHashSet());
            if (result == MenuAuthorizationWrite.Ok) tx.Commit();
            else tx.Rollback();
            return result;
        }
        catch (SqlException ex) when (ex.Number is 2601 or 2627)
        {
            tx.Rollback();
            return MenuAuthorizationWrite.Conflict;
        }
        catch (SqlException ex) when (ex.Number == 547) // FK: the menu item is gone
        {
            tx.Rollback();
            return MenuAuthorizationWrite.InvalidItem;
        }
    }

    private async Task<MenuAuthorizationWrite> ReplaceGrantsAsync(
        IDbConnection conn, IDbTransaction tx, string roleId, HashSet<int> wanted)
    {
        // The lock on the role row is held to the end of the transaction: two saves for one role run one after the other.
        var roleExists = await conn.ExecuteScalarAsync<int>(
            "SELECT COUNT(1) FROM AppRole WITH (UPDLOCK, HOLDLOCK) WHERE RoleId = @roleId", new { roleId }, tx) > 0;
        if (!roleExists) return MenuAuthorizationWrite.RoleNotFound;

        // Shared locks held to the end, taken before any grant is written: no wanted leaf can be deleted
        // or turned into a group (MenuItemRepository.UpdateAsync) while this save is running.
        // Route is checked here, not in the WHERE: that would read the filtered UX_MenuItem_Route index first
        // and the table second, the opposite order of an UPDATE, and deadlock with it.
        var routes = (await conn.QueryAsync<string?>(
            "SELECT Route FROM MenuItem WITH (HOLDLOCK) WHERE pkid IN @wanted", new { wanted }, tx)).ToList();
        if (routes.Count != wanted.Count || routes.Contains(null)) return MenuAuthorizationWrite.InvalidItem;

        var current = (await conn.QueryAsync<RoleMenuGrant>($"{GrantSql} WHERE rm.RoleId = @roleId", new { roleId }, tx)).ToList();
        var currentIds = current.Select(g => g.MenuItemId).ToHashSet();

        foreach (var gone in current.Where(g => !wanted.Contains(g.MenuItemId)))
        {
            var rows = await conn.ExecuteAsync("DELETE FROM RoleMenuItem WHERE pkid = @Pkid", new { gone.Pkid }, tx);
            if (rows > 0) await audit.LogDeleteAsync(conn, tx, TableName, gone);
        }

        foreach (var menuItemId in wanted.Where(id => !currentIds.Contains(id)))
        {
            var pkid = await conn.ExecuteScalarAsync<int>("""
                INSERT INTO RoleMenuItem (RoleId, MenuItemId) VALUES (@roleId, @menuItemId);
                SELECT CAST(SCOPE_IDENTITY() AS int);
                """, new { roleId, menuItemId }, tx);
            var inserted = await conn.QuerySingleAsync<RoleMenuGrant>($"{GrantSql} WHERE rm.pkid = @pkid", new { pkid }, tx);
            await audit.LogInsertAsync(conn, tx, TableName, inserted);
        }

        return MenuAuthorizationWrite.Ok;
    }
}
