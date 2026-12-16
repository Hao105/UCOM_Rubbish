using CMS.API.Data;
using CMS.API.Models;
using Dapper;

namespace CMS.API.Repositories;

public class MenuRepository(IDbConnectionFactory db) : IMenuRepository
{
    public async Task<IEnumerable<MenuItem>> GetActiveItemsAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<MenuItem>(
            """
            SELECT pkid AS Pkid, ParentId, LabelEn, LabelZh, Route, Icon, SortOrder, IsActive
            FROM MenuItem
            WHERE IsActive = 1
            """);
    }

    public async Task<IEnumerable<int>> GetGrantedItemIdsAsync(IReadOnlyCollection<string> roleIds)
    {
        using var conn = db.Create();
        return await conn.QueryAsync<int>(
            "SELECT MenuItemId FROM RoleMenuItem WHERE RoleId IN @roleIds",
            new { roleIds = roleIds.ToArray() });
    }
}
