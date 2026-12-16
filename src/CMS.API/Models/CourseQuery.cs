namespace CMS.API.Models;

/// <summary>
/// Search DTO for Course. Null = no filter. CanRepeat: checkbox unchecked is sent as null, never false.
/// </summary>
public class CourseQuery
{
    /// <summary>LIKE on Title, OfficialTitle, CourseId, ProdCourseId, FriendlyUrl.</summary>
    public string? Keyword { get; set; }
    public int? PartnerPkid { get; set; }
    public int? CourseGroupPkid { get; set; }
    public int? PublishStatusPkid { get; set; }
    public int? JobCategoryPkid { get; set; }
    public DateOnly? ScheduleOnFrom { get; set; }
    public DateOnly? ScheduleOnTo { get; set; }
    public DateOnly? ScheduleOffFrom { get; set; }
    public DateOnly? ScheduleOffTo { get; set; }
    public bool? CanRepeat { get; set; }
}
