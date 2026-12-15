using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>In-memory ICourseGroupRepository that mimics the SQL behaviour, so API tests don't need a database.</summary>
public class FakeCourseGroupRepository : ICourseGroupRepository
{
    private readonly List<CourseGroup> _rows =
    [
        new() { Pkid = 1, Description = "程式設計" },
        new() { Pkid = 2, Description = "資料分析" },
        new() { Pkid = 3, Description = "雲端技術" },
    ];
    private short _nextPkid = 4;

    /// <summary>pkids used by Course (cascade risk) or PartnerCourseGroup; deletes are blocked.</summary>
    public HashSet<short> InUse { get; } = [2];

    public IReadOnlyList<CourseGroup> Rows => _rows;

    public Task<IEnumerable<CourseGroup>> GetAllAsync() =>
        Task.FromResult<IEnumerable<CourseGroup>>(_rows.OrderBy(r => r.Pkid).Select(Clone).ToList());

    public Task<IEnumerable<CourseGroup>> QueryAsync(CourseGroupQuery q)
    {
        IEnumerable<CourseGroup> rows = _rows;
        if (!string.IsNullOrWhiteSpace(q.Keyword))
        {
            var k = q.Keyword.Trim();
            rows = rows.Where(r => r.Description.Contains(k, StringComparison.OrdinalIgnoreCase));
        }
        return Task.FromResult<IEnumerable<CourseGroup>>(rows.OrderBy(r => r.Pkid).Select(Clone).ToList());
    }

    public Task<CourseGroup?> GetByIdAsync(short pkid) =>
        Task.FromResult(_rows.FirstOrDefault(r => r.Pkid == pkid) is { } row ? Clone(row) : null);

    public Task<short> CreateAsync(CourseGroupRequest request)
    {
        var pkid = _nextPkid++;
        _rows.Add(new CourseGroup { Pkid = pkid, Description = request.Description });
        return Task.FromResult(pkid);
    }

    public Task<bool> UpdateAsync(CourseGroupRequest request)
    {
        var row = _rows.FirstOrDefault(r => r.Pkid == request.Pkid);
        if (row is null) return Task.FromResult(false);
        row.Description = request.Description;
        return Task.FromResult(true);
    }

    public Task<CourseGroupDeleteResult> DeleteAsync(short pkid)
    {
        var row = _rows.FirstOrDefault(r => r.Pkid == pkid);
        if (row is null) return Task.FromResult(CourseGroupDeleteResult.NotFound);
        if (InUse.Contains(pkid)) return Task.FromResult(CourseGroupDeleteResult.InUse);
        _rows.Remove(row);
        return Task.FromResult(CourseGroupDeleteResult.Deleted);
    }

    private static CourseGroup Clone(CourseGroup r) => new() { Pkid = r.Pkid, Description = r.Description };
}
