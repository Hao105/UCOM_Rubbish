using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using CMS.API.Services;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class ChangePasswordTests : IDisposable
{
    private const string Alice = FakeAuthRepository.AlicePassword; // "Alice#Test1"
    private readonly FakeAuthRepository _auth = new();
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _anonymous;

    public ChangePasswordTests()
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

    private async Task<HttpResponseMessage> ChangeAs(string password, string current, string next, string confirm)
    {
        var token = await TestAuth.LoginAsync(_anonymous, "alice", password);
        using var client = _factory.CreateClient();
        client.UseBearer(token);
        return await client.PostAsJsonAsync("/api/Auth/change-password",
            new ChangePasswordRequest { CurrentPassword = current, NewPassword = next, ConfirmNewPassword = confirm });
    }

    private Task<HttpResponseMessage> Change(string current, string next, string confirm) =>
        ChangeAs(Alice, current, next, confirm);

    private void AssertUnchanged()
    {
        Assert.Equal(PasswordHasher.Hash(Alice), _auth.PasswordHashOf("alice"));
        Assert.Null(_auth.PasswordUpdatedOf("alice"));
    }

    [Fact]
    public async Task WrongCurrentPassword_IsRejectedAndNothingChanges()
    {
        var res = await Change("not-my-password", "Newpass#1", "Newpass#1");

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        AssertUnchanged();
    }

    [Theory]
    [InlineData("Ab#1")]            // too short (4)
    [InlineData("abcdefgh")]        // 1 class
    [InlineData("ABCDEFG1")]        // 2 classes
    [InlineData("abcdefg!")]        // 2 classes
    public async Task WeakNewPassword_IsRejectedWithBilingualMessage(string weak)
    {
        var res = await Change(Alice, weak, weak);

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        var body = await res.Content.ReadFromJsonAsync<Dictionary<string, string>>();
        Assert.Contains("密碼長度至少需 8 碼", body!["message"]);
        Assert.Contains("uppercase / lowercase / digit / symbol", body["message"]);
        AssertUnchanged();
    }

    [Fact]
    public async Task ConfirmationMismatch_IsRejectedAndNothingChanges()
    {
        var res = await Change(Alice, "Newpass#1", "Newpass#2");

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        AssertUnchanged();
    }

    [Fact]
    public async Task ValidChange_SetsPasswordHashAndUpdatesTimestamp()
    {
        var before = DateTime.Now.AddSeconds(-5);

        var res = await Change(Alice, "Newpass#1", "Newpass#1");

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        Assert.Equal(PasswordHasher.Hash("Newpass#1"), _auth.PasswordHashOf("alice"));
        Assert.NotNull(_auth.PasswordUpdatedOf("alice"));
        Assert.True(_auth.PasswordUpdatedOf("alice") >= before);
    }

    [Fact]
    public async Task AfterChange_NewPasswordLogsIn_OldPasswordDoesNot()
    {
        await Change(Alice, "Newpass#1", "Newpass#1");

        var oldRes = await _anonymous.PostAsJsonAsync("/api/Auth/login", new LoginRequest { UserId = "alice", Password = Alice });
        var newRes = await _anonymous.PostAsJsonAsync("/api/Auth/login", new LoginRequest { UserId = "alice", Password = "Newpass#1" });

        Assert.Equal(HttpStatusCode.Unauthorized, oldRes.StatusCode);
        Assert.Equal(HttpStatusCode.OK, newRes.StatusCode);
    }

    [Fact]
    public async Task SucceedsAtBoundary_EightCharsWithThreeClasses()
    {
        var res = await Change(Alice, "Abcdefg1", "Abcdefg1");
        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
    }

    [Fact]
    public async Task ChangePassword_WithoutToken_Returns401()
    {
        var res = await _anonymous.PostAsJsonAsync("/api/Auth/change-password",
            new ChangePasswordRequest { CurrentPassword = Alice, NewPassword = "Newpass#1", ConfirmNewPassword = "Newpass#1" });
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
        AssertUnchanged();
    }
}
