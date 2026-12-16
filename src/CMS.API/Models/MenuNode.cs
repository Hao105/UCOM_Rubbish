namespace CMS.API.Models;

/// <summary>Sidebar node returned by GET /api/menu/me. Groups carry Children; leaves carry a Route.</summary>
public class MenuNode
{
    public int Pkid { get; set; }
    public string LabelEn { get; set; } = "";
    public string LabelZh { get; set; } = "";
    public string? Route { get; set; }
    public string? Icon { get; set; }
    public List<MenuNode> Children { get; set; } = [];
}
