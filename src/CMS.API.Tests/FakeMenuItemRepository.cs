using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>
/// In-memory IMenuItemRepository. Mirrors the SQL contract: route uniqueness (2601/2627 → RouteTaken),
/// missing parent (547 → ParentNotFound), a granted leaf cannot lose its route (Granted),
/// children or grants block delete (547 → Referenced). Audit is not modelled here.
/// </summary>
public class FakeMenuItemRepository : IMenuItemRepository
{
    public List<MenuItem> Items { get; } = [];

    /// <summary>RoleMenuItem rows: (RoleId, MenuItemId).</summary>
    public List<(string RoleId, int MenuItemId)> Grants { get; } = [];

    /// <summary>Runs just before a write, to simulate another admin's change after the controller validated.</summary>
    public Action? BeforeWrite { get; set; }

    private int _nextId = 100;

    public Task<IEnumerable<MenuItem>> GetAllAsync() =>
        Task.FromResult<IEnumerable<MenuItem>>(Items.OrderBy(i => i.SortOrder).ThenBy(i => i.Pkid).Select(Clone).ToList());

    public Task<MenuItem?> GetByIdAsync(int pkid) =>
        Task.FromResult(Items.FirstOrDefault(i => i.Pkid == pkid) is { } found ? Clone(found) : null);

    public Task<(MenuItemWrite Status, int Pkid)> CreateAsync(MenuItemRequest request)
    {
        BeforeWrite?.Invoke();
        if (ParentMissing(request)) return Task.FromResult((MenuItemWrite.ParentNotFound, 0));
        if (RouteTaken(request.Route, exceptPkid: null)) return Task.FromResult((MenuItemWrite.RouteTaken, 0));
        var pkid = ++_nextId;
        Items.Add(FromRequest(request, pkid));
        return Task.FromResult((MenuItemWrite.Ok, pkid));
    }

    public Task<MenuItemWrite> UpdateAsync(MenuItemRequest request)
    {
        BeforeWrite?.Invoke();
        var index = Items.FindIndex(i => i.Pkid == request.Pkid);
        if (index < 0) return Task.FromResult(MenuItemWrite.NotFound);
        if (RouteTaken(request.Route, exceptPkid: request.Pkid)) return Task.FromResult(MenuItemWrite.RouteTaken);
        if (ParentMissing(request)) return Task.FromResult(MenuItemWrite.ParentNotFound);
        if (Items[index].Route is not null && request.Route is null && Grants.Any(g => g.MenuItemId == request.Pkid))
            return Task.FromResult(MenuItemWrite.Granted);
        Items[index] = FromRequest(request, request.Pkid);
        return Task.FromResult(MenuItemWrite.Ok);
    }

    public Task<MenuItemDelete> DeleteAsync(int pkid)
    {
        if (Items.All(i => i.Pkid != pkid)) return Task.FromResult(MenuItemDelete.NotFound);
        var referenced = Items.Any(i => i.ParentId == pkid) || Grants.Any(g => g.MenuItemId == pkid);
        if (referenced) return Task.FromResult(MenuItemDelete.Referenced);
        Items.RemoveAll(i => i.Pkid == pkid);
        return Task.FromResult(MenuItemDelete.Deleted);
    }

    private bool ParentMissing(MenuItemRequest request) =>
        request.ParentId is int parentId && Items.All(i => i.Pkid != parentId);

    private bool RouteTaken(string? route, int? exceptPkid) =>
        route is not null && Items.Any(i => i.Route == route && i.Pkid != exceptPkid);

    private static MenuItem FromRequest(MenuItemRequest r, int pkid) => new()
    {
        Pkid = pkid,
        ParentId = r.ParentId,
        LabelEn = r.LabelEn,
        LabelZh = r.LabelZh,
        Route = r.Route,
        Icon = r.Icon,
        SortOrder = r.SortOrder,
        IsActive = r.IsActive,
    };

    private static MenuItem Clone(MenuItem i) => new()
    {
        Pkid = i.Pkid, ParentId = i.ParentId, LabelEn = i.LabelEn, LabelZh = i.LabelZh,
        Route = i.Route, Icon = i.Icon, SortOrder = i.SortOrder, IsActive = i.IsActive,
    };
}
