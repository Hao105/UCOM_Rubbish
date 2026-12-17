using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class AppRolesApiTests : IDisposable
{
    private readonly FakeAppRoleRepository _repo = new();
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public AppRolesApiTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s =>
            {
                s.Replace(ServiceDescriptor.Singleton<IAppRoleRepository>(_repo));
                s.Replace(ServiceDescriptor.Scoped<IAuthRepository>(_ => new FakeAuthRepository()));
            }));
        // All AppRole endpoints require a Bearer token now; log in as an active user.
        var token = TestAuth.LoginAsync(_factory.CreateClient(), "alice", FakeAuthRepository.AlicePassword)
            .GetAwaiter().GetResult();
        _client = _factory.CreateClient();
        _client.UseBearer(token);
    }

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    // ---- list / filter ----

    [Fact]
    public async Task GetAll_ReturnsAllRoles_OrderedByRoleId()
    {
        var roles = await _client.GetFromJsonAsync<List<AppRole>>("/api/app-roles");

        Assert.NotNull(roles);
        Assert.Equal(["Admin", "Editor", "User"], roles!.Select(r => r.RoleId));
        Assert.Equal(1, roles.Single(r => r.RoleId == "Admin").UserCount);
    }

    [Fact]
    public async Task Query_WithKeyword_MatchesRoleIdNameOrDescription()
    {
        var res = await _client.PostAsJsonAsync("/api/app-roles/query", new AppRoleQuery { Keyword = "管理" });
        var roles = await res.Content.ReadFromJsonAsync<List<AppRole>>();

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal(["Admin"], roles!.Select(r => r.RoleId));
    }

    [Fact]
    public async Task Query_WithPermissionLevelRange_FiltersRows()
    {
        var res = await _client.PostAsJsonAsync("/api/app-roles/query",
            new AppRoleQuery { PermissionLevelFrom = 10, PermissionLevelTo = 100 });
        var roles = await res.Content.ReadFromJsonAsync<List<AppRole>>();

        Assert.Equal(["Editor", "User"], roles!.Select(r => r.RoleId));
    }

    [Fact]
    public async Task Query_WithEmptyFilter_ReturnsAll()
    {
        var res = await _client.PostAsJsonAsync("/api/app-roles/query", new AppRoleQuery());
        var roles = await res.Content.ReadFromJsonAsync<List<AppRole>>();

        Assert.Equal(3, roles!.Count);
    }

    // ---- view ----

    [Fact]
    public async Task Get_ExistingPkid_ReturnsRoleWithUsers()
    {
        var role = await _client.GetFromJsonAsync<AppRole>("/api/app-roles/1");

        Assert.Equal("Admin", role!.RoleId);
        Assert.Equal("Administrator", role.RoleName);
        Assert.Equal(["helen"], role.Users.Select(u => u.UserId));
    }

    [Fact]
    public async Task Get_UnknownPkid_Returns404()
    {
        var res = await _client.GetAsync("/api/app-roles/999");
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    // ---- add ----

    [Fact]
    public async Task Create_ValidRequest_Returns201WithPkid()
    {
        var req = new AppRoleRequest
        {
            RoleId = "  Auditor ", RoleName = "Auditor", PermissionLevel = 20,
            Description = "稽核", UserIds = ["helen", "miles"]
        };

        var res = await _client.PostAsJsonAsync("/api/app-roles", req);
        var body = await res.Content.ReadFromJsonAsync<Dictionary<string, int>>();

        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        Assert.Equal("/api/app-roles/4", res.Headers.Location?.AbsolutePath);
        Assert.Equal(4, body!["pkid"]);
        var created = _repo.Roles.Single(r => r.Pkid == 4);
        Assert.Equal("Auditor", created.RoleId); // trimmed
        Assert.Equal(["helen", "miles"], _repo.UsersOf("Auditor"));
    }

    [Fact]
    public async Task Create_DuplicateRoleId_Returns409()
    {
        var res = await _client.PostAsJsonAsync("/api/app-roles",
            new AppRoleRequest { RoleId = "Admin", RoleName = "Dup" });

        Assert.Equal(HttpStatusCode.Conflict, res.StatusCode);
        Assert.Equal(3, _repo.Roles.Count);
    }

    [Theory]
    [InlineData("", "Name")]
    [InlineData("Id", "")]
    public async Task Create_MissingRequiredField_Returns400(string roleId, string roleName)
    {
        var res = await _client.PostAsJsonAsync("/api/app-roles",
            new AppRoleRequest { RoleId = roleId, RoleName = roleName });

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    // ---- edit ----

    [Fact]
    public async Task Update_ExistingPkidInBody_UpdatesFieldsAndUsers()
    {
        var req = new AppRoleRequest
        {
            Pkid = 2, RoleId = "User", RoleName = "Member", PermissionLevel = 90,
            Description = "會員", UserIds = ["jenny"]
        };

        var res = await _client.PutAsJsonAsync("/api/app-roles", req);

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        var updated = _repo.Roles.Single(r => r.Pkid == 2);
        Assert.Equal(("Member", 90, "會員"), (updated.RoleName, updated.PermissionLevel, updated.Description));
        Assert.Equal(["jenny"], _repo.UsersOf("User"));
    }

    [Fact]
    public async Task Update_UnknownPkid_Returns404()
    {
        var res = await _client.PutAsJsonAsync("/api/app-roles",
            new AppRoleRequest { Pkid = 999, RoleId = "X", RoleName = "X" });

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    // ---- delete ----

    [Fact]
    public async Task Delete_ExistingPkid_Returns204()
    {
        var res = await _client.DeleteAsync("/api/app-roles/3");

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        Assert.DoesNotContain(_repo.Roles, r => r.Pkid == 3);
    }

    [Fact]
    public async Task Delete_RoleWithMenuGrants_Returns409WithMessage_AndKeepsTheRoleAndItsUsers()
    {
        _repo.RolesWithMenuGrants.Add("Admin");

        var res = await _client.DeleteAsync("/api/app-roles/1");

        Assert.Equal(HttpStatusCode.Conflict, res.StatusCode);
        var body = await res.Content.ReadFromJsonAsync<Dictionary<string, string>>();
        Assert.Contains("選單授權", body!["message"]);
        Assert.Contains(_repo.Roles, r => r.RoleId == "Admin");
        Assert.Equal(["helen"], _repo.UsersOf("Admin"));
    }

    [Fact]
    public async Task Delete_UnknownPkid_Returns404()
    {
        var res = await _client.DeleteAsync("/api/app-roles/999");
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    // ---- infrastructure ----

    [Fact]
    public async Task Cors_AllowsLocalhostOrigin()
    {
        var msg = new HttpRequestMessage(HttpMethod.Options, "/api/app-roles");
        msg.Headers.Add("Origin", "http://localhost:4200");
        msg.Headers.Add("Access-Control-Request-Method", "GET");

        var res = await _client.SendAsync(msg);

        Assert.Equal("http://localhost:4200",
            res.Headers.GetValues("Access-Control-Allow-Origin").Single());
    }

    [Fact]
    public async Task Swagger_DocumentIsServed()
    {
        var res = await _client.GetAsync("/swagger/v1/swagger.json");
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
    }
}
