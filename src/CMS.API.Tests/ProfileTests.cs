using System.Net;
using System.Text;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class ProfileTests : IDisposable
{
    private readonly FakeAuthRepository _auth = new();
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _anonymous;

    public ProfileTests()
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

    private async Task<HttpClient> SignedInAs(string userId, string password)
    {
        var client = _factory.CreateClient();
        client.UseBearer(await TestAuth.LoginAsync(_anonymous, userId, password));
        return client;
    }

    [Fact]
    public async Task UpdateProfile_UpdatesUserNameForTheJwtUser()
    {
        using var client = await SignedInAs("alice", FakeAuthRepository.AlicePassword);

        var res = await client.PutAsJsonAsync("/api/Auth/profile", new ProfileUpdateRequest { UserName = "Alice Smith" });
        var body = await res.Content.ReadFromJsonAsync<ProfileResponse>();

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal("alice", body!.UserId);
        Assert.Equal("Alice Smith", body.UserName);
        Assert.Equal("Alice Smith", _auth.UserNameOf("alice"));
    }

    [Fact]
    public async Task UpdateProfile_IgnoresUserIdInBody()
    {
        using var client = await SignedInAs("alice", FakeAuthRepository.AlicePassword);

        var body = """{ "userId": "carol", "UserId": "carol", "userName": "Hacked" }""";
        var res = await client.PutAsync("/api/Auth/profile", new StringContent(body, Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal("Hacked", _auth.UserNameOf("alice"));
        Assert.Equal("Carol", _auth.UserNameOf("carol"));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task UpdateProfile_RejectsEmptyOrWhitespaceUserName(string userName)
    {
        using var client = await SignedInAs("alice", FakeAuthRepository.AlicePassword);

        var res = await client.PutAsJsonAsync("/api/Auth/profile", new ProfileUpdateRequest { UserName = userName });

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Equal("Alice", _auth.UserNameOf("alice"));
    }

    [Fact]
    public async Task UpdateProfile_TrimsUserName()
    {
        using var client = await SignedInAs("alice", FakeAuthRepository.AlicePassword);

        var res = await client.PutAsJsonAsync("/api/Auth/profile", new ProfileUpdateRequest { UserName = "  Alice T.  " });
        var body = await res.Content.ReadFromJsonAsync<ProfileResponse>();

        Assert.Equal("Alice T.", body!.UserName);
        Assert.Equal("Alice T.", _auth.UserNameOf("alice"));
    }

    [Fact]
    public async Task UpdateProfile_WithoutToken_Returns401()
    {
        var res = await _anonymous.PutAsJsonAsync("/api/Auth/profile", new ProfileUpdateRequest { UserName = "X" });
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
        Assert.Equal("Alice", _auth.UserNameOf("alice"));
    }
}
