using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class FeaturedPromoItemsApiTests : IDisposable
{
    private const string Base = "/api/featured-promo-items";

    private readonly FakeFeaturedPromoItemRepository _repo = new();
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public FeaturedPromoItemsApiTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s =>
            {
                s.Replace(ServiceDescriptor.Scoped<IFeaturedPromoItemRepository>(_ => _repo));
                s.Replace(ServiceDescriptor.Scoped<IAuthRepository>(_ => new FakeAuthRepository()));
            }));
        var token = TestAuth.LoginAsync(_factory.CreateClient(), "alice", FakeAuthRepository.AlicePassword)
            .GetAwaiter().GetResult();
        _client = _factory.CreateClient();
        _client.UseBearer(token);
    }

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    private static FeaturedPromoItemRequest ValidRequest(DateOnly? date = null, short tc = 1, byte slot = 3, int promo = 100) => new()
    {
        ScheduleOn = date ?? new DateOnly(2026, 12, 16),
        TrainingCenterPkid = tc,
        Slot = slot,
        PromotionPkid = promo,
        Topic = "New topic",
        Description = "New description",
    };

    // ---- one-week ScheduleOn filter ----

    [Fact]
    public async Task Query_WeekOf_ReturnsOnlyMondayToSunday()
    {
        // 2026-12-16 is a Wednesday: the week is Mon 12-14 .. Sun 12-20.
        var res = await _client.PostAsJsonAsync($"{Base}/query", new FeaturedPromoItemQuery { WeekOf = new(2026, 12, 16) });
        var rows = await res.Content.ReadFromJsonAsync<List<FeaturedPromoItem>>();

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal([1, 2, 3], rows!.Select(r => r.Pkid));
        Assert.All(rows!, r => Assert.InRange(r.ScheduleOn, new(2026, 12, 14), new(2026, 12, 20)));
    }

    [Fact]
    public async Task Query_WeekOfSunday_StillUsesMondayStart()
    {
        // Sunday 2026-12-20 belongs to the Mon 12-14 week, so 12-13 (previous Sunday) is excluded.
        var res = await _client.PostAsJsonAsync($"{Base}/query", new FeaturedPromoItemQuery { WeekOf = new(2026, 12, 20) });
        var rows = await res.Content.ReadFromJsonAsync<List<FeaturedPromoItem>>();

        Assert.DoesNotContain(rows!, r => r.ScheduleOn == new DateOnly(2026, 12, 13));
        Assert.Contains(rows!, r => r.ScheduleOn == new DateOnly(2026, 12, 20));
    }

    [Fact]
    public async Task Query_WeekOfMonday_IncludesNextMondayNotPreviousSunday()
    {
        // Monday 2026-12-21 starts a new week: 12-14 items drop out, 12-21 is in.
        var res = await _client.PostAsJsonAsync($"{Base}/query", new FeaturedPromoItemQuery { WeekOf = new(2026, 12, 21) });
        var rows = await res.Content.ReadFromJsonAsync<List<FeaturedPromoItem>>();

        Assert.Equal([4], rows!.Select(r => r.Pkid));
    }

    [Fact]
    public async Task Query_WithoutWeek_ReturnsAllRows()
    {
        var res = await _client.PostAsJsonAsync($"{Base}/query", new FeaturedPromoItemQuery());
        var rows = await res.Content.ReadFromJsonAsync<List<FeaturedPromoItem>>();

        Assert.Equal(5, rows!.Count);
    }

    // ---- TrainingCenter filter ----

    [Fact]
    public async Task Query_TrainingCenter_ReturnsOnlyThatCenter()
    {
        var res = await _client.PostAsJsonAsync($"{Base}/query", new FeaturedPromoItemQuery { TrainingCenterPkid = 2 });
        var rows = await res.Content.ReadFromJsonAsync<List<FeaturedPromoItem>>();

        Assert.Equal([3], rows!.Select(r => r.Pkid));
        Assert.All(rows!, r => Assert.Equal((short)2, r.TrainingCenterPkid));
    }

    [Fact]
    public async Task Query_TrainingCenterAndWeek_AppliesBoth()
    {
        var res = await _client.PostAsJsonAsync($"{Base}/query",
            new FeaturedPromoItemQuery { TrainingCenterPkid = 1, WeekOf = new(2026, 12, 16) });
        var rows = await res.Content.ReadFromJsonAsync<List<FeaturedPromoItem>>();

        // 12-14 slots 1 and 2 are center 1 in-week; 12-20 is center 2 and 12-13 / 12-21 are out of week.
        Assert.Equal([1, 2], rows!.Select(r => r.Pkid));
    }

    // ---- PromoCode lookup ----

    [Fact]
    public async Task FindPromotion_KnownCode_Returns200_WithPkidAndTopic()
    {
        var res = await _client.GetAsync($"{Base}/promotions/PROMO-B");
        var promo = await res.Content.ReadFromJsonAsync<PromotionLookup>();

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal(101, promo!.Pkid);
        Assert.Equal("Topic B", promo.Topic);
    }

    [Fact]
    public async Task FindPromotion_UnknownCode_Returns404()
    {
        var res = await _client.GetAsync($"{Base}/promotions/NOPE");

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    // ---- get ----

    [Fact]
    public async Task Get_Found_Returns200()
    {
        var res = await _client.GetAsync($"{Base}/1");
        var row = await res.Content.ReadFromJsonAsync<FeaturedPromoItem>();

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal("PROMO-A", row!.PromoCode);
        Assert.Equal("台北", row.TrainingCenterName);
    }

    [Fact]
    public async Task Get_Missing_Returns404()
    {
        var res = await _client.GetAsync($"{Base}/99");

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    // ---- create / validation ----

    [Fact]
    public async Task Create_Valid_Returns201_WithNewPkid()
    {
        var res = await _client.PostAsJsonAsync(Base, ValidRequest());

        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        Assert.Contains(_repo.Rows, r => r.Pkid == 6 && r.Slot == 3);
    }

    [Fact]
    public async Task Create_DuplicateSlot_Returns409()
    {
        // Seed row 1 is 2026-12-14 / center 1 / slot 1.
        var res = await _client.PostAsJsonAsync(Base, ValidRequest(new DateOnly(2026, 12, 14), tc: 1, slot: 1));

        Assert.Equal(HttpStatusCode.Conflict, res.StatusCode);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(4)]
    public async Task Create_SlotOutsideOneToThree_Returns400(int slot)
    {
        var res = await _client.PostAsJsonAsync(Base, new { scheduleOn = "2026-12-16", trainingCenterPkid = 1, slot, promotionPkid = 100, topic = "T", description = "D" });

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Create_MissingScheduleOn_Returns400()
    {
        var res = await _client.PostAsJsonAsync(Base, new { trainingCenterPkid = 1, slot = 1, promotionPkid = 100, topic = "T", description = "D" });

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Create_TopicTooLong_Returns400()
    {
        var req = ValidRequest();
        req.Topic = new string('x', 101);

        var res = await _client.PostAsJsonAsync(Base, req);

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    // ---- update / delete ----

    [Fact]
    public async Task Update_Existing_Returns204_AndChangesFields()
    {
        var req = ValidRequest(new DateOnly(2026, 12, 14), tc: 1, slot: 3, promo: 101);
        req.Pkid = 1;

        var res = await _client.PutAsJsonAsync(Base, req);

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        var row = _repo.Rows.Single(r => r.Pkid == 1);
        Assert.Equal((byte)3, row.Slot);
        Assert.Equal(101, row.PromotionPkid);
    }

    [Fact]
    public async Task Update_MissingRow_Returns404()
    {
        var req = ValidRequest();
        req.Pkid = 999;

        var res = await _client.PutAsJsonAsync(Base, req);

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    [Fact]
    public async Task Delete_Existing_Returns204()
    {
        var res = await _client.DeleteAsync($"{Base}/2");

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        Assert.DoesNotContain(_repo.Rows, r => r.Pkid == 2);
    }

    [Fact]
    public async Task Delete_Missing_Returns404()
    {
        var res = await _client.DeleteAsync($"{Base}/99");

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }
}
