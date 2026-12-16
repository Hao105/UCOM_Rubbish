using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>In-memory IPublishStatusRepository for API tests (no database).</summary>
public class FakePublishStatusRepository : IPublishStatusRepository
{
    public List<PublishStatus> Items { get; } =
    [
        new() { Pkid = 1, Description = "草稿", IsDraft = true, IsPublished = false, IsDiscontinued = false },
        new() { Pkid = 2, Description = "上架", IsDraft = false, IsPublished = true, IsDiscontinued = false },
        new() { Pkid = 3, Description = "停售", IsDraft = false, IsPublished = false, IsDiscontinued = true },
    ];

    public Task<IEnumerable<PublishStatus>> GetAllAsync() =>
        Task.FromResult<IEnumerable<PublishStatus>>(Items.OrderBy(i => i.Pkid).ToList());

    public Task<IEnumerable<PublishStatus>> QueryAsync(PublishStatusQuery q)
    {
        IEnumerable<PublishStatus> rows = Items;
        if (!string.IsNullOrWhiteSpace(q.Keyword)) rows = rows.Where(i => i.Description.Contains(q.Keyword.Trim()));
        if (q.IsDraft is { } d) rows = rows.Where(i => i.IsDraft == d);
        if (q.IsPublished is { } p) rows = rows.Where(i => i.IsPublished == p);
        if (q.IsDiscontinued is { } x) rows = rows.Where(i => i.IsDiscontinued == x);
        return Task.FromResult<IEnumerable<PublishStatus>>(rows.OrderBy(i => i.Pkid).ToList());
    }

    public Task<PublishStatus?> GetByIdAsync(int pkid) => Task.FromResult(Items.FirstOrDefault(i => i.Pkid == pkid));

    public Task<bool> PkidExistsAsync(int pkid) => Task.FromResult(Items.Any(i => i.Pkid == pkid));

    public Task CreateAsync(PublishStatusRequest r)
    {
        Items.Add(new PublishStatus { Pkid = r.Pkid, Description = r.Description, IsDraft = r.IsDraft, IsPublished = r.IsPublished, IsDiscontinued = r.IsDiscontinued });
        return Task.CompletedTask;
    }

    public Task<bool> UpdateAsync(PublishStatusRequest r)
    {
        var item = Items.FirstOrDefault(i => i.Pkid == r.Pkid);
        if (item is null) return Task.FromResult(false);
        item.Description = r.Description;
        item.IsDraft = r.IsDraft;
        item.IsPublished = r.IsPublished;
        item.IsDiscontinued = r.IsDiscontinued;
        return Task.FromResult(true);
    }

    public Task<bool> DeleteAsync(int pkid) => Task.FromResult(Items.RemoveAll(i => i.Pkid == pkid) > 0);
}
