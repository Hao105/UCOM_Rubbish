using System.Text.Json.Serialization;
using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>Write DTO for CourseGroup. Pkid is IDENTITY: ignored on create, identifies the row on update.</summary>
public class CourseGroupRequest
{
    public int Pkid { get; set; }

    [Required, StringLength(100)]
    public string Description { get; set; } = "";
}
