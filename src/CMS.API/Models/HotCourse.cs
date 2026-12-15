namespace CMS.API.Models;

/// <summary>Response model for HotCourse (熱門課程).</summary>
public class HotCourse
{
    public int Pkid { get; set; }
    public int DisplayOrder { get; set; }
    public int CoursePkid { get; set; }
    public bool Enable { get; set; }

    /// <summary>Read-only labels from JOIN Course.</summary>
    public string CourseId { get; set; } = "";
    public string CourseTitle { get; set; } = "";
}

/// <summary>Slim lookup item for Course FK dropdowns (label = CourseId + Title).</summary>
public class CourseLookup
{
    public int Pkid { get; set; }
    public string Label { get; set; } = "";
}
