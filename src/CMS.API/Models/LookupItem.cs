namespace CMS.API.Models;

/// <summary>Generic option for FK dropdowns (pkid + display label).</summary>
public class LookupItem
{
    public int Pkid { get; set; }
    public string Label { get; set; } = "";
}
