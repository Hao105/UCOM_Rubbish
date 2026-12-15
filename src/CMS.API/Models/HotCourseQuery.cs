namespace CMS.API.Models;

/// <summary>Search DTO for HotCourse.</summary>
public class HotCourseQuery
{
    /// <summary>LIKE on Course.CourseId and Course.Title.</summary>
    public string? Keyword { get; set; }

    public int? CoursePkid { get; set; }

    /// <summary>null = no filter.</summary>
    public bool? Enable { get; set; }
}
