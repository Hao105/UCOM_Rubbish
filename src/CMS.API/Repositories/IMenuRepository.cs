using CMS.API.Models;

namespace CMS.API.Repositories;

public interface IMenuRepository
{
    /// <summary>Every active MenuItem row (groups and leaves).</summary>
    Task<IEnumerable<MenuItem>> GetActiveItemsAsync();

    /// <summary>MenuItem pkids granted to any of the given roles (RoleMenuItem).</summary>
    Task<IEnumerable<int>> GetGrantedItemIdsAsync(IReadOnlyCollection<string> roleIds);
}
