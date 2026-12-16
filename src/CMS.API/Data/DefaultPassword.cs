using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace CMS.API.Data;

/// <summary>The default password for new users cannot be read from SysConfig.</summary>
public class DefaultPasswordNotConfiguredException(string message) : Exception(message);

/// <summary>Derives AppUser.PasswordHash for new users from the SysConfig 'appConfig' JSON value.</summary>
public static class DefaultPassword
{
    public const string ConfigKey = "appConfig";
    private const string PropertyName = "defaultPassword";

    /// <param name="configValue">SysConfig.configValue, or null when the row does not exist.</param>
    /// <exception cref="DefaultPasswordNotConfiguredException">No usable default password in the config.</exception>
    public static string HashFromConfig(string? configValue) => Hash(Extract(configValue));

    /// <summary>SHA-256 of the UTF-8 bytes as 64 lowercase hex characters.</summary>
    public static string Hash(string password) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(password)));

    private static string Extract(string? configValue)
    {
        if (string.IsNullOrWhiteSpace(configValue))
            throw new DefaultPasswordNotConfiguredException($"系統設定 SysConfig「{ConfigKey}」不存在");

        try
        {
            using var doc = JsonDocument.Parse(configValue);
            if (doc.RootElement.ValueKind == JsonValueKind.Object
                && doc.RootElement.TryGetProperty(PropertyName, out var value)
                && value.ValueKind == JsonValueKind.String
                && value.GetString() is { Length: > 0 } password)
                return password;
        }
        catch (JsonException)
        {
            // The original exception is dropped on purpose: its text could expose part of the config value.
            throw new DefaultPasswordNotConfiguredException($"系統設定 SysConfig「{ConfigKey}」不是有效的 JSON");
        }

        throw new DefaultPasswordNotConfiguredException($"系統設定 SysConfig「{ConfigKey}」未設定 {PropertyName}");
    }
}
