using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class MenuApiTests : IDisposable
{
    private const string Me = "/api/menu/me";

    private readonly FakeMenuRepository _repo = new();
    private readonly WebApplicationFactory<Program> _factory;

    public MenuApiTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s =>
            {
                s.Replace(ServiceDescriptor.Scoped<IMenuRepository>(_ => _repo));
                s.Replace(ServiceDescriptor.Scoped<IAuthRepository>(_ => new FakeAuthRepository()));
            }));

        _repo.Items.AddRange(
        [
            Item(1, null, "Admin", "系統管理", null, "pi pi-shield", 10),
            Item(2, 1, "AppRole", "角色", "/app-roles", "pi pi-id-card", 1),
            Item(3, 1, "AppUser", "使用者", "/app-users", "pi pi-users", 2),
            Item(4, null, "Course", "課程管理", null, "pi pi-book", 20),
            Item(5, 4, "Partner", "原廠", "/partners", "pi pi-building", 1),
            Item(6, 4, "Hidden", "停用項目", "/hidden", "pi pi-ban", 2, isActive: false),
            Item(7, null, "Empty", "空群組", null, "pi pi-folder", 30),
            Item(9, null, "Old", "舊群組", null, "pi pi-history", 40, isActive: false),
            Item(10, 9, "Legacy", "舊項目", "/legacy", "pi pi-clock", 1),
        ]);
        _repo.Grants["Admin"] = [2, 3];
        // 6 is inactive, 7 is an empty group, 10 sits under an inactive parent: none may appear.
        _repo.Grants["User"] = [5, 6, 7, 10];
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task Me_WithoutToken_Returns401()
    {
        using var client = _factory.CreateClient();
        var res = await client.GetAsync(Me);
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task Me_ForAdminAndUser_ReturnsTheUnionOfGrantedGroupsAndItems_SortedBySortOrder()
    {
        // alice holds Admin and User: Admin's items plus User's Partner, groups by SortOrder.
        var nodes = await GetMenuAsync("alice", "Alice#Test1");

        Assert.Equal(["Admin", "Course"], nodes.Select(n => n.LabelEn));
        Assert.Equal(["AppRole", "AppUser"], nodes[0].Children.Select(c => c.LabelEn));
        Assert.Equal(["Partner"], nodes[1].Children.Select(c => c.LabelEn));
    }

    [Fact]
    public async Task Me_ForUserOnly_OmitsInactiveItems_EmptyGroups_AndItemsUnderInactiveParents()
    {
        var nodes = await GetMenuAsync("dave", FakeAuthRepository.DavePassword);

        // Admin is not granted to User, so only Course remains, and only its active granted child.
        var course = Assert.Single(nodes);
        Assert.Equal("Course", course.LabelEn);
        Assert.Equal(["Partner"], course.Children.Select(c => c.LabelEn));
        Assert.DoesNotContain(nodes, n => n.LabelEn is "Empty" or "Old");
    }

    [Fact]
    public async Task Me_ReturnsLabelsRouteAndIconForEachNode()
    {
        var nodes = await GetMenuAsync("dave", FakeAuthRepository.DavePassword);
        var partner = nodes.Single().Children.Single();

        Assert.Equal("原廠", partner.LabelZh);
        Assert.Equal("/partners", partner.Route);
        Assert.Equal("pi pi-building", partner.Icon);
    }

    [Fact]
    public async Task Me_WithParentCycle_ReturnsWithoutHanging_AndHidesTheLoop()
    {
        // 11 and 12 point at each other. Granting 11 must not loop forever; the cycle is simply hidden.
        _repo.Items.Add(Item(11, 12, "Loop", "循環", "/loop", "pi pi-sync", 1));
        _repo.Items.Add(Item(12, 11, "LoopGroup", "循環群組", null, "pi pi-sync", 2));
        _repo.Grants["User"].Add(11);

        var nodes = await GetMenuAsync("dave", FakeAuthRepository.DavePassword).WaitAsync(TimeSpan.FromSeconds(10));

        Assert.Single(nodes);
        Assert.Equal("Course", nodes[0].LabelEn);
    }

    [Fact]
    public async Task Me_ForUserWithNoGrants_ReturnsEmptyMenu()
    {
        _repo.Grants.Clear();
        var nodes = await GetMenuAsync("dave", FakeAuthRepository.DavePassword);
        Assert.Empty(nodes);
    }

    private static MenuItem Item(int pkid, int? parentId, string en, string zh, string? route, string icon, int sort, bool isActive = true) =>
        new()
        {
            Pkid = pkid,
            ParentId = parentId,
            LabelEn = en,
            LabelZh = zh,
            Route = route,
            Icon = icon,
            SortOrder = sort,
            IsActive = isActive,
        };

    private async Task<List<MenuNodeResponse>> GetMenuAsync(string userId, string password)
    {
        using var anon = _factory.CreateClient();
        var token = await TestAuth.LoginAsync(anon, userId, password);
        using var client = _factory.CreateClient();
        client.UseBearer(token);

        var res = await client.GetAsync(Me);
        res.EnsureSuccessStatusCode();
        return (await res.Content.ReadFromJsonAsync<List<MenuNodeResponse>>())!;
    }

    private sealed record MenuNodeResponse(
        int Pkid,
        string LabelEn,
        string LabelZh,
        string? Route,
        string? Icon,
        List<MenuNodeResponse> Children);
}
