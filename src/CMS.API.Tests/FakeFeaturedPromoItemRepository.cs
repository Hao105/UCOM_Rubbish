using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>
/// In-memory IFeaturedPromoItemRepository mimicking the SQL: week/center filters, ORDER BY,
/// UNIQUE(ScheduleOn, TrainingCenter, Slot) and PromoCode lookup.
/// Seed dates: 2026-12-14 is a Monday, 2026-12-20 is the Sunday of that week.
/// </summary>
public class FakeFeaturedPromoItemRepository : IFeaturedPromoItemRepository
{
    private readonly List<FeaturedPromoItem> _rows =
    [
        new() { Pkid = 1, ScheduleOn = new(2026, 12, 14), TrainingCenterPkid = 1, TrainingCenterName = "台北", Slot = 1, PromotionPkid = 100, PromoCode = "PROMO-A", Topic = "Topic A", Description = "Desc A" },
        new() { Pkid = 2, ScheduleOn = new(2026, 12, 14), TrainingCenterPkid = 1, TrainingCenterName = "台北", Slot = 2, PromotionPkid = 101, PromoCode = "PROMO-B", Topic = "Topic B", Description = "Desc B" },
        new() { Pkid = 3, ScheduleOn = new(2026, 12, 20), TrainingCenterPkid = 2, TrainingCenterName = "台中", Slot = 1, PromotionPkid = 100, PromoCode = "PROMO-A", Topic = "Topic A", Description = "Desc A" },
        new() { Pkid = 4, ScheduleOn = new(2026, 12, 21), TrainingCenterPkid = 1, TrainingCenterName = "台北", Slot = 1, PromotionPkid = 102, PromoCode = "PROMO-C", Topic = "Topic C", Description = "Desc C" },
        new() { Pkid = 5, ScheduleOn = new(2026, 12, 13), TrainingCenterPkid = 1, TrainingCenterName = "台北", Slot = 3, PromotionPkid = 103, PromoCode = "PROMO-D", Topic = "Topic D", Description = "Desc D" },
    ];

    private readonly Dictionary<string, PromotionLookup> _promos = new()
    {
        ["PROMO-A"] = new() { Pkid = 100, PromoCode = "PROMO-A", Topic = "Topic A" },
        ["PROMO-B"] = new() { Pkid = 101, PromoCode = "PROMO-B", Topic = "Topic B" },
    };

    private int _nextPkid = 6;

    public IReadOnlyList<FeaturedPromoItem> Rows => _rows;

    public Task<IEnumerable<FeaturedPromoItem>> QueryAsync(FeaturedPromoItemQuery q)
    {
        IEnumerable<FeaturedPromoItem> rows = _rows;
        if (q.WeekStart is { } start && q.WeekEnd is { } end)
            rows = rows.Where(r => r.ScheduleOn >= start && r.ScheduleOn <= end);
        if (q.TrainingCenterPkid is { } tc)
            rows = rows.Where(r => r.TrainingCenterPkid == tc);

        var sorted = rows
            .OrderBy(r => r.ScheduleOn).ThenBy(r => r.TrainingCenterPkid).ThenBy(r => r.Slot)
            .Select(Clone)
            .ToList();
        return Task.FromResult<IEnumerable<FeaturedPromoItem>>(sorted);
    }

    public Task<FeaturedPromoItem?> GetByIdAsync(int pkid) =>
        Task.FromResult(_rows.FirstOrDefault(r => r.Pkid == pkid) is { } row ? Clone(row) : null);

    public Task<int> CreateAsync(FeaturedPromoItemRequest request)
    {
        EnsureSlotFree(request, exceptPkid: null);
        var pkid = _nextPkid++;
        _rows.Add(Build(pkid, request));
        return Task.FromResult(pkid);
    }

    public Task<bool> UpdateAsync(FeaturedPromoItemRequest request)
    {
        var row = _rows.FirstOrDefault(r => r.Pkid == request.Pkid);
        if (row is null) return Task.FromResult(false);
        EnsureSlotFree(request, exceptPkid: request.Pkid);
        _rows[_rows.IndexOf(row)] = Build(request.Pkid, request);
        return Task.FromResult(true);
    }

    public Task<bool> DeleteAsync(int pkid)
    {
        var row = _rows.FirstOrDefault(r => r.Pkid == pkid);
        if (row is null) return Task.FromResult(false);
        _rows.Remove(row);
        return Task.FromResult(true);
    }

    public Task<PromotionLookup?> FindPromotionByCodeAsync(string promoCode) =>
        Task.FromResult(_promos.TryGetValue(promoCode.Trim(), out var p) ? new PromotionLookup
        {
            Pkid = p.Pkid, PromoCode = p.PromoCode, Topic = p.Topic,
        } : null);

    private void EnsureSlotFree(FeaturedPromoItemRequest r, int? exceptPkid)
    {
        var taken = _rows.Any(x => x.Pkid != exceptPkid
            && x.ScheduleOn == r.ScheduleOn!.Value
            && x.TrainingCenterPkid == r.TrainingCenterPkid
            && x.Slot == r.Slot);
        if (taken) throw new DuplicateFeaturedSlotException("此日期、訓練中心的同一時段已有上稿項目");
    }

    private FeaturedPromoItem Build(int pkid, FeaturedPromoItemRequest r)
    {
        var promo = _promos.Values.FirstOrDefault(p => p.Pkid == r.PromotionPkid);
        var center = _rows.FirstOrDefault(x => x.TrainingCenterPkid == r.TrainingCenterPkid);
        return new FeaturedPromoItem
        {
            Pkid = pkid,
            ScheduleOn = r.ScheduleOn!.Value,
            TrainingCenterPkid = r.TrainingCenterPkid,
            TrainingCenterName = center?.TrainingCenterName ?? "",
            Slot = r.Slot,
            PromotionPkid = r.PromotionPkid,
            PromoCode = promo?.PromoCode ?? "",
            Topic = r.Topic,
            Description = r.Description,
        };
    }

    private static FeaturedPromoItem Clone(FeaturedPromoItem r) => new()
    {
        Pkid = r.Pkid,
        ScheduleOn = r.ScheduleOn,
        TrainingCenterPkid = r.TrainingCenterPkid,
        TrainingCenterName = r.TrainingCenterName,
        Slot = r.Slot,
        PromotionPkid = r.PromotionPkid,
        PromoCode = r.PromoCode,
        Topic = r.Topic,
        Description = r.Description,
    };
}
