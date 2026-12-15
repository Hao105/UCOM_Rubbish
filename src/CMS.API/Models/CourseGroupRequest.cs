using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>Write DTO for CourseGroup. pkid is IDENTITY: ignored on create, required on update.</summary>
public class CourseGroupRequest
{
    public short Pkid { get; set; }

    [Required, StringLength(100)]
    public string Description { get; set; } = "";
}
