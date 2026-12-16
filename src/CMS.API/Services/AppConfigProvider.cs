using System.Text.Json;
using CMS.API.Repositories;

namespace CMS.API.Services;

/// <summary>Subset of SysConfig 'appConfig' JSON. Read at runtime for every use; never hard-coded.</summary>
public record AppConfig(string SymmetricSecurityKey, string? DefaultPassword)
{
    /// <summary>SHA256 hash of defaultPassword, the value stored in AppUser.PasswordHash for new users and resets.</summary>
    public string DefaultPasswordHash() =>
        PasswordHasher.Hash(string.IsNullOrEmpty(DefaultPassword)
            ? throw new InvalidOperationException("SysConfig 'appConfig' has no defaultPassword.")
            : DefaultPassword);
}

public interface IAppConfigProvider
{
    Task<AppConfig> GetAsync();
}

public class AppConfigProvider(IAuthRepository repo) : IAppConfigProvider
{
    public async Task<AppConfig> GetAsync()
    {
        var json = await repo.GetAppConfigJsonAsync()
            ?? throw new InvalidOperationException("SysConfig 'appConfig' is not configured.");
        return JsonSerializer.Deserialize<AppConfig>(json, JsonSerializerOptions.Web)
            ?? throw new InvalidOperationException("SysConfig 'appConfig' is empty.");
    }
}
