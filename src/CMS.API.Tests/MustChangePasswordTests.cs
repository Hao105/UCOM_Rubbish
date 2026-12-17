using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using CMS.API.Services;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

/// <summary>Forced password change (spec/custom/MustChangePassword). Shares one FakeAuthRepository so login and actions see the same state.</summary>
public class MustChangePasswordTests : IDisposable
{
    private const string Carol = "carol";
    private const string CarolNew = "Carol#New1";
    private readonly FakeAuthRepository _auth = new();
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _anonymous;

    public MustChangePasswordTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s => s.Replace(ServiceDescriptor.Singleton<IAuthRepository>(_auth))));
        _anonymous = _factory.CreateClient();
    }

    public void Dispose()
    {
        _anonymous.Dispose();
        _factory.Dispose();
    }

    /// <summary>Puts carol on the default password, as seeding or an Admin reset would.</summary>
    private Task SetCarolToDefaultPassword() =>
        _auth.UpdatePasswordAsync(Carol, PasswordHasher.Hash(FakeAuthRepository.TestDefaultPassword), DateTime.Now);

    private async Task<LoginResponse> LoginOk(string userId, string password)
    {
        var res = await _anonymous.PostAsJsonAsync("/api/Auth/login", new LoginRequest { UserId = userId, Password = password });
        res.EnsureSuccessStatusCode();
        return (await res.Content.ReadFromJsonAsync<LoginResponse>())!;
    }

    private HttpClient AsToken(string token)
    {
        var client = _factory.CreateClient();
        client.UseBearer(token);
        return client;
    }

    private static JwtSecurityToken Read(string token) => new JwtSecurityTokenHandler().ReadJwtToken(token);

    [Fact]
    public async Task DefaultPasswordLogin_ReturnsPendingFlagAndRestrictedTokenWithoutRoles()
    {
        await SetCarolToDefaultPassword();

        var body = await LoginOk(Carol, FakeAuthRepository.TestDefaultPassword);

        Assert.True(body.MustChangePassword);
        var jwt = Read(body.AccessToken);
        Assert.Equal("true", jwt.Claims.Single(c => c.Type == AuthClaims.PasswordChangeRequired).Value);
        Assert.DoesNotContain(jwt.Claims, c => c.Type == AuthClaims.Role);
        Assert.True(jwt.ValidTo <= DateTime.UtcNow.Add(AuthService.PendingPasswordChangeLifetime).AddMinutes(1));
    }

    [Fact]
    public async Task OtherPasswordLogin_IsNotPending()
    {
        var body = await LoginOk("alice", FakeAuthRepository.AlicePassword);

        Assert.False(body.MustChangePassword);
        Assert.DoesNotContain(Read(body.AccessToken).Claims, c => c.Type == AuthClaims.PasswordChangeRequired);
    }

    [Fact]
    public async Task PendingToken_IsRefusedByOtherEndpoints()
    {
        await SetCarolToDefaultPassword();
        var pending = await LoginOk(Carol, FakeAuthRepository.TestDefaultPassword);
        using var client = AsToken(pending.AccessToken);

        var menu = await client.GetAsync("/api/menu/me");

        Assert.Equal(HttpStatusCode.Forbidden, menu.StatusCode);
    }

    [Fact]
    public async Task PendingToken_ChangesPassword_AndReceivesNormalToken()
    {
        await SetCarolToDefaultPassword();
        var pending = await LoginOk(Carol, FakeAuthRepository.TestDefaultPassword);
        using var client = AsToken(pending.AccessToken);

        var res = await client.PostAsJsonAsync("/api/Auth/change-password",
            new ChangePasswordRequest { CurrentPassword = FakeAuthRepository.TestDefaultPassword, NewPassword = CarolNew, ConfirmNewPassword = CarolNew });

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var session = (await res.Content.ReadFromJsonAsync<LoginResponse>())!;
        Assert.False(session.MustChangePassword);
        Assert.DoesNotContain(Read(session.AccessToken).Claims, c => c.Type == AuthClaims.PasswordChangeRequired);

        // The new token works everywhere, without signing in again.
        using var normal = AsToken(session.AccessToken);
        Assert.Equal(HttpStatusCode.OK, (await normal.GetAsync("/api/menu/me")).StatusCode);
    }

    [Fact]
    public async Task NewPasswordEqualToDefault_Returns400()
    {
        await SetCarolToDefaultPassword();
        var pending = await LoginOk(Carol, FakeAuthRepository.TestDefaultPassword);
        using var client = AsToken(pending.AccessToken);

        var res = await client.PostAsJsonAsync("/api/Auth/change-password",
            new ChangePasswordRequest
            {
                CurrentPassword = FakeAuthRepository.TestDefaultPassword,
                NewPassword = FakeAuthRepository.TestDefaultPassword,
                ConfirmNewPassword = FakeAuthRepository.TestDefaultPassword,
            });

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Equal(PasswordHasher.Hash(FakeAuthRepository.TestDefaultPassword), _auth.PasswordHashOf(Carol));
    }

    [Fact]
    public async Task NewPasswordEqualToCurrent_Returns400()
    {
        using var client = AsToken((await LoginOk("alice", FakeAuthRepository.AlicePassword)).AccessToken);

        var res = await client.PostAsJsonAsync("/api/Auth/change-password",
            new ChangePasswordRequest
            {
                CurrentPassword = FakeAuthRepository.AlicePassword,
                NewPassword = FakeAuthRepository.AlicePassword,
                ConfirmNewPassword = FakeAuthRepository.AlicePassword,
            });

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Equal(PasswordHasher.Hash(FakeAuthRepository.AlicePassword), _auth.PasswordHashOf("alice"));
    }

    [Fact]
    public async Task AdminReset_ForcesChangeOnNextLogin()
    {
        using var admin = AsToken((await LoginOk("alice", FakeAuthRepository.AlicePassword)).AccessToken);
        // carol starts with a normal password (FakeAuthRepository); the reset must put her on the default one

        var reset = await admin.PostAsJsonAsync("/api/Auth/reset-password", new ResetPasswordRequest { UserId = Carol });
        Assert.Equal(HttpStatusCode.NoContent, reset.StatusCode);

        var body = await LoginOk(Carol, FakeAuthRepository.TestDefaultPassword);
        Assert.True(body.MustChangePassword);
    }
}
