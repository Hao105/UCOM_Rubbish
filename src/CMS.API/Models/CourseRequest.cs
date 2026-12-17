using System.Text.Json.Serialization;
using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>
/// Write DTO for Course. Pkid is IDENTITY: ignored on create, used to locate the row on update.
/// JobCategoryPkids is the full desired n-n set (replaced on update).
/// </summary>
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

    [JsonRequired]
    public int DisplayOrder { get; set; }

    [Range(1, 32767)]
    public int PartnerPkid { get; set; }

    [Range(1, 32767)]
    public int? CourseGroupPkid { get; set; }

    [Range(0, 255)]
    public int PublishStatusPkid { get; set; }

    [Required]
    public DateOnly? ScheduleOn { get; set; }

    [Required]
    public DateOnly? ScheduleOff { get; set; }

    [Range(0, 32767)]
    public int Hour { get; set; }

    [Range(0, 999999999)]
    public decimal ListPrice { get; set; }

    [Range(0, 9999999999999.9)]
    public decimal LearningCredit { get; set; }

    [StringLength(500)]
    public string? Material { get; set; }

    [StringLength(4000)]
    public string? Objective { get; set; }

    [StringLength(500)]
    public string? Target { get; set; }

    [StringLength(4000)]
    public string? Prerequisites { get; set; }

    public string? Outline { get; set; }

    public string? TowardCertOrExam { get; set; }

    [StringLength(4000)]
    public string? Note { get; set; }

    [StringLength(4000)]
    public string? OtherInfo { get; set; }

    [JsonRequired]
    public bool CanRepeat { get; set; }

    public List<int> JobCategoryPkids { get; set; } = [];
}
