using System.Security.Cryptography;
using System.Text;

namespace CMS.API.Services;

/// <summary>AppUser.PasswordHash = uppercase hex SHA256 of the UTF-8 password.</summary>
public static class PasswordHasher
{
    public static string Hash(string plainPassword) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(plainPassword)));

    public static bool Matches(string plainPassword, string storedHash) =>
        string.Equals(Hash(plainPassword), storedHash, StringComparison.OrdinalIgnoreCase);
}
