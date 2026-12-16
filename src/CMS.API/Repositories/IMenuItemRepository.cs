using CMS.API.Models;

namespace CMS.API.Repositories;

public enum MenuItemWrite { Ok, NotFound, RouteTaken }

public enum MenuItemDelete { Deleted, NotFound, Referenced }

/// <summary>Admin CRUD on MenuItem. Every write runs in one transaction with its RowAudit row.</summary>
public interface IMenuItemRepository
{
    /// <summary>Every MenuItem row, active or not, ordered for the editor.</summary>
    Task<IEnumerable<MenuItem>> GetAllAsync();

    Task<MenuItem?> GetByIdAsync(int pkid);

    /// <summary>Inserts the item. RouteTaken when another item already has the route (unique index).</summary>
    Task<(MenuItemWrite Status, int Pkid)> CreateAsync(MenuItemRequest request);

    Task<MenuItemWrite> UpdateAsync(MenuItemRequest request);

    /// <summary>Referenced when it still has children (FK) or role grants (FK).</summary>
    Task<MenuItemDelete> DeleteAsync(int pkid);
}
