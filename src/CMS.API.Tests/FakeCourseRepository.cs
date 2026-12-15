using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>In-memory ICourseRepository that mimics the SQL behaviour, so API tests don't need a database.</summary>
public class FakeCourseRepository : ICourseRepository
{
    private readonly List<Course> _rows =
    [
        new()
        {
            Pkid = 1, Title = "C# 入門", OfficialTitle = null, CourseId = "CS101", ProdCourseId = "P-CS101",
            FriendlyUrl = "csharp-intro", DisplayOrder = 10, PartnerPkid = 1, CourseGroupPkid = 1,
            PublishStatusPkid = 2, ScheduleOn = new DateOnly(2026, 1, 1), ScheduleOff = new DateOnly(2036, 1, 1),
            Hour = 12, ListPrice = 5000, LearningCredit = 1.5m, CanRepeat = true,
            PartnerName = "Alpha", CourseGroupDescription = "程式設計", PublishStatusDescription = "已發布",
            CertificationPkids = [1], Certifications = [new() { Pkid = 1, Label = "Cert A (Alpha)" }],
            JobCategoryPkids = [1], JobCategories = [new() { Pkid = 1, Description = "軟體工程師" }],
        },
        new()
        {
            Pkid = 2, Title = "資料分析實務", CourseId = "DA201", ProdCourseId = "P-DA201",
            FriendlyUrl = "data-analysis", DisplayOrder = 5, PartnerPkid = 2, CourseGroupPkid = null,
            PublishStatusPkid = 1, ScheduleOn = new DateOnly(2026, 3, 1), ScheduleOff = new DateOnly(2036, 3, 1),
            Hour = 24, ListPrice = 8000, LearningCredit = 2.0m, CanRepeat = false,
            PartnerName = "Beta", CourseGroupDescription = null, PublishStatusDescription = "草稿",
        },
        new()
        {
            Pkid = 3, Title = "雲端基礎", CourseId = "CL301", ProdCourseId = "P-CL301",
            FriendlyUrl = "cloud-basics", DisplayOrder = 10, PartnerPkid = 1, CourseGroupPkid = 3,
            PublishStatusPkid = 2, ScheduleOn = new DateOnly(2026, 6, 1), ScheduleOff = new DateOnly(2036, 6, 1),
            Hour = 8, ListPrice = 3000, LearningCredit = 1.0m, CanRepeat = true,
            PartnerName = "Alpha", CourseGroupDescription = "雲端技術", PublishStatusDescription = "已發布",
        },
    ];
    private int _nextPkid = 4;

    /// <summary>pkids that have a child row with no cascade, so deleting them is blocked.</summary>
    public HashSet<int> InUse { get; } = [2];

    public IReadOnlyList<Course> Rows => _rows;

    public Task<IEnumerable<Course>> GetAllAsync() =>
        Task.FromResult<IEnumerable<Course>>(Sorted(_rows).Select(Clone).ToList());

    public Task<IEnumerable<Course>> QueryAsync(CourseQuery q)
    {
        IEnumerable<Course> rows = _rows;
        if (!string.IsNullOrWhiteSpace(q.Keyword))
        {
            var k = q.Keyword.Trim();
            rows = rows.Where(r => Contains(r.Title, k) || Contains(r.OfficialTitle, k) || Contains(r.CourseId, k)
                || Contains(r.ProdCourseId, k) || Contains(r.FriendlyUrl, k));
        }
        if (q.PartnerPkid is { } partner) rows = rows.Where(r => r.PartnerPkid == partner);
        if (q.CourseGroupPkid is { } group) rows = rows.Where(r => r.CourseGroupPkid == group);
        if (q.PublishStatusPkid is { } status) rows = rows.Where(r => r.PublishStatusPkid == status);
        if (q.ScheduleOnFrom is { } onFrom) rows = rows.Where(r => r.ScheduleOn >= onFrom);
        if (q.ScheduleOnTo is { } onTo) rows = rows.Where(r => r.ScheduleOn <= onTo);
        if (q.ScheduleOffFrom is { } offFrom) rows = rows.Where(r => r.ScheduleOff >= offFrom);
        if (q.ScheduleOffTo is { } offTo) rows = rows.Where(r => r.ScheduleOff <= offTo);
        if (q.CanRepeat is { } repeat) rows = rows.Where(r => r.CanRepeat == repeat);

        return Task.FromResult<IEnumerable<Course>>(Sorted(rows).Select(Clone).ToList());
    }

