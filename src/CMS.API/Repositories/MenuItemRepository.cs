using System.Data;
using CMS.API.Data;
using CMS.API.Models;
using CMS.API.Services;
using Dapper;
using Microsoft.Data.SqlClient;

namespace CMS.API.Repositories;

public class MenuItemRepository(IDbConnectionFactory db, IRowAuditWriter audit) : IMenuItemRepository
{
    private const string TableName = "MenuItem";
    private const string SelectSql = """
        SELECT pkid AS Pkid, ParentId, LabelEn, LabelZh, Route, Icon, SortOrder, IsActive
        FROM MenuItem
        """;

    public async Task<IEnumerable<MenuItem>> GetAllAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<MenuItem>($"{SelectSql} ORDER BY SortOrder, pkid");
    }

    public async Task<MenuItem?> GetByIdAsync(int pkid)
    {
        using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<MenuItem>($"{SelectSql} WHERE pkid = @pkid", new { pkid });
    }

    public async Task<(MenuItemWrite Status, int Pkid)> CreateAsync(MenuItemRequest request)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();
        try
        {
            var pkid = await conn.ExecuteScalarAsync<int>("""
                INSERT INTO MenuItem (ParentId, LabelEn, LabelZh, Route, Icon, SortOrder, IsActive)
                VALUES (@ParentId, @LabelEn, @LabelZh, @Route, @Icon, @SortOrder, @IsActive);
                SELECT CAST(SCOPE_IDENTITY() AS int);
                """, request, tx);

            var inserted = await LoadAsync(conn, tx, pkid);
            await audit.LogInsertAsync(conn, tx, TableName, inserted!);
            tx.Commit();
            return (MenuItemWrite.Ok, pkid);
        }
        catch (SqlException ex) when (ex.Number is 2601 or 2627)
        {
            tx.Rollback();
            return (MenuItemWrite.RouteTaken, 0);
        }
        catch (SqlException ex) when (ex.Number == 547) // FK_MenuItem_Parent
        {
            tx.Rollback();
            return (MenuItemWrite.ParentNotFound, 0);
        }
    }

    public async Task<MenuItemWrite> UpdateAsync(MenuItemRequest request)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        var before = await LoadAsync(conn, tx, request.Pkid);
        if (before is null) return MenuItemWrite.NotFound;

        try
        {
            var rows = await conn.ExecuteAsync("""
                UPDATE MenuItem
                SET ParentId = @ParentId, LabelEn = @LabelEn, LabelZh = @LabelZh,
                    Route = @Route, Icon = @Icon, SortOrder = @SortOrder, IsActive = @IsActive
                WHERE pkid = @Pkid
                """, request, tx);
            if (rows == 0) return MenuItemWrite.NotFound;
        }
        catch (SqlException ex) when (ex.Number is 2601 or 2627)
        {
            tx.Rollback();
            return MenuItemWrite.RouteTaken;
        }
        catch (SqlException ex) when (ex.Number == 547) // FK_MenuItem_Parent
        {
            tx.Rollback();
            return MenuItemWrite.ParentNotFound;
        }

        // Only leaves can be granted. Checked after the UPDATE, whose row lock makes a concurrent grant save wait.
        if (before.Route is not null && request.Route is null && await IsGrantedAsync(conn, tx, request.Pkid))
        {
            tx.Rollback();
            return MenuItemWrite.Granted;
        }

        var after = await LoadAsync(conn, tx, request.Pkid);
        await audit.LogUpdateAsync(conn, tx, TableName, before, after!);
        tx.Commit();
        return MenuItemWrite.Ok;
    }

    public async Task<MenuItemDelete> DeleteAsync(int pkid)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        var before = await LoadAsync(conn, tx, pkid);
        if (before is null) return MenuItemDelete.NotFound;

        try
        {
            var rows = await conn.ExecuteAsync("DELETE FROM MenuItem WHERE pkid = @pkid", new { pkid }, tx);
            if (rows == 0) return MenuItemDelete.NotFound;
        }
        catch (SqlException ex) when (ex.Number == 547)
        {
            tx.Rollback();
            return MenuItemDelete.Referenced;
        }

        await audit.LogDeleteAsync(conn, tx, TableName, before);
        tx.Commit();
        return MenuItemDelete.Deleted;
    }

    private static async Task<bool> IsGrantedAsync(IDbConnection conn, IDbTransaction tx, int pkid) =>
        await conn.ExecuteScalarAsync<int>("SELECT COUNT(1) FROM RoleMenuItem WHERE MenuItemId = @pkid", new { pkid }, tx) > 0;

    /// <summary>Reads one row inside the caller's transaction, so before/after see the same state as the change.</summary>
    private static Task<MenuItem?> LoadAsync(IDbConnection conn, IDbTransaction tx, int pkid) =>
        conn.QuerySingleOrDefaultAsync<MenuItem>($"{SelectSql} WHERE pkid = @pkid", new { pkid }, tx);
}
