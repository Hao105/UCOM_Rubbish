using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>In-memory IPartnerRepository that mimics the SQL behaviour, so API tests don't need a database.</summary>
public class FakePartnerRepository : IPartnerRepository
{
    private readonly List<Partner> _rows =
    [
        new() { Pkid = 1, Name = "Alpha", AppKey = "ALPHA", NameOnPartnerMenu = "Alpha 合作", NameOnCourseDetailPage = "Alpha", DisplayOrder = 10 },
        new() { Pkid = 2, Name = "Beta", AppKey = "BETA", NameOnPartnerMenu = "Beta 合作", NameOnCourseDetailPage = "Beta", DisplayOrder = 20, ImageFilename = "beta.png" },
        new() { Pkid = 3, Name = "Gamma", AppKey = "GAMMA", NameOnPartnerMenu = "Gamma 合作", NameOnCourseDetailPage = "Gamma", DisplayOrder = 5 },
    ];
    private short _nextPkid = 4;

    /// <summary>pkids referenced by Course / Certification / PartnerCourseGroup / Promotion2.</summary>
    public HashSet<short> InUse { get; } = [2];

    public IReadOnlyList<Partner> Rows => _rows;

    public Task<IEnumerable<Partner>> GetAllAsync() =>
        Task.FromResult<IEnumerable<Partner>>(Sorted(_rows).Select(Clone).ToList());

    public Task<IEnumerable<Partner>> QueryAsync(PartnerQuery q)
    {
        IEnumerable<Partner> rows = _rows;
        if (!string.IsNullOrWhiteSpace(q.Keyword))
        {
            var k = q.Keyword.Trim();
            rows = rows.Where(r => Contains(r.Name, k) || Contains(r.AppKey, k)
                || Contains(r.NameOnPartnerMenu, k) || Contains(r.NameOnCourseDetailPage, k));
        }
        return Task.FromResult<IEnumerable<Partner>>(Sorted(rows).Select(Clone).ToList());
    }

    public Task<Partner?> GetByIdAsync(short pkid) =>
        Task.FromResult(_rows.FirstOrDefault(r => r.Pkid == pkid) is { } row ? Clone(row) : null);

    public Task<short> CreateAsync(PartnerRequest request)
    {
        var pkid = _nextPkid++;
        _rows.Add(new Partner
        {
            Pkid = pkid,
            Name = request.Name,
            AppKey = request.AppKey,
            NameOnPartnerMenu = request.NameOnPartnerMenu,
            NameOnCourseDetailPage = request.NameOnCourseDetailPage,
            DisplayOrder = request.DisplayOrder,
            ImageFilename = request.ImageFilename,
        });
        return Task.FromResult(pkid);
    }

    public Task<bool> UpdateAsync(PartnerRequest request)
    {
        var row = _rows.FirstOrDefault(r => r.Pkid == request.Pkid);
        if (row is null) return Task.FromResult(false);
        row.Name = request.Name;
        row.AppKey = request.AppKey;
        row.NameOnPartnerMenu = request.NameOnPartnerMenu;
        row.NameOnCourseDetailPage = request.NameOnCourseDetailPage;
        row.DisplayOrder = request.DisplayOrder;
        row.ImageFilename = request.ImageFilename;
        return Task.FromResult(true);
    }

    public Task<PartnerDeleteResult> DeleteAsync(short pkid)
    {
        var row = _rows.FirstOrDefault(r => r.Pkid == pkid);
        if (row is null) return Task.FromResult(PartnerDeleteResult.NotFound);
        if (InUse.Contains(pkid)) return Task.FromResult(PartnerDeleteResult.InUse);
        _rows.Remove(row);
        return Task.FromResult(PartnerDeleteResult.Deleted);
    }

    /// <summary>ORDER BY DisplayOrder, pkid DESC.</summary>
    private static IEnumerable<Partner> Sorted(IEnumerable<Partner> rows) =>
        rows.OrderBy(r => r.DisplayOrder).ThenByDescending(r => r.Pkid);

    private static bool Contains(string? haystack, string needle) =>
        haystack?.Contains(needle, StringComparison.OrdinalIgnoreCase) ?? false;

    private static Partner Clone(Partner r) => new()
    {
        Pkid = r.Pkid,
        Name = r.Name,
        AppKey = r.AppKey,
        NameOnPartnerMenu = r.NameOnPartnerMenu,
        NameOnCourseDetailPage = r.NameOnCourseDetailPage,
        DisplayOrder = r.DisplayOrder,
        ImageFilename = r.ImageFilename,
    };
}
