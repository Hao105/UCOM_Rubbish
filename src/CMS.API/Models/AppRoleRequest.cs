using System.Text.Json.Serialization;
using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>Write DTO for AppRole. n-n AppUserRole carried as the user keys (AppUserRole.UserId).</summary>
public class AppRoleRequest
{
    public int Pkid { get; set; }

    [Required, StringLength(200)]
    public string RoleId { get; set; } = "";

    [Required, StringLength(200)]
    public string RoleName { get; set; } = "";

    public int PermissionLevel { get; set; } = 100;

    [StringLength(400)]
    public string? Description { get; set; }

    public List<string> UserIds { get; set; } = [];
}
