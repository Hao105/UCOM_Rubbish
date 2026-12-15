namespace CMS.API.Models;

/// <summary>Response model for Course (課程).</summary>
public class Course
{
    public int Pkid { get; set; }
    public string Title { get; set; } = "";
    public string? OfficialTitle { get; set; }
    public string CourseId { get; set; } = "";
    public string ProdCourseId { get; set; } = "";
    public string FriendlyUrl { get; set; } = "";
    public int DisplayOrder { get; set; }
    public short PartnerPkid { get; set; }
    public short? CourseGroupPkid { get; set; }
    public byte PublishStatusPkid { get; set; }
    public DateOnly ScheduleOn { get; set; }
    public DateOnly ScheduleOff { get; set; }
    public short Hour { get; set; }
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

    /// <summary>Read-only labels from JOIN (list + detail).</summary>
    public string PartnerName { get; set; } = "";
    public string? CourseGroupDescription { get; set; }
    public string PublishStatusDescription { get; set; } = "";

    /// <summary>n-n, populated on GET by pkid.</summary>
    public List<int> CertificationPkids { get; set; } = [];
    public List<CertificationLookup> Certifications { get; set; } = [];
    public List<short> JobCategoryPkids { get; set; } = [];
    public List<JobCategoryLookup> JobCategories { get; set; } = [];
}

/// <summary>Lookup item for Certification (label = Title + partner name).</summary>
public class CertificationLookup
{
    public int Pkid { get; set; }
    public string Label { get; set; } = "";
}

/// <summary>Lookup item for JobCategory (職類).</summary>
public class JobCategoryLookup
{
    public short Pkid { get; set; }
    public string Description { get; set; } = "";
}
