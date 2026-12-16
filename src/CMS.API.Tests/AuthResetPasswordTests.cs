using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using CMS.API.Services;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class AuthResetPasswordTests : IDisposable
{
    private readonly FakeAuthRepository _auth = new(); // shared so login and reset see the same users
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _admin;
    private readonly HttpClient _nonAdmin;

    public AuthResetPasswordTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s => s.Replace(ServiceDescriptor.Scoped<IAuthRepository>(_ => _auth))));
        _admin = _factory.CreateClient();
        // alice has the Admin role.
        _admin.UseBearer(TestAuth.LoginAsync(_factory.CreateClient(), "alice", FakeAuthRepository.AlicePassword).GetAwaiter().GetResult());
        _nonAdmin = _factory.CreateClient();
        // carol is active but has no roles.
        _nonAdmin.UseBearer(TestAuth.LoginAsync(_factory.CreateClient(), "carol", "Carol#Test1").GetAwaiter().GetResult());
    }

    public void Dispose()
    {
        _admin.Dispose();
        _nonAdmin.Dispose();
        _factory.Dispose();
    }

    [Fact]
    public async Task NonAdmin_Gets403_AndPasswordIsUnchanged()
    {
        var before = _auth.PasswordHashOf("carol");
        var res = await _nonAdmin.PostAsJsonAsync("/api/Auth/reset-password", new ResetPasswordRequest { UserId = "carol" });

        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
        Assert.Equal(before, _auth.PasswordHashOf("carol"));
    }

    [Fact]
    public async Task Anonymous_Gets401()
    {
        using var anon = _factory.CreateClient();
        var res = await anon.PostAsJsonAsync("/api/Auth/reset-password", new ResetPasswordRequest { UserId = "carol" });
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task Admin_Reset_SetsSha256OfDefaultPassword_AndTimestamp()
    {
        var res = await _admin.PostAsJsonAsync("/api/Auth/reset-password", new ResetPasswordRequest { UserId = "carol" });

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        Assert.Equal(PasswordHasher.Hash(FakeAuthRepository.TestDefaultPassword), _auth.PasswordHashOf("carol"));
        Assert.NotNull(_auth.PasswordUpdatedOf("carol"));
    }

    [Fact]
    public async Task AfterReset_DefaultPasswordWorks_AndOldPasswordDoesNot()
    {
        await _admin.PostAsJsonAsync("/api/Auth/reset-password", new ResetPasswordRequest { UserId = "carol" });

        using var c1 = _factory.CreateClient();
        var oldLogin = await c1.PostAsJsonAsync("/api/Auth/login", new LoginRequest { UserId = "carol", Password = "Carol#Test1" });
        using var c2 = _factory.CreateClient();
        var newLogin = await c2.PostAsJsonAsync("/api/Auth/login", new LoginRequest { UserId = "carol", Password = FakeAuthRepository.TestDefaultPassword });

        Assert.Equal(HttpStatusCode.Unauthorized, oldLogin.StatusCode);
        Assert.Equal(HttpStatusCode.OK, newLogin.StatusCode);
    }

    [Fact]
    public async Task Reset_ResponseNeverContainsPasswordOrHash()
    {
        var res = await _admin.PostAsJsonAsync("/api/Auth/reset-password", new ResetPasswordRequest { UserId = "carol" });
        var body = await res.Content.ReadAsStringAsync();

        Assert.Empty(body);
        Assert.DoesNotContain(FakeAuthRepository.TestDefaultPassword, body);
        Assert.DoesNotContain(PasswordHasher.Hash(FakeAuthRepository.TestDefaultPassword), body);
    }

    [Fact]
    public async Task Unknown_User_Returns404()
    {
        var res = await _admin.PostAsJsonAsync("/api/Auth/reset-password", new ResetPasswordRequest { UserId = "nobody" });
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    [Fact]
    public async Task Missing_UserId_Returns400()
    {
        var res = await _admin.PostAsJsonAsync("/api/Auth/reset-password", new ResetPasswordRequest { UserId = "" });
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }
}
