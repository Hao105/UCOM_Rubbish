using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class MenuItemsApiTests : IDisposable
{
    private const string Base = "/api/menu-items";

    private readonly FakeMenuItemRepository _repo = new();
    private readonly WebApplicationFactory<Program> _factory;

    public MenuItemsApiTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s =>
            {
                s.Replace(ServiceDescriptor.Scoped<IMenuItemRepository>(_ => _repo));
                s.Replace(ServiceDescriptor.Scoped<IAuthRepository>(_ => new FakeAuthRepository()));
            }));

        _repo.Items.AddRange(
        [
            Item(1, null, "Admin", "系統管理", null, 10),
            Item(2, 1, "AppRole", "角色", "/app-roles", 1),
            Item(3, null, "Course", "課程管理", null, 20),
            Item(4, 3, "Partner", "原廠", "/partners", 1),
            Item(5, 3, "Hidden", "停用", "/hidden", 2, isActive: false),
        ]);
        _repo.Grants.Add(("Admin", 2));
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task AnyEndpoint_WithoutToken_Returns401()
    {
        using var client = _factory.CreateClient();
        var res = await client.GetAsync(Base);
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task AnyEndpoint_ForNonAdmin_Returns403()
    {
        using var client = await ClientAsync("dave", FakeAuthRepository.DavePassword);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync(Base)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsJsonAsync(Base, Leaf(parent: 1, route: "/x"))).StatusCode);
    }

    [Fact]
    public async Task ItemEndpoints_ForNonAdmin_Returns403_ForGetById_Put_AndDelete()
    {
        using var client = await ClientAsync("dave", FakeAuthRepository.DavePassword);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"{Base}/2")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PutAsJsonAsync($"{Base}/2", Leaf(parent: 1, route: "/x"))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.DeleteAsync($"{Base}/2")).StatusCode);
    }

    [Fact]
    public async Task List_ForAdmin_IncludesInactiveItems()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        var rows = await client.GetFromJsonAsync<List<MenuItem>>(Base);
        Assert.Equal(5, rows!.Count);
        Assert.Contains(rows, r => r.LabelEn == "Hidden" && !r.IsActive);
    }

    [Fact]
    public async Task Create_LeafUnderTopLevelGroup_Returns201()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PostAsJsonAsync(Base, Leaf(parent: 1, route: "/app-users", en: "AppUser", zh: "使用者"));

        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        Assert.Contains(_repo.Items, i => i.Route == "/app-users" && i.ParentId == 1);
    }

    [Fact]
    public async Task Create_TopLevelGroupWithRoute_Returns400()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PostAsJsonAsync(Base, Group(route: "/nope"));
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Create_LeafWithoutRoute_Returns400()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PostAsJsonAsync(Base, Leaf(parent: 1, route: null));
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Create_UnderALeaf_Returns400()
    {
        // 2 is a leaf: only top-level groups may hold items (two levels, as the menu supports).
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PostAsJsonAsync(Base, Leaf(parent: 2, route: "/deeper"));
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Create_RouteNotStartingWithSlash_Returns400()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PostAsJsonAsync(Base, Leaf(parent: 1, route: "app-users"));
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Create_DuplicateRoute_Returns409()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PostAsJsonAsync(Base, Leaf(parent: 1, route: "/app-roles"));
        Assert.Equal(HttpStatusCode.Conflict, res.StatusCode);
    }

    [Fact]
    public async Task Create_WithBlankLabel_Returns400()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PostAsJsonAsync(Base, Leaf(parent: 1, route: "/blank", en: "  ", zh: "x"));
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Update_ItemAsItsOwnParent_Returns400()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PutAsJsonAsync($"{Base}/2", Leaf(pkid: 2, parent: 2, route: "/app-roles"));
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Update_GroupWithChildrenGainingARoute_Returns400()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PutAsJsonAsync($"{Base}/3", Group(pkid: 3, route: "/course"));
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Update_GroupWithChildrenMovedUnderAnotherGroup_Returns400()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PutAsJsonAsync($"{Base}/3", Leaf(pkid: 3, parent: 1, route: "/course"));
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Update_RouteTakenByAnotherItem_Returns409()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PutAsJsonAsync($"{Base}/4", Leaf(pkid: 4, parent: 3, route: "/app-roles"));
        Assert.Equal(HttpStatusCode.Conflict, res.StatusCode);
    }

    [Fact]
    public async Task Update_ChangingOwnLabel_Returns204()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PutAsJsonAsync($"{Base}/4", Leaf(pkid: 4, parent: 3, route: "/partners", en: "Partner 2"));
        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        Assert.Equal("Partner 2", _repo.Items.Single(i => i.Pkid == 4).LabelEn);
    }

    [Fact]
    public async Task Update_GrantedLeafTurnedIntoAGroup_Returns409WithMessage_AndChangesNothing()
    {
        // 2 is granted to Admin. A group cannot be granted, so the grant would be orphaned.
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PutAsJsonAsync($"{Base}/2", Group(pkid: 2));

        Assert.Equal(HttpStatusCode.Conflict, res.StatusCode);
        var body = await res.Content.ReadFromJsonAsync<Dictionary<string, string>>();
        Assert.Contains("角色授權", body!["message"]);
        Assert.Equal("/app-roles", _repo.Items.Single(i => i.Pkid == 2).Route);
    }

    [Fact]
    public async Task Update_UngrantedLeafTurnedIntoAGroup_Returns204()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PutAsJsonAsync($"{Base}/4", Group(pkid: 4));

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        Assert.Null(_repo.Items.Single(i => i.Pkid == 4).Route);
    }

    [Fact]
    public async Task Update_GrantedLeafKeepingItsRoute_Returns204()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PutAsJsonAsync($"{Base}/2", Leaf(pkid: 2, parent: 3, route: "/roles"));
        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
    }

    [Fact]
    public async Task Create_WhenTheParentIsDeletedMeanwhile_Returns400()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        _repo.BeforeWrite = () => _repo.Items.RemoveAll(i => i.Pkid == 1);

        var res = await client.PostAsJsonAsync(Base, Leaf(parent: 1, route: "/app-users"));

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.DoesNotContain(_repo.Items, i => i.Route == "/app-users");
    }

    [Fact]
    public async Task Update_WhenTheParentIsDeletedMeanwhile_Returns400()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        _repo.BeforeWrite = () => _repo.Items.RemoveAll(i => i.Pkid == 1);

        var res = await client.PutAsJsonAsync($"{Base}/4", Leaf(pkid: 4, parent: 1, route: "/partners"));

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Equal(3, _repo.Items.Single(i => i.Pkid == 4).ParentId);
    }

    [Fact]
    public async Task Update_Unknown_Returns404()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PutAsJsonAsync($"{Base}/999", Leaf(pkid: 999, parent: 1, route: "/zzz"));
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    [Fact]
    public async Task Delete_GroupWithChildren_Returns409()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        Assert.Equal(HttpStatusCode.Conflict, (await client.DeleteAsync($"{Base}/3")).StatusCode);
    }

    [Fact]
    public async Task Delete_ItemStillGrantedToARole_Returns409()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        Assert.Equal(HttpStatusCode.Conflict, (await client.DeleteAsync($"{Base}/2")).StatusCode);
    }

    [Fact]
    public async Task Delete_LeafWithNoGrants_Returns204()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"{Base}/4")).StatusCode);
        Assert.DoesNotContain(_repo.Items, i => i.Pkid == 4);
    }

    [Fact]
    public async Task Delete_Unknown_Returns404()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        Assert.Equal(HttpStatusCode.NotFound, (await client.DeleteAsync($"{Base}/999")).StatusCode);
    }

    private async Task<HttpClient> ClientAsync(string userId, string password)
    {
        using var anon = _factory.CreateClient();
        var token = await TestAuth.LoginAsync(anon, userId, password);
        var client = _factory.CreateClient();
        client.UseBearer(token);
        return client;
    }

    private static MenuItem Item(int pkid, int? parentId, string en, string zh, string? route, int sort, bool isActive = true) =>
        new() { Pkid = pkid, ParentId = parentId, LabelEn = en, LabelZh = zh, Route = route, SortOrder = sort, IsActive = isActive };

    private static MenuItemRequest Leaf(int? pkid = null, int? parent = null, string? route = null, string en = "Item", string zh = "項目") => new()
    {
        Pkid = pkid ?? 0, ParentId = parent, LabelEn = en, LabelZh = zh, Route = route, Icon = "pi pi-circle", SortOrder = 1, IsActive = true,
    };

    private static MenuItemRequest Group(int? pkid = null, string? route = null) => new()
    {
        Pkid = pkid ?? 0, ParentId = null, LabelEn = "Group", LabelZh = "群組", Route = route, Icon = "pi pi-folder", SortOrder = 1, IsActive = true,
    };
}