    public Task<Course?> GetByIdAsync(int pkid) =>
        Task.FromResult(_rows.FirstOrDefault(r => r.Pkid == pkid) is { } row ? Clone(row) : null);

    public Task<bool> ExistsAsync(int pkid) =>
        Task.FromResult(_rows.Any(r => r.Pkid == pkid));

    public Task<int> CreateAsync(CourseRequest request)
    {
        var pkid = _nextPkid++;
        _rows.Add(FromRequest(pkid, request));
        return Task.FromResult(pkid);
    }

    public Task<bool> UpdateAsync(CourseRequest request)
    {
        var index = _rows.FindIndex(r => r.Pkid == request.Pkid);
        if (index < 0) return Task.FromResult(false);
        _rows[index] = FromRequest(request.Pkid, request);
        return Task.FromResult(true);
    }

    public Task<CourseDeleteResult> DeleteAsync(int pkid)
    {
        var row = _rows.FirstOrDefault(r => r.Pkid == pkid);
        if (row is null) return Task.FromResult(CourseDeleteResult.NotFound);
        if (InUse.Contains(pkid)) return Task.FromResult(CourseDeleteResult.InUse);
        _rows.Remove(row);
        return Task.FromResult(CourseDeleteResult.Deleted);
    }

    /// <summary>ORDER BY DisplayOrder, pkid DESC.</summary>
    private static IEnumerable<Course> Sorted(IEnumerable<Course> rows) =>
        rows.OrderBy(r => r.DisplayOrder).ThenByDescending(r => r.Pkid);

    private static bool Contains(string? haystack, string needle) =>
        haystack?.Contains(needle, StringComparison.OrdinalIgnoreCase) ?? false;

    private static Course FromRequest(int pkid, CourseRequest r) => new()
    {
        Pkid = pkid,
        Title = r.Title,
        OfficialTitle = r.OfficialTitle,
        CourseId = r.CourseId,
        ProdCourseId = r.ProdCourseId,
        FriendlyUrl = r.FriendlyUrl,
        DisplayOrder = r.DisplayOrder,
        PartnerPkid = r.PartnerPkid,
        CourseGroupPkid = r.CourseGroupPkid,
        PublishStatusPkid = r.PublishStatusPkid,
        ScheduleOn = r.ScheduleOn,
        ScheduleOff = r.ScheduleOff,
        Hour = r.Hour,
        ListPrice = r.ListPrice,
        LearningCredit = r.LearningCredit,
        Material = r.Material,
        Objective = r.Objective,
        Target = r.Target,
        Prerequisites = r.Prerequisites,
        Outline = r.Outline,
        TowardCertOrExam = r.TowardCertOrExam,
        Note = r.Note,
        OtherInfo = r.OtherInfo,
        CanRepeat = r.CanRepeat,
        CertificationPkids = [.. r.CertificationPkids],
        JobCategoryPkids = [.. r.JobCategoryPkids],
    };

    private static Course Clone(Course r) => new()
    {
        Pkid = r.Pkid,
        Title = r.Title,
        OfficialTitle = r.OfficialTitle,
        CourseId = r.CourseId,
        ProdCourseId = r.ProdCourseId,
        FriendlyUrl = r.FriendlyUrl,
        DisplayOrder = r.DisplayOrder,
        PartnerPkid = r.PartnerPkid,
        CourseGroupPkid = r.CourseGroupPkid,
        PublishStatusPkid = r.PublishStatusPkid,
        ScheduleOn = r.ScheduleOn,
        ScheduleOff = r.ScheduleOff,
        Hour = r.Hour,
        ListPrice = r.ListPrice,
        LearningCredit = r.LearningCredit,
        CanRepeat = r.CanRepeat,
        PartnerName = r.PartnerName,
        CourseGroupDescription = r.CourseGroupDescription,
        PublishStatusDescription = r.PublishStatusDescription,
        CertificationPkids = [.. r.CertificationPkids],
        Certifications = [.. r.Certifications],
        JobCategoryPkids = [.. r.JobCategoryPkids],
        JobCategories = [.. r.JobCategories],
    };
}
