namespace CMS.API.Models;

/// <summary>Response model for AppUser (使用者). PasswordHash is deliberately absent: it never leaves the backend.</summary>
public class AppUser
{
    public int Pkid { get; set; }
    public string UserId { get; set; } = "";
    public string UserName { get; set; } = "";
    public bool IsActive { get; set; }

    /// <summary>UTC. Null while the user still has the default password.</summary>
    public DateTime? PasswordUpdatedTime { get; set; }

    /// <summary>Subquery count of AppUserRole rows (角色數).</summary>
    public int RoleCount { get; set; }

    /// <summary>n-n AppUserRole; populated on GET by pkid.</summary>
    public List<RoleLookup> Roles { get; set; } = [];
}

public class RoleLookup
{
    public int Pkid { get; set; }
    public string RoleId { get; set; } = "";
    public string RoleName { get; set; } = "";
}
