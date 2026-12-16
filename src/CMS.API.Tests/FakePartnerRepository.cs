using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>In-memory IPartnerRepository for API tests (IDENTITY pkid assigned here).</summary>
public class FakePartnerRepository : IPartnerRepository
{
    private int _next = 3;
    public List<Partner> Items { get; } =
    [
        new() { Pkid = 1, Name = "Microsoft", AppKey = "MS", NameOnPartnerMenu = "微軟", NameOnCourseDetailPage = "Microsoft", DisplayOrder = 10 },
        new() { Pkid = 2, Name = "Cisco", AppKey = "CS", NameOnPartnerMenu = "思科", NameOnCourseDetailPage = "Cisco", DisplayOrder = 20, ImageFilename = "cisco.png" },
    ];

    public Task<IEnumerable<Partner>> GetAllAsync() =>
        Task.FromResult<IEnumerable<Partner>>(Items.OrderBy(i => i.DisplayOrder).ThenBy(i => i.Pkid).ToList());

    public Task<IEnumerable<Partner>> QueryAsync(PartnerQuery q)
    {
        IEnumerable<Partner> rows = Items;
        if (!string.IsNullOrWhiteSpace(q.Keyword))
        {
            var k = q.Keyword.Trim();
            rows = rows.Where(i => i.Name.Contains(k) || i.AppKey.Contains(k) || i.NameOnPartnerMenu.Contains(k) || i.NameOnCourseDetailPage.Contains(k));
        }
        return Task.FromResult<IEnumerable<Partner>>(rows.OrderBy(i => i.DisplayOrder).ThenBy(i => i.Pkid).ToList());
    }

    public Task<Partner?> GetByIdAsync(int pkid) => Task.FromResult(Items.FirstOrDefault(i => i.Pkid == pkid));

    public Task<int> CreateAsync(PartnerRequest r)
    {
        var p = new Partner
        {
            Pkid = _next++, Name = r.Name, AppKey = r.AppKey, NameOnPartnerMenu = r.NameOnPartnerMenu,
            NameOnCourseDetailPage = r.NameOnCourseDetailPage, DisplayOrder = r.DisplayOrder, ImageFilename = r.ImageFilename,
        };
        Items.Add(p);
        return Task.FromResult(p.Pkid);
    }

    public Task<bool> UpdateAsync(PartnerRequest r)
    {
        var item = Items.FirstOrDefault(i => i.Pkid == r.Pkid);
        if (item is null) return Task.FromResult(false);
        item.Name = r.Name;
        item.AppKey = r.AppKey;
        item.NameOnPartnerMenu = r.NameOnPartnerMenu;
        item.NameOnCourseDetailPage = r.NameOnCourseDetailPage;
        item.DisplayOrder = r.DisplayOrder;
        item.ImageFilename = r.ImageFilename;
        return Task.FromResult(true);
    }

    public Task<bool> DeleteAsync(int pkid) => Task.FromResult(Items.RemoveAll(i => i.Pkid == pkid) > 0);
}
