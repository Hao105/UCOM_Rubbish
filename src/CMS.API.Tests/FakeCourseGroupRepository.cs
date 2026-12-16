using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>In-memory ICourseGroupRepository for API tests (IDENTITY pkid assigned here).</summary>
public class FakeCourseGroupRepository : ICourseGroupRepository
{
    private int _next = 3;
    public List<CourseGroup> Items { get; } =
    [
        new() { Pkid = 1, Description = "網路安全" },
        new() { Pkid = 2, Description = "雲端運算" },
    ];

    public Task<IEnumerable<CourseGroup>> GetAllAsync() =>
        Task.FromResult<IEnumerable<CourseGroup>>(Items.OrderBy(i => i.Pkid).ToList());

    public Task<IEnumerable<CourseGroup>> QueryAsync(CourseGroupQuery q)
    {
        IEnumerable<CourseGroup> rows = Items;
        if (!string.IsNullOrWhiteSpace(q.Keyword)) rows = rows.Where(i => i.Description.Contains(q.Keyword.Trim()));
        return Task.FromResult<IEnumerable<CourseGroup>>(rows.OrderBy(i => i.Pkid).ToList());
    }

    public Task<CourseGroup?> GetByIdAsync(int pkid) => Task.FromResult(Items.FirstOrDefault(i => i.Pkid == pkid));

    public Task<int> CreateAsync(CourseGroupRequest r)
    {
        var item = new CourseGroup { Pkid = _next++, Description = r.Description };
        Items.Add(item);
        return Task.FromResult(item.Pkid);
    }

    public Task<bool> UpdateAsync(CourseGroupRequest r)
    {
        var item = Items.FirstOrDefault(i => i.Pkid == r.Pkid);
        if (item is null) return Task.FromResult(false);
        item.Description = r.Description;
        return Task.FromResult(true);
    }

    public Task<bool> DeleteAsync(int pkid) => Task.FromResult(Items.RemoveAll(i => i.Pkid == pkid) > 0);
}
