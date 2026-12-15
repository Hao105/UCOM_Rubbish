using System.Net;
using System.Net.Http.Json;
using CMS.API.Data;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class AppUsersApiTests : IDisposable
{
    private readonly FakeAppUserRepository _repo = new();
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public AppUsersApiTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s => s.Replace(ServiceDescriptor.Singleton<IAppUserRepository>(_repo))));
        _client = _factory.CreateClient();
    }

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    private async Task<string[]> QueryIds(AppUserQuery query)
    {
        var res = await _client.PostAsJsonAsync("/api/app-users/query", query);
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        return (await res.Content.ReadFromJsonAsync<List<AppUser>>())!.Select(u => u.UserId).ToArray();
    }

    // ---- list / filter ----

    [Fact]
    public async Task GetAll_ReturnsAllUsers_OrderedByUserId()
    {
        var users = await _client.GetFromJsonAsync<List<AppUser>>("/api/app-users");

        Assert.Equal(["helen", "jenny", "miles"], users!.Select(u => u.UserId));
        Assert.Equal(1, users!.Single(u => u.UserId == "helen").RoleCount);
    }

    [Fact]
    public async Task Query_EachFilter_NarrowsTheRows()
    {
        Assert.Equal(3, (await QueryIds(new())).Length);
        Assert.Equal(["miles"], await QueryIds(new() { Keyword = "sun" }));
        Assert.Equal(["jenny"], await QueryIds(new() { IsActive = false }));
        Assert.Equal(["helen"], await QueryIds(new() { RoleId = "Admin" }));
    }

    [Fact]
    public async Task Query_PasswordUpdatedRange_IsInclusiveOnBothEnds()
    {
        var day = new DateOnly(2026, 3, 10);
        Assert.Equal(["helen"], await QueryIds(new() { PasswordUpdatedFrom = day, PasswordUpdatedTo = day }));
        Assert.Empty(await QueryIds(new() { PasswordUpdatedFrom = day.AddDays(1) }));
        Assert.Empty(await QueryIds(new() { PasswordUpdatedTo = day.AddDays(-1) }));
    }

    // ---- view ----

    [Fact]
    public async Task Get_ExistingPkid_ReturnsUserWithRoles()
    {
        var user = await _client.GetFromJsonAsync<AppUser>("/api/app-users/1");

        Assert.Equal("helen", user!.UserId);
        Assert.Equal(["Admin"], user.Roles.Select(r => r.RoleId));
    }

    [Fact]
    public async Task Get_UnknownPkid_Returns404() =>
        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync("/api/app-users/999")).StatusCode);

    // ---- add ----

    [Fact]
    public async Task Create_ValidRequest_Returns201AndStoresHashedDefaultPassword()
    {
        var res = await _client.PostAsJsonAsync("/api/app-users",
            new AppUserRequest { UserId = "  amy ", UserName = "Amy", RoleIds = ["Admin", "User"] });
        var body = await res.Content.ReadFromJsonAsync<Dictionary<string, int>>();

        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        Assert.Equal("/api/app-users/4", res.Headers.Location?.AbsolutePath);
        Assert.Equal(4, body!["pkid"]);
        var created = _repo.Users.Single(u => u.Pkid == 4);
        Assert.Equal("amy", created.UserId); // trimmed
        Assert.True(created.IsActive);
        Assert.Null(created.PasswordUpdatedTime);
        Assert.Equal(["Admin", "User"], _repo.RolesOf("amy"));
        Assert.Equal(DefaultPassword.Hash("test-default"), _repo.Hashes["amy"]);
    }

    [Fact]
    public async Task Create_DefaultPasswordNotConfigured_Returns500WithMessageAndInsertsNothing()
    {
        _repo.ConfigValue = null;

        var res = await _client.PostAsJsonAsync("/api/app-users", new AppUserRequest { UserId = "amy", UserName = "Amy" });
        var body = await res.Content.ReadFromJsonAsync<Dictionary<string, string>>();

        Assert.Equal(HttpStatusCode.InternalServerError, res.StatusCode);
        Assert.Contains("appConfig", body!["message"]);
        Assert.Equal(3, _repo.Users.Count);
    }

    [Fact]
    public async Task Create_DuplicateUserId_Returns409()
    {
        var res = await _client.PostAsJsonAsync("/api/app-users", new AppUserRequest { UserId = "helen", UserName = "Dup" });

        Assert.Equal(HttpStatusCode.Conflict, res.StatusCode);
        Assert.Equal(3, _repo.Users.Count);
    }

    [Theory]
    [InlineData("", "Name")]
    [InlineData("   ", "Name")]
    [InlineData("id", "")]
    public async Task Create_MissingRequiredField_Returns400(string userId, string userName)
    {
        var res = await _client.PostAsJsonAsync("/api/app-users", new AppUserRequest { UserId = userId, UserName = userName });
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Create_TooLongUserId_Returns400()
    {
        var res = await _client.PostAsJsonAsync("/api/app-users",
            new AppUserRequest { UserId = new string('x', 201), UserName = "x" });
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    // ---- edit ----

    [Fact]
    public async Task Update_ExistingPkidInBody_UpdatesFieldsAndRoles()
    {
        var res = await _client.PutAsJsonAsync("/api/app-users",
            new AppUserRequest { Pkid = 1, UserId = "renamed", UserName = "Helen Wu", IsActive = false, RoleIds = ["User"] });

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        var updated = _repo.Users.Single(u => u.Pkid == 1);
        Assert.Equal(("helen", "Helen Wu", false), (updated.UserId, updated.UserName, updated.IsActive));
        Assert.Equal(["User"], _repo.RolesOf("helen"));
    }

    [Fact]
    public async Task Update_UnknownPkid_Returns404()
    {
        var res = await _client.PutAsJsonAsync("/api/app-users", new AppUserRequest { Pkid = 999, UserId = "x", UserName = "x" });
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    // ---- delete ----

    [Fact]
    public async Task Delete_ExistingPkid_Returns204()
    {
        Assert.Equal(HttpStatusCode.NoContent, (await _client.DeleteAsync("/api/app-users/3")).StatusCode);
        Assert.DoesNotContain(_repo.Users, u => u.Pkid == 3);
    }

    [Fact]
    public async Task Delete_UnknownPkid_Returns404() =>
        Assert.Equal(HttpStatusCode.NotFound, (await _client.DeleteAsync("/api/app-users/999")).StatusCode);

    // ---- PasswordHash never crosses the API ----

    [Fact]
    public void Dtos_HaveNoPasswordHashProperty()
    {
        foreach (var type in new[] { typeof(AppUser), typeof(AppUserRequest), typeof(AppUserQuery) })
            Assert.DoesNotContain(type.GetProperties(), p => p.Name.Contains("Hash", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task PasswordHash_SentByCaller_IsIgnoredAndNeverReturned()
    {
        await _client.PutAsJsonAsync("/api/app-users",
            new { pkid = 1, userId = "helen", userName = "Helen", isActive = true, passwordHash = "evil" });
        await _client.PostAsJsonAsync("/api/app-users",
            new { userId = "amy", userName = "Amy", passwordHash = "evil" });

        Assert.Equal("original-hash", _repo.Hashes["helen"]);
        Assert.Equal(DefaultPassword.Hash("test-default"), _repo.Hashes["amy"]);
        foreach (var url in new[] { "/api/app-users", "/api/app-users/1" })
            Assert.DoesNotContain("passwordHash", await _client.GetStringAsync(url), StringComparison.OrdinalIgnoreCase);
    }
}
