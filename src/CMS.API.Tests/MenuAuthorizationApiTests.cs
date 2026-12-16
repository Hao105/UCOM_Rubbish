using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class MenuAuthorizationApiTests : IDisposable
{
    private const string Base = "/api/menu-authorization";

    private readonly FakeMenuRepository _menu = new();
    private readonly FakeMenuItemRepository _items = new();
    private readonly WebApplicationFactory<Program> _factory;

    public MenuAuthorizationApiTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s =>
            {
                s.Replace(ServiceDescriptor.Scoped<IMenuRepository>(_ => _menu));
                s.Replace(ServiceDescriptor.Scoped<IMenuItemRepository>(_ => _items));
                s.Replace(ServiceDescriptor.Scoped<IMenuAuthorizationRepository>(_ => new FakeMenuAuthorizationRepository(_menu, ["Admin", "User"])));
                s.Replace(ServiceDescriptor.Scoped<IAuthRepository>(_ => new FakeAuthRepository()));
            }));

        var all = new[]
        {
            Item(1, null, "Admin", "系統管理", null, 10),
            Item(2, 1, "AppRole", "角色", "/app-roles", 1),
            Item(3, 1, "AppUser", "使用者", "/app-users", 2),
            Item(4, null, "Course", "課程管理", null, 20),
            Item(5, 4, "Partner", "原廠", "/partners", 1),
        };
        _items.Items.AddRange(all);
        _menu.Items.AddRange(all);
        _menu.Grants["Admin"] = [2, 3, 5];
        _menu.Grants["User"] = [];
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task AnyEndpoint_WithoutToken_Returns401()
    {
        using var client = _factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync($"{Base}/Admin")).StatusCode);
    }

    [Fact]
    public async Task AnyEndpoint_ForNonAdmin_Returns403()
    {
        using var client = await ClientAsync("dave", FakeAuthRepository.DavePassword);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"{Base}/Admin")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PutAsJsonAsync($"{Base}/User", new MenuAuthorizationRequest { MenuItemIds = [3] })).StatusCode);
    }

    [Fact]
    public async Task Get_ReturnsTheRolesGrantedLeaves()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");

        var res = await client.GetFromJsonAsync<MenuAuthorizationResponse>($"{Base}/Admin");

        Assert.Equal("Admin", res!.RoleId);
        Assert.Equal([2, 3, 5], res.MenuItemIds);
    }

    [Fact]
    public async Task Get_UnknownRole_Returns404()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"{Base}/Ghost")).StatusCode);
    }

    [Fact]
    public async Task Put_ReplacesTheRolesLeaves_AndGetReflectsIt()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");

        var put = await client.PutAsJsonAsync($"{Base}/Admin", new MenuAuthorizationRequest { MenuItemIds = [2, 5] });
        Assert.Equal(HttpStatusCode.NoContent, put.StatusCode);

        var res = await client.GetFromJsonAsync<MenuAuthorizationResponse>($"{Base}/Admin");
        Assert.Equal([2, 5], res!.MenuItemIds);
    }

    [Fact]
    public async Task Put_GroupId_Returns400_AndChangesNothing()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");

        var res = await client.PutAsJsonAsync($"{Base}/User", new MenuAuthorizationRequest { MenuItemIds = [4] });

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Empty(_menu.Grants["User"]);
    }

    [Fact]
    public async Task Put_UnknownMenuItem_Returns400()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PutAsJsonAsync($"{Base}/User", new MenuAuthorizationRequest { MenuItemIds = [999] });
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Put_UnknownRole_Returns404()
    {
        using var client = await ClientAsync("alice", "Alice#Test1");
        var res = await client.PutAsJsonAsync($"{Base}/Ghost", new MenuAuthorizationRequest { MenuItemIds = [2] });
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    [Fact]
    public async Task Put_ChangesTheRolesSidebar_ForTheNextLogin()
    {
        // dave holds only User. Grant User the AppUser leaf; a fresh login must see it under Admin.
        using (var admin = await ClientAsync("alice", "Alice#Test1"))
        {
            var put = await admin.PutAsJsonAsync($"{Base}/User", new MenuAuthorizationRequest { MenuItemIds = [3] });
            Assert.Equal(HttpStatusCode.NoContent, put.StatusCode);
        }

        var nodes = await GetMenuAsync("dave", FakeAuthRepository.DavePassword);

        var group = Assert.Single(nodes);
        Assert.Equal("Admin", group.LabelEn);
        Assert.Equal(["AppUser"], group.Children.Select(c => c.LabelEn));
    }

    private async Task<HttpClient> ClientAsync(string userId, string password)
    {
        using var anon = _factory.CreateClient();
        var token = await TestAuth.LoginAsync(anon, userId, password);
        var client = _factory.CreateClient();
        client.UseBearer(token);
        return client;
    }

    private async Task<List<NodeDto>> GetMenuAsync(string userId, string password)
    {
        using var anon = _factory.CreateClient();
        var token = await TestAuth.LoginAsync(anon, userId, password);
        using var client = _factory.CreateClient();
        client.UseBearer(token);
        var res = await client.GetAsync("/api/menu/me");
        res.EnsureSuccessStatusCode();
        return (await res.Content.ReadFromJsonAsync<List<NodeDto>>())!;
    }

    private sealed record NodeDto(string LabelEn, List<NodeDto> Children);

    private static MenuItem Item(int pkid, int? parentId, string en, string zh, string? route, int sort) =>
        new()
        {
            Pkid = pkid,
            ParentId = parentId,
            LabelEn = en,
            LabelZh = zh,
            Route = route,
            Icon = null,
            SortOrder = sort,
            IsActive = true,
        };
}
