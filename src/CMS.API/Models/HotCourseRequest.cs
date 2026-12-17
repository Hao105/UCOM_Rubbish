using System.Text.Json.Serialization;
using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>Write DTO for HotCourse. pkid is IDENTITY: ignored on create, required on update.</summary>
public class HotCourseRequest
{
    public int Pkid { get; set; }

    // Value types: [Required] never fails, so use ranges. Course pkid starts at 1 (IDENTITY).
    [Range(0, int.MaxValue)]
    public int DisplayOrder { get; set; }

    [Range(1, int.MaxValue)]
    public int CoursePkid { get; set; }

    /// <summary>DB default is 1.</summary>
    public bool Enable { get; set; } = true;
}
