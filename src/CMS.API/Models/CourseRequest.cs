using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>Write DTO for Course. n-n lists carry the Certification and JobCategory keys.</summary>
public class CourseRequest
{
    public int Pkid { get; set; }

    [Required, StringLength(200)]
    public string Title { get; set; } = "";

    [StringLength(300)]
    public string? OfficialTitle { get; set; }

    [Required, StringLength(50)]
    public string CourseId { get; set; } = "";

    [Required, StringLength(50)]
    public string ProdCourseId { get; set; } = "";

    [Required, StringLength(100)]
    public string FriendlyUrl { get; set; } = "";

    // Value types: [Required] never fails, so use ranges. FK keys start at 1 (IDENTITY).
    [Range(0, int.MaxValue)]
    public int DisplayOrder { get; set; }

    [Range(1, short.MaxValue)]
    public short PartnerPkid { get; set; }

    public short? CourseGroupPkid { get; set; }

    [Range(1, byte.MaxValue)]
    public byte PublishStatusPkid { get; set; }

    public DateOnly ScheduleOn { get; set; }

    public DateOnly ScheduleOff { get; set; }

    [Range(0, short.MaxValue)]
    public short Hour { get; set; }

    [Range(0, double.MaxValue)]
    public decimal ListPrice { get; set; }

    [Range(0, double.MaxValue)]
    public decimal LearningCredit { get; set; }

    [StringLength(500)]
    public string? Material { get; set; }

    [StringLength(4000)]
    public string? Objective { get; set; }

    [StringLength(500)]
    public string? Target { get; set; }

    [StringLength(4000)]
    public string? Prerequisites { get; set; }

    /// <summary>nvarchar(max).</summary>
    public string? Outline { get; set; }

    /// <summary>nvarchar(max).</summary>
    public string? TowardCertOrExam { get; set; }

    [StringLength(4000)]
    public string? Note { get; set; }

    [StringLength(4000)]
    public string? OtherInfo { get; set; }

    public bool CanRepeat { get; set; }

    public List<int> CertificationPkids { get; set; } = [];
    public List<short> JobCategoryPkids { get; set; } = [];
}
