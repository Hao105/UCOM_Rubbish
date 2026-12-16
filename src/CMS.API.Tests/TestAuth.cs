using System.Net.Http.Headers;
using System.Net.Http.Json;
using CMS.API.Models;

namespace CMS.API.Tests;

public static class TestAuth
{
    /// <summary>Logs in through POST /api/Auth/login and returns the issued access token.</summary>
    public static async Task<string> LoginAsync(HttpClient anonymousClient, string userId, string password)
    {
        var res = await anonymousClient.PostAsJsonAsync("/api/Auth/login", new LoginRequest { UserId = userId, Password = password });
        res.EnsureSuccessStatusCode();
        return (await res.Content.ReadFromJsonAsync<LoginResponse>())!.AccessToken;
    }

    public static void UseBearer(this HttpClient client, string token) =>
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
}
