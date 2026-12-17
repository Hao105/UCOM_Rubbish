using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>PUT body: the full set of menu leaves a role should see (replaces the old set).</summary>
public class MenuAuthorizationRequest
{
    /// <summary>No default: a body without the list must be a 400, not "revoke everything". An explicit [] is valid.</summary>
    [Required]
    public List<int>? MenuItemIds { get; set; }
}

/// <summary>GET response: the leaves currently granted to one role.</summary>
public record MenuAuthorizationResponse(string RoleId, List<int> MenuItemIds);
