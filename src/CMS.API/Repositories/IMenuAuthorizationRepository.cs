using CMS.API.Models;

namespace CMS.API.Repositories;

public enum MenuAuthorizationWrite
{
    Ok,
    RoleNotFound,
    /// <summary>An item was deleted or turned into a group after the request was validated.</summary>
    InvalidItem,
    /// <summary>The same grant was added by someone else at the same time (unique key).</summary>
    Conflict,
}

public interface IMenuAuthorizationRepository
{
    Task<bool> RoleExistsAsync(string roleId);

    Task<IReadOnlyCollection<int>> GetGrantedItemIdsAsync(string roleId);

    /// <summary>Makes the role's grants exactly <paramref name="menuItemIds"/>; inserts and deletes are audited in one transaction.</summary>
    Task<MenuAuthorizationWrite> ReplaceGrantsAsync(string roleId, IReadOnlyCollection<int> menuItemIds);
}
