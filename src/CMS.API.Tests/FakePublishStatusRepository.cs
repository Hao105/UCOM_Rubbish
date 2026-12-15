using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>In-memory IPublishStatusRepository that mimics the SQL behaviour, so API tests don't need a database.</summary>
public class FakePublishStatusRepository : IPublishStatusRepository
{
    private readonly List<PublishStatus> _rows =
    [
        new() { Pkid = 1, Description = "草稿", IsDraft = true, IsPublished = false, IsDiscontinued = false },
        new() { Pkid = 2, Description = "已發布", IsDraft = false, IsPublished = true, IsDiscontinued = false },
        new() { Pkid = 3, Description = "已停止", IsDraft = false, IsPublished = false, IsDiscontinued = true },
    ];

    /// <summary>pkids that are referenced by Course / Promotion2 and therefore cannot be deleted.</summary>
    public HashSet<byte> InUse { get; } = [2];

    public IReadOnlyList<PublishStatus> Rows => _rows;

    public Task<IEnumerable<PublishStatus>> GetAllAsync() =>
        Task.FromResult<IEnumerable<PublishStatus>>(_rows.OrderBy(r => r.Pkid).Select(Clone).ToList());

    public Task<IEnumerable<PublishStatus>> QueryAsync(PublishStatusQuery q)
    {
        IEnumerable<PublishStatus> rows = _rows;
        if (!string.IsNullOrWhiteSpace(q.Keyword))
        {
            var k = q.Keyword.Trim();
            rows = rows.Where(r => r.Description.Contains(k, StringComparison.OrdinalIgnoreCase));
        }
        if (q.IsDraft is { } draft) rows = rows.Where(r => r.IsDraft == draft);
        if (q.IsPublished is { } pub) rows = rows.Where(r => r.IsPublished == pub);
        if (q.IsDiscontinued is { } disc) rows = rows.Where(r => r.IsDiscontinued == disc);

        return Task.FromResult<IEnumerable<PublishStatus>>(rows.OrderBy(r => r.Pkid).Select(Clone).ToList());
    }

    public Task<PublishStatus?> GetByIdAsync(byte pkid) =>
        Task.FromResult(_rows.FirstOrDefault(r => r.Pkid == pkid) is { } row ? Clone(row) : null);

    public Task<bool> ExistsAsync(byte pkid) =>
        Task.FromResult(_rows.Any(r => r.Pkid == pkid));

    public Task CreateAsync(PublishStatusRequest request)
    {
        _rows.Add(new PublishStatus
        {
            Pkid = request.Pkid,
            Description = request.Description,
            IsDraft = request.IsDraft,
            IsPublished = request.IsPublished,
            IsDiscontinued = request.IsDiscontinued,
        });
        return Task.CompletedTask;
    }

    public Task<bool> UpdateAsync(PublishStatusRequest request)
    {
        var row = _rows.FirstOrDefault(r => r.Pkid == request.Pkid);
        if (row is null) return Task.FromResult(false);
        row.Description = request.Description;
        row.IsDraft = request.IsDraft;
        row.IsPublished = request.IsPublished;
        row.IsDiscontinued = request.IsDiscontinued;
        return Task.FromResult(true);
    }

    public Task<PublishStatusDeleteResult> DeleteAsync(byte pkid)
    {
        var row = _rows.FirstOrDefault(r => r.Pkid == pkid);
        if (row is null) return Task.FromResult(PublishStatusDeleteResult.NotFound);
        if (InUse.Contains(pkid)) return Task.FromResult(PublishStatusDeleteResult.InUse);
        _rows.Remove(row);
        return Task.FromResult(PublishStatusDeleteResult.Deleted);
    }

    private static PublishStatus Clone(PublishStatus r) => new()
    {
        Pkid = r.Pkid,
        Description = r.Description,
        IsDraft = r.IsDraft,
        IsPublished = r.IsPublished,
        IsDiscontinued = r.IsDiscontinued,
    };
}
