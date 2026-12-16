namespace CMS.API.Models;

/// <summary>Response model for Partner (原廠). Parent of Course and Certification.</summary>
public class Partner
{
    public int Pkid { get; set; }
    public string Name { get; set; } = "";
    public string AppKey { get; set; } = "";
    public string NameOnPartnerMenu { get; set; } = "";
    public string NameOnCourseDetailPage { get; set; } = "";
    public int DisplayOrder { get; set; }
    public string? ImageFilename { get; set; }
}
