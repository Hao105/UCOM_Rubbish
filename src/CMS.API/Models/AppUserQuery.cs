namespace CMS.API.Models;

/// <summary>Search DTO for AppUser. Null = no filter; unchecked IsActive is sent as null, never false.</summary>
public class AppUserQuery
{
    /// <summary>LIKE on UserId and UserName.</summary>
    public string? Keyword { get; set; }
    public bool? IsActive { get; set; }
}
