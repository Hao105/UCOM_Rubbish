using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>
/// In-memory IMenuAuthorizationRepository. Writes into the same Grants map as FakeMenuRepository,
/// so a change made here shows up in /api/menu/me, as it does with the real tables.
/// Audit is not modelled here.
/// </summary>
public class FakeMenuAuthorizationRepository(FakeMenuRepository menu, IEnumerable<string> roles) : IMenuAuthorizationRepository
{
    private readonly HashSet<string> _roles = roles.ToHashSet();

    public Task<bool> RoleExistsAsync(string roleId) => Task.FromResult(_roles.Contains(roleId));

    public Task<IReadOnlyCollection<int>> GetGrantedItemIdsAsync(string roleId) =>
        Task.FromResult<IReadOnlyCollection<int>>((menu.Grants.GetValueOrDefault(roleId) ?? []).OrderBy(x => x).ToList());

    public Task<MenuAuthorizationWrite> ReplaceGrantsAsync(string roleId, IReadOnlyCollection<int> menuItemIds)
    {
        if (!_roles.Contains(roleId)) return Task.FromResult(MenuAuthorizationWrite.RoleNotFound);
        menu.Grants[roleId] = menuItemIds.Distinct().ToList();
        return Task.FromResult(MenuAuthorizationWrite.Ok);
    }
}
