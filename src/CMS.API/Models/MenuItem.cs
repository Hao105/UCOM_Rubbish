namespace CMS.API.Models;

/// <summary>One node in the menu tree (MenuItem table). Groups have no Route; leaves have a Route.</summary>
public class MenuItem
{
    public int Pkid { get; set; }
    public int? ParentId { get; set; }
    public string LabelEn { get; set; } = "";
    public string LabelZh { get; set; } = "";
    public string? Route { get; set; }
    public string? Icon { get; set; }
    public int SortOrder { get; set; }
    public bool IsActive { get; set; }
}
