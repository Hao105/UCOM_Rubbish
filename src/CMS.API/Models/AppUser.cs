namespace CMS.API.Models;

/// <summary>
/// Response model for AppUser (使用者). PK is UserId (string); pkid is an IDENTITY column.
/// PasswordHash is deliberately absent: it never leaves the server.
/// </summary>
public class AppUser
{
    public int Pkid { get; set; }
    public string UserId { get; set; } = "";
    public string UserName { get; set; } = "";
    public bool IsActive { get; set; }
    public DateTime? PasswordUpdatedTime { get; set; }
}
