using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>In-memory IMenuRepository. Mirrors the SQL contract: active items only, grants filtered by RoleId.</summary>
public class FakeMenuRepository : IMenuRepository
{
    public List<MenuItem> Items { get; } = [];

    /// <summary>RoleId → granted MenuItem pkids (RoleMenuItem).</summary>
    public Dictionary<string, List<int>> Grants { get; } = new();

    public Task<IEnumerable<MenuItem>> GetActiveItemsAsync() =>
        Task.FromResult<IEnumerable<MenuItem>>(Items.Where(i => i.IsActive).ToList());

    public Task<IEnumerable<int>> GetGrantedItemIdsAsync(IReadOnlyCollection<string> roleIds) =>
        Task.FromResult<IEnumerable<int>>(
            roleIds.SelectMany(r => Grants.GetValueOrDefault(r) ?? []).Distinct().ToList());
}
