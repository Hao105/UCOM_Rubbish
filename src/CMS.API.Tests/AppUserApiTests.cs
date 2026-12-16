using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using CMS.API.Services;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class AppUserApiTests : IDisposable
{
    private readonly FakeAppUserRepository _repo = new();
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _admin;
    private readonly HttpClient _nonAdmin;

    public AppUserApiTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s =>
            {
                s.Replace(ServiceDescriptor.Singleton<IAppUserRepository>(_repo));
                s.Replace(ServiceDescriptor.Scoped<IAuthRepository>(_ => new FakeAuthRepository()));
            }));
        // alice has the Admin role; carol is active but has no roles.
        _admin = _factory.CreateClient();
        _admin.UseBearer(TestAuth.LoginAsync(_factory.CreateClient(), "alice", FakeAuthRepository.AlicePassword).GetAwaiter().GetResult());
        _nonAdmin = _factory.CreateClient();
        _nonAdmin.UseBearer(TestAuth.LoginAsync(_factory.CreateClient(), "carol", "Carol#Test1").GetAwaiter().GetResult());
    }

    public void Dispose()
    {
        _admin.Dispose();
        _nonAdmin.Dispose();
        _factory.Dispose();
    }

    [Fact]
    public async Task GetAll_ReturnsUsers_AndNeverAPasswordOrHash()
    {
        var res = await _admin.GetAsync("/api/app-users");
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var body = await res.Content.ReadAsStringAsync();
        Assert.DoesNotContain("passwordHash", body, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("HASH-", body);
        Assert.Contains("alice", body);
    }

    [Fact]
    public async Task NonAdmin_IsForbidden()
    {
        var res = await _nonAdmin.GetAsync("/api/app-users");
        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Anonymous_IsUnauthorized()
    {
        using var anon = _factory.CreateClient();
        var res = await anon.GetAsync("/api/app-users");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task Query_InactiveOnly_FiltersByIsActive()
    {
        var res = await _admin.PostAsJsonAsync("/api/app-users/query", new AppUserQuery { IsActive = false });
        var items = await res.Content.ReadFromJsonAsync<List<AppUser>>();
        Assert.Equal(["dave"], items!.Select(i => i.UserId));
    }

    [Fact]
    public async Task Query_UncheckedIsActive_SentAsNull_DoesNotFilter()
    {
        var res = await _admin.PostAsync("/api/app-users/query",
            new StringContent("""{ "isActive": null }""", System.Text.Encoding.UTF8, "application/json"));
        var items = await res.Content.ReadFromJsonAsync<List<AppUser>>();
        Assert.Equal(3, items!.Count);
    }

    [Fact]
    public async Task Create_Returns201_AndStoresSha256OfDefaultPassword()
    {
        var req = new AppUserRequest { UserId = "erin", UserName = "Erin", IsActive = true };
        var res = await _admin.PostAsJsonAsync("/api/app-users", req);

        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        Assert.Equal(PasswordHasher.Hash(FakeAuthRepository.TestDefaultPassword), _repo.HashOf("erin"));
        Assert.DoesNotContain("Default#Test1", await res.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Create_IgnoresAnyPasswordSentByClient()
    {
        // Even if a client sends a password field, the stored hash is still the default password's hash.
        var res = await _admin.PostAsync("/api/app-users",
            new StringContent("""{ "userId": "frank", "userName": "Frank", "isActive": true, "password": "Mine#123", "passwordHash": "X" }""",
                System.Text.Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        Assert.Equal(PasswordHasher.Hash(FakeAuthRepository.TestDefaultPassword), _repo.HashOf("frank"));
    }

    [Fact]
    public async Task Create_MissingUserName_Returns400()
    {
        var res = await _admin.PostAsJsonAsync("/api/app-users", new AppUserRequest { UserId = "gina", UserName = "" });
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Update_ChangesNameAndStatus_ButNeverTouchesPasswordHash()
    {
        var before = _repo.HashOf("carol");
        var res = await _admin.PutAsJsonAsync("/api/app-users", new AppUserRequest { UserId = "carol", UserName = "Carol R", IsActive = false });

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        var updated = await _admin.GetFromJsonAsync<AppUser>("/api/app-users/carol");
        Assert.Equal("Carol R", updated!.UserName);
        Assert.False(updated.IsActive);
        Assert.Equal(before, _repo.HashOf("carol"));
    }

    [Fact]
    public async Task Update_Unknown_Returns404()
    {
        var res = await _admin.PutAsJsonAsync("/api/app-users", new AppUserRequest { UserId = "nobody", UserName = "N" });
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    [Fact]
    public async Task Get_Unknown_Returns404()
    {
        var res = await _admin.GetAsync("/api/app-users/nobody");
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    [Fact]
    public async Task Delete_Returns204_ThenNotFound()
    {
        Assert.Equal(HttpStatusCode.NoContent, (await _admin.DeleteAsync("/api/app-users/dave")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _admin.DeleteAsync("/api/app-users/dave")).StatusCode);
    }
}
