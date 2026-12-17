using System.Reflection;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using CMS.API.Models;

namespace CMS.API.Services;

/// <summary>
/// Pure rules for Row Audit (no DB, no DI). RowAuditWriter uses these; unit tests cover them directly.
/// </summary>
public static class RowAuditRules
{
    public const int MaxActionDescLength = 1000;
    public const int MaxPrimaryKeyLength = 100;
    private const int KeyHashLength = 16;
    public const int MaxUserNameLength = 100;
    public const string SystemUser = "system";

    /// <summary>The pkid of the entity as a string (reflection on the "Pkid" property), or the key text of a composite-key entity.</summary>
    public static string PrimaryKeyValue(object entity)
    {
        if (entity is IRowAuditKey composite) return FitKey(composite.AuditKey());
        var pkid = entity.GetType().GetProperty("Pkid", BindingFlags.Public | BindingFlags.Instance)
            ?? throw new InvalidOperationException($"{entity.GetType().Name} has no Pkid property.");
        return Convert.ToString(pkid.GetValue(entity), System.Globalization.CultureInfo.InvariantCulture) ?? "";
    }

    /// <summary>
    /// A key that fits the column is kept as is. A longer one keeps its start and ends with "#" plus a hash of the
    /// full key, so two long keys that differ only in the part that is cut off stay distinct.
    /// </summary>
    private static string FitKey(string key)
    {
        if (key.Length <= MaxPrimaryKeyLength) return key;
        var hash = Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(key)))[..KeyHashLength];
        return $"{key[..(MaxPrimaryKeyLength - KeyHashLength - 1)]}#{hash}";
    }

    /// <summary>Value of the first string-typed property, in declaration order (Insert / Delete ActionDesc).</summary>
    public static string FirstStringValue(object entity)
    {
        var first = ReadableProperties(entity.GetType()).FirstOrDefault(p => p.PropertyType == typeof(string))
            ?? throw new InvalidOperationException($"{entity.GetType().Name} has no string property.");
        return first.GetValue(entity) as string ?? "";
    }

    /// <summary>Comma-separated names of scalar properties whose value differs between before and after. Empty if none.</summary>
    public static string ChangedColumns(object before, object after)
    {
        var changed = ReadableProperties(before.GetType())
            .Where(IsScalar)
            .Where(p =>
            {
                var afterProp = after.GetType().GetProperty(p.Name, BindingFlags.Public | BindingFlags.Instance);
                if (afterProp is null) return false;
                return !Equals(p.GetValue(before), afterProp.GetValue(after));
            })
            .Select(p => p.Name);
        return string.Join(", ", changed);
    }

    /// <summary>Truncate to the column limit so a long value never fails the insert.</summary>
    public static string Truncate(string value, int max) =>
        value.Length <= max ? value : value[..max];

    /// <summary>JWT UserName claim of the current request, or "system" when there is no authenticated user.</summary>
    public static string ResolveUserName(ClaimsPrincipal? user)
    {
        if (user?.Identity?.IsAuthenticated != true) return SystemUser;
        var name = user.FindFirst(AuthClaims.UserName)?.Value;
        return string.IsNullOrWhiteSpace(name) ? SystemUser : Truncate(name, MaxUserNameLength);
    }

    private static IEnumerable<PropertyInfo> ReadableProperties(Type type) =>
        type.GetProperties(BindingFlags.Public | BindingFlags.Instance)
            .Where(p => p.CanRead && p.GetIndexParameters().Length == 0);

    /// <summary>String or value type (incl. nullable value types). Collections such as n-n lists are skipped.</summary>
    private static bool IsScalar(PropertyInfo p)
    {
        var t = Nullable.GetUnderlyingType(p.PropertyType) ?? p.PropertyType;
        return t == typeof(string) || t.IsPrimitive || t.IsEnum || t == typeof(decimal)
            || t == typeof(DateTime) || t == typeof(DateOnly) || t == typeof(TimeOnly) || t == typeof(Guid);
    }
}
