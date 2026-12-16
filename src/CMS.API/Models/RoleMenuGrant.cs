namespace CMS.API.Models;

/// <summary>One RoleMenuItem row: which AppRole may see which MenuItem.</summary>
public class RoleMenuGrant
{
    public int Pkid { get; set; }
    public string RoleId { get; set; } = "";
    public int MenuItemId { get; set; }
}
