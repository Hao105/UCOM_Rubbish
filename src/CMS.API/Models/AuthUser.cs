namespace CMS.API.Models;

/// <summary>Internal row from AppUser used for authentication. Never serialized to clients.</summary>
public class AuthUser
{
    public string UserId { get; set; } = "";
    public string UserName { get; set; } = "";
    public bool IsActive { get; set; }
    public string PasswordHash { get; set; } = "";
}
