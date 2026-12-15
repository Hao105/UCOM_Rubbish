using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>In-memory IHotCourseRepository that mimics the SQL behaviour, so API tests don't need a database.</summary>
public class FakeHotCourseRepository : IHotCourseRepository
{
    /// <summary>Stand-in for the Course table: pkid → (CourseId, Title).</summary>
    public Dictionary<int, (string CourseId, string Title)> Courses { get; } = new()
    {
        [10] = ("AZ-900", "Azure 基礎"),
        [20] = ("PY-101", "Python 入門"),
        [30] = ("SEC-200", "資安實務"),
    };

    private readonly List<HotCourse> _rows = [];
    private int _nextPkid = 1;

    public FakeHotCourseRepository()
    {
        Seed(displayOrder: 20, coursePkid: 10, enable: true);   // pkid 1
        Seed(displayOrder: 10, coursePkid: 20, enable: true);   // pkid 2
        Seed(displayOrder: 20, coursePkid: 30, enable: false);  // pkid 3
    }

    public IReadOnlyList<HotCourse> Rows => _rows;

    public Task<IEnumerable<HotCourse>> GetAllAsync() =>
        Task.FromResult<IEnumerable<HotCourse>>(Ordered(_rows));

    public Task<IEnumerable<HotCourse>> QueryAsync(HotCourseQuery q)
    {
        IEnumerable<HotCourse> rows = _rows;
        if (!string.IsNullOrWhiteSpace(q.Keyword))
        {
            var k = q.Keyword.Trim();
            rows = rows.Where(r => r.CourseId.Contains(k, StringComparison.OrdinalIgnoreCase)
                                || r.CourseTitle.Contains(k, StringComparison.OrdinalIgnoreCase));
        }
        if (q.CoursePkid is { } coursePkid) rows = rows.Where(r => r.CoursePkid == coursePkid);
        if (q.Enable is { } enable) rows = rows.Where(r => r.Enable == enable);
        return Task.FromResult<IEnumerable<HotCourse>>(Ordered(rows));
    }

    public Task<HotCourse?> GetByIdAsync(int pkid) =>
        Task.FromResult(_rows.FirstOrDefault(r => r.Pkid == pkid) is { } row ? Clone(row) : null);

    public Task<int> CreateAsync(HotCourseRequest request)
    {
        EnsureCourse(request.CoursePkid);
        return Task.FromResult(Seed(request.DisplayOrder, request.CoursePkid, request.Enable));
    }

    public Task<bool> UpdateAsync(HotCourseRequest request)
    {
        var row = _rows.FirstOrDefault(r => r.Pkid == request.Pkid);
        if (row is null) return Task.FromResult(false);
        EnsureCourse(request.CoursePkid);
        row.DisplayOrder = request.DisplayOrder;
        row.CoursePkid = request.CoursePkid;
        row.Enable = request.Enable;
        (row.CourseId, row.CourseTitle) = Courses[request.CoursePkid];
        return Task.FromResult(true);
    }

    public Task<bool> DeleteAsync(int pkid) =>
        Task.FromResult(_rows.RemoveAll(r => r.Pkid == pkid) > 0);

    private int Seed(int displayOrder, int coursePkid, bool enable)
    {
        var (courseId, title) = Courses[coursePkid];
        var pkid = _nextPkid++;
        _rows.Add(new HotCourse
        {
            Pkid = pkid, DisplayOrder = displayOrder, CoursePkid = coursePkid, Enable = enable,
            CourseId = courseId, CourseTitle = title,
        });
        return pkid;
    }

    /// <summary>Same rule as the FK: SQL 547 → CourseNotFoundException.</summary>
    private void EnsureCourse(int coursePkid)
    {
        if (!Courses.ContainsKey(coursePkid)) throw new CourseNotFoundException("找不到指定的課程");
    }

    /// <summary>ORDER BY DisplayOrder, pkid DESC.</summary>
    private static List<HotCourse> Ordered(IEnumerable<HotCourse> rows) =>
        rows.OrderBy(r => r.DisplayOrder).ThenByDescending(r => r.Pkid).Select(Clone).ToList();

    private static HotCourse Clone(HotCourse r) => new()
    {
        Pkid = r.Pkid, DisplayOrder = r.DisplayOrder, CoursePkid = r.CoursePkid, Enable = r.Enable,
        CourseId = r.CourseId, CourseTitle = r.CourseTitle,
    };
}
