using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.IdentityModel.Tokens;

namespace CMS.API.Tests;

public class ProtectedEndpointTests : IDisposable
{
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _anonymous;

    public ProtectedEndpointTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s =>
            {
                s.Replace(ServiceDescriptor.Singleton<IAppRoleRepository>(new FakeAppRoleRepository()));
                s.Replace(ServiceDescriptor.Scoped<IAuthRepository>(_ => new FakeAuthRepository()));
            }));
        _anonymous = _factory.CreateClient();
    }

    public void Dispose()
    {
        _anonymous.Dispose();
        _factory.Dispose();
    }

    [Fact]
    public async Task ProtectedEndpoint_WithoutToken_Returns401()
    {
        var res = await _anonymous.GetAsync("/api/app-roles");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task ProtectedEndpoint_WithGarbageToken_Returns401()
    {
        using var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "not-a-jwt");

        var res = await client.GetAsync("/api/app-roles");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task ProtectedEndpoint_TokenSignedWithOtherKey_Returns401()
    {
        var forged = new JwtSecurityToken(
            claims: [new Claim("userId", "alice"), new Claim("role", "Admin")],
            expires: DateTime.UtcNow.AddHours(1),
            signingCredentials: new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes("some-other-key-0123456789abcdefgh")),
                Microsoft.IdentityModel.Tokens.SecurityAlgorithms.HmacSha256));
        using var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", new JwtSecurityTokenHandler().WriteToken(forged));

        var res = await client.GetAsync("/api/app-roles");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task ProtectedEndpoint_WithValidToken_Returns200()
    {
        var token = await TestAuth.LoginAsync(_anonymous, "alice", FakeAuthRepository.AlicePassword);
        using var client = _factory.CreateClient();
        client.UseBearer(token);

        var res = await client.GetAsync("/api/app-roles");
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
    }

    [Fact]
    public async Task LookupsEndpoint_WithoutToken_Returns401()
    {
        var res = await _anonymous.GetAsync("/api/lookups/app-users");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task AuthEndpoint_StaysAnonymous_LoginWorksWithoutToken()
    {
        var res = await _anonymous.PostAsJsonAsync("/api/Auth/login",
            new LoginRequest { UserId = "alice", Password = FakeAuthRepository.AlicePassword });
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);

        var bad = await _anonymous.PostAsJsonAsync("/api/Auth/login",
            new LoginRequest { UserId = "alice", Password = "wrong" });
        Assert.Equal(HttpStatusCode.Unauthorized, bad.StatusCode); // 401 from the action, not from the middleware
        Assert.Equal("invalid credentials", (await bad.Content.ReadFromJsonAsync<Dictionary<string, string>>())!["message"]);
    }
}
