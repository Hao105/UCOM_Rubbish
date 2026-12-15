namespace CMS.API.Models;

/// <summary>Response model for Partner (合作廠商).</summary>
public class Partner
{
    public short Pkid { get; set; }
    public string Name { get; set; } = "";
    public string AppKey { get; set; } = "";
    public string NameOnPartnerMenu { get; set; } = "";
    public string NameOnCourseDetailPage { get; set; } = "";
    public int DisplayOrder { get; set; }
    public string? ImageFilename { get; set; }
}

/// <summary>Slim lookup item for FK dropdowns.</summary>
public class PartnerLookup
{
    public short Pkid { get; set; }
    public string Name { get; set; } = "";
}
