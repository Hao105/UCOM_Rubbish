namespace CMS.API.Models;

/// <summary>Search DTO for Partner.</summary>
public class PartnerQuery
{
    /// <summary>LIKE on Name, AppKey, NameOnPartnerMenu, NameOnCourseDetailPage.</summary>
    public string? Keyword { get; set; }
}
