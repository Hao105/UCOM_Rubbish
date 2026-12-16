namespace CMS.API.Models;

/// <summary>
/// Response model for Course (課程). FK columns are returned as pkid + display name (JOIN);
/// n-n JobCategories are returned as pkids on the detail endpoint only.
/// </summary>
public class Course
{
    public int Pkid { get; set; }
    public string Title { get; set; } = "";
    public string? OfficialTitle { get; set; }
    public string CourseId { get; set; } = "";
    public string ProdCourseId { get; set; } = "";
    public string FriendlyUrl { get; set; } = "";
    public int DisplayOrder { get; set; }

    public int PartnerPkid { get; set; }
    public string PartnerName { get; set; } = "";
    public int? CourseGroupPkid { get; set; }
    public string? CourseGroupDescription { get; set; }
    public int PublishStatusPkid { get; set; }
    public string PublishStatusDescription { get; set; } = "";

    public DateOnly ScheduleOn { get; set; }
    public DateOnly ScheduleOff { get; set; }
    public int Hour { get; set; }
    public decimal ListPrice { get; set; }
    public decimal LearningCredit { get; set; }
    public string? Material { get; set; }
    public string? Objective { get; set; }
    public string? Target { get; set; }
    public string? Prerequisites { get; set; }
    public string? Outline { get; set; }
    public string? TowardCertOrExam { get; set; }
    public string? Note { get; set; }
    public string? OtherInfo { get; set; }
    public bool CanRepeat { get; set; }

    /// <summary>n-n CourseJobCategories; filled by GetByIdAsync only.</summary>
    public List<int> JobCategoryPkids { get; set; } = [];
}
