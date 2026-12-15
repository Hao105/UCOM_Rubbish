namespace CMS.API.Models;

/// <summary>Search DTO for AppUser.</summary>
public class AppUserQuery
{
    /// <summary>LIKE on UserId, UserName.</summary>
    public string? Keyword { get; set; }

    public bool? IsActive { get; set; }

    /// <summary>Users that hold this role.</summary>
    public string? RoleId { get; set; }

    /// <summary>Inclusive.</summary>
    public DateOnly? PasswordUpdatedFrom { get; set; }

    /// <summary>Inclusive.</summary>
    public DateOnly? PasswordUpdatedTo { get; set; }
}
