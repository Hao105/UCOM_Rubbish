namespace CMS.API.Models;

/// <summary>Response model for AppRole (角色).</summary>
public class AppRole
{
    public int Pkid { get; set; }
    public string RoleId { get; set; } = "";
    public string RoleName { get; set; } = "";
    public int PermissionLevel { get; set; }
    public string? Description { get; set; }

    /// <summary>Subquery count of AppUserRole rows (使用者數).</summary>
    public int UserCount { get; set; }

    /// <summary>n-n AppUserRole; populated on GET by pkid.</summary>
    public List<UserLookup> Users { get; set; } = [];
}

public class UserLookup
{
    public string UserId { get; set; } = "";
    public string UserName { get; set; } = "";
}
