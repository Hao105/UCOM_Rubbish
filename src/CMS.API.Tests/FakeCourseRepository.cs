using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>In-memory ICourseRepository for API tests (IDENTITY pkid and n-n JobCategoryPkids handled here).</summary>
public class FakeCourseRepository : ICourseRepository
{
    private int _next = 3;

    public List<Course> Items { get; } =
    [
        new()
        {
            Pkid = 1, Title = "Azure 入門", CourseId = "AZ-900", ProdCourseId = "AZ900", FriendlyUrl = "azure-intro",
            DisplayOrder = 10, PartnerPkid = 1, PartnerName = "Microsoft", CourseGroupPkid = 1, CourseGroupDescription = "雲端運算",
            PublishStatusPkid = 1, PublishStatusDescription = "Published",
            ScheduleOn = new DateOnly(2026, 1, 1), ScheduleOff = new DateOnly(2026, 12, 31),
            Hour = 8, ListPrice = 1000, LearningCredit = 2.0m, CanRepeat = true, JobCategoryPkids = [1],
        },
        new()
        {
            Pkid = 2, Title = "Kubernetes 實戰", CourseId = "K8S-01", ProdCourseId = "K8S", FriendlyUrl = "k8s",
            DisplayOrder = 20, PartnerPkid = 2, PartnerName = "Cisco", CourseGroupPkid = null, CourseGroupDescription = null,
            PublishStatusPkid = 1, PublishStatusDescription = "Published",
            ScheduleOn = new DateOnly(2026, 3, 1), ScheduleOff = new DateOnly(2026, 6, 30),
            Hour = 16, ListPrice = 2000, LearningCredit = 4.0m, CanRepeat = false, JobCategoryPkids = [2, 3],
        },
    ];

    public Task<IEnumerable<Course>> GetAllAsync() =>
        Task.FromResult<IEnumerable<Course>>(Items.OrderBy(i => i.DisplayOrder).ThenBy(i => i.Pkid).ToList());

    public Task<IEnumerable<Course>> QueryAsync(CourseQuery q)
    {
        IEnumerable<Course> rows = Items;
        if (!string.IsNullOrWhiteSpace(q.Keyword))
        {
            var k = q.Keyword.Trim();
            // SQL LIKE is case-insensitive on the default collation; match that.
            bool Has(string? text) => text is not null && text.Contains(k, StringComparison.OrdinalIgnoreCase);
            rows = rows.Where(i => Has(i.Title) || Has(i.OfficialTitle) || Has(i.CourseId) || Has(i.ProdCourseId) || Has(i.FriendlyUrl));
        }
        if (q.PartnerPkid is { } partner) rows = rows.Where(i => i.PartnerPkid == partner);
        if (q.CourseGroupPkid is { } group) rows = rows.Where(i => i.CourseGroupPkid == group);
        if (q.PublishStatusPkid is { } status) rows = rows.Where(i => i.PublishStatusPkid == status);
        if (q.JobCategoryPkid is { } job) rows = rows.Where(i => i.JobCategoryPkids.Contains(job));
        if (q.ScheduleOnFrom is { } onFrom) rows = rows.Where(i => i.ScheduleOn >= onFrom);
        if (q.ScheduleOnTo is { } onTo) rows = rows.Where(i => i.ScheduleOn <= onTo);
        if (q.ScheduleOffFrom is { } offFrom) rows = rows.Where(i => i.ScheduleOff >= offFrom);
        if (q.ScheduleOffTo is { } offTo) rows = rows.Where(i => i.ScheduleOff <= offTo);
        if (q.CanRepeat is { } canRepeat) rows = rows.Where(i => i.CanRepeat == canRepeat);
        return Task.FromResult<IEnumerable<Course>>(rows.OrderBy(i => i.DisplayOrder).ThenBy(i => i.Pkid).ToList());
    }

    public Task<Course?> GetByIdAsync(int pkid) => Task.FromResult(Items.FirstOrDefault(i => i.Pkid == pkid));

    public Task<int> CreateAsync(CourseRequest r)
    {
        var c = new Course
        {
            Pkid = _next++, Title = r.Title, OfficialTitle = r.OfficialTitle, CourseId = r.CourseId,
            ProdCourseId = r.ProdCourseId, FriendlyUrl = r.FriendlyUrl, DisplayOrder = r.DisplayOrder,
            PartnerPkid = r.PartnerPkid, CourseGroupPkid = r.CourseGroupPkid, PublishStatusPkid = r.PublishStatusPkid,
            ScheduleOn = r.ScheduleOn!.Value, ScheduleOff = r.ScheduleOff!.Value, Hour = r.Hour,
            ListPrice = r.ListPrice, LearningCredit = r.LearningCredit, Material = r.Material, Objective = r.Objective,
            Target = r.Target, Prerequisites = r.Prerequisites, Outline = r.Outline,
            TowardCertOrExam = r.TowardCertOrExam, Note = r.Note, OtherInfo = r.OtherInfo, CanRepeat = r.CanRepeat,
            JobCategoryPkids = r.JobCategoryPkids.Distinct().ToList(),
        };
        Items.Add(c);
        return Task.FromResult(c.Pkid);
    }

    public Task<bool> UpdateAsync(CourseRequest r)
    {
        var c = Items.FirstOrDefault(i => i.Pkid == r.Pkid);
        if (c is null) return Task.FromResult(false);
        c.Title = r.Title;
        c.OfficialTitle = r.OfficialTitle;
        c.CourseId = r.CourseId;
        c.ProdCourseId = r.ProdCourseId;
        c.FriendlyUrl = r.FriendlyUrl;
        c.DisplayOrder = r.DisplayOrder;
        c.PartnerPkid = r.PartnerPkid;
        c.CourseGroupPkid = r.CourseGroupPkid;
        c.PublishStatusPkid = r.PublishStatusPkid;
        c.ScheduleOn = r.ScheduleOn!.Value;
        c.ScheduleOff = r.ScheduleOff!.Value;
        c.Hour = r.Hour;
        c.ListPrice = r.ListPrice;
        c.LearningCredit = r.LearningCredit;
        c.Material = r.Material;
        c.Objective = r.Objective;
        c.Target = r.Target;
        c.Prerequisites = r.Prerequisites;
        c.Outline = r.Outline;
        c.TowardCertOrExam = r.TowardCertOrExam;
        c.Note = r.Note;
        c.OtherInfo = r.OtherInfo;
        c.CanRepeat = r.CanRepeat;
        c.JobCategoryPkids = r.JobCategoryPkids.Distinct().ToList();
        return Task.FromResult(true);
    }

    public Task<bool> DeleteAsync(int pkid) => Task.FromResult(Items.RemoveAll(i => i.Pkid == pkid) > 0);
}
