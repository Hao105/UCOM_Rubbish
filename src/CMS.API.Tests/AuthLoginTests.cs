using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Json;
using System.Text;
using CMS.API.Models;
using CMS.API.Repositories;
using CMS.API.Services;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.IdentityModel.Tokens;

namespace CMS.API.Tests;

public class AuthLoginTests : IDisposable
{
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public AuthLoginTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s => s.Replace(ServiceDescriptor.Scoped<IAuthRepository>(_ => new FakeAuthRepository()))));
        _client = _factory.CreateClient();
    }

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    private Task<HttpResponseMessage> Login(string userId, string password) =>
        _client.PostAsJsonAsync("/api/Auth/login", new LoginRequest { UserId = userId, Password = password });

    [Fact]
    public async Task Login_ValidActiveUser_Returns200WithProfileAndToken()
    {
        var res = await Login("alice", FakeAuthRepository.AlicePassword);
        var body = await res.Content.ReadFromJsonAsync<LoginResponse>();

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal("alice", body!.UserId);
        Assert.Equal("Alice", body.UserName);
        Assert.False(string.IsNullOrWhiteSpace(body.AccessToken));
    }

    [Fact]
    public async Task Login_WrongPassword_Returns401()
    {
        var res = await Login("alice", "wrong-password");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task Login_UnknownUserId_Returns401()
    {
        var res = await Login("nobody", FakeAuthRepository.AlicePassword);
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task Login_InactiveUser_Returns401EvenWithCorrectPassword()
    {
        var res = await Login("bob", "Bob#Test123");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task Login_UserIdMustMatchExactly()
    {
        var res = await Login("ALICE", FakeAuthRepository.AlicePassword);
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task Login_FailureResponses_UseGenericMessage()
    {
        var wrongPwd = await (await Login("alice", "nope")).Content.ReadAsStringAsync();
        var unknown = await (await Login("nobody", "nope")).Content.ReadAsStringAsync();
        Assert.Equal(wrongPwd, unknown);
        Assert.Contains("invalid credentials", wrongPwd);
    }

    [Fact]
    public async Task Login_IssuedJwt_IsSignedWithConfigKey_CarriesRoleClaims_AndExpiresIn24Hours()
    {
        var body = await (await Login("alice", FakeAuthRepository.AlicePassword))
            .Content.ReadFromJsonAsync<LoginResponse>();

        var handler = new JwtSecurityTokenHandler();
        var principal = handler.ValidateToken(body!.AccessToken, new TokenValidationParameters
        {
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(FakeAuthRepository.TestSigningKey)),
            ValidateIssuer = false,
            ValidateAudience = false,
            ValidateLifetime = true,
        }, out _);

        var jwt = (JwtSecurityToken)handler.ReadToken(body.AccessToken);
        Assert.Equal(["Admin", "User"], jwt.Claims.Where(c => c.Type == AuthClaims.Role).Select(c => c.Value).Order());
        Assert.Equal("alice", principal.FindFirst(AuthClaims.UserId)!.Value);
        Assert.Equal("Alice", principal.FindFirst(AuthClaims.UserName)!.Value);

        var lifetime = jwt.ValidTo - jwt.ValidFrom;
        Assert.InRange(lifetime.TotalHours, 23.9, 24.1);
        Assert.InRange((jwt.ValidTo - DateTime.UtcNow).TotalHours, 23.9, 24.1);
    }

    [Fact]
    public async Task Login_ResponseNeverContainsPasswordHash()
    {
        var res = await Login("alice", FakeAuthRepository.AlicePassword);
        var raw = await res.Content.ReadAsStringAsync();

        Assert.DoesNotContain("passwordHash", raw, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(PasswordHasher.Hash(FakeAuthRepository.AlicePassword), raw);
    }
}
