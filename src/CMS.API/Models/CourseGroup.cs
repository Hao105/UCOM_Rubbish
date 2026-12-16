namespace CMS.API.Models;

/// <summary>Response model for CourseGroup (課程群組). Parent of Course and PartnerCourseGroup.</summary>
public class CourseGroup
{
    public int Pkid { get; set; }
    public string Description { get; set; } = "";
}
