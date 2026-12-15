using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>Write DTO for Partner. pkid is IDENTITY: ignored on create, required on update.</summary>
public class PartnerRequest
{
    public short Pkid { get; set; }

    [Required, StringLength(50)]
    public string Name { get; set; } = "";

    [Required, StringLength(10)]
    public string AppKey { get; set; } = "";

    [Required, StringLength(200)]
    public string NameOnPartnerMenu { get; set; } = "";

    [Required, StringLength(50)]
    public string NameOnCourseDetailPage { get; set; } = "";

    [Required]
    public int DisplayOrder { get; set; }

    [StringLength(50)]
    public string? ImageFilename { get; set; }
}
