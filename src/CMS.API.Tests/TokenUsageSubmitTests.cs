using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using CMS.API.Services;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class TokenUsageSubmitTests : IDisposable
{
    private const string Sonnet = "claude-sonnet-4";
    private const string Haiku = "claude-haiku-4";

    private readonly FakeRowAuditWriter _audit = new();
    private readonly FakeTokenUsageRepository _usage;
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _anonymous;

    public TokenUsageSubmitTests()
    {
        _usage = new FakeTokenUsageRepository(_audit);
        _factory = FactoryWith(new FakeModelPriceRepository(
            Price(Sonnet, new DateOnly(2026, 1, 1), input: 3m, cacheWrite5m: 3.75m, cacheRead: 0.30m, output: 15m, cacheWrite1h: 6m)));
        _anonymous = _factory.CreateClient();
    }

    public void Dispose()
    {
        _anonymous.Dispose();
        _factory.Dispose();
    }

    [Fact]
    public async Task ValidBatch_StoresTheSessionRow_AndReturnsRowCountAndTotalCost()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);

        var res = await client.PostAsJsonAsync("/api/token-usage", Batch("session-1",
            Row("2026-06-01", Sonnet, input: 1_000_000, cacheWrite5m: 200_000, cacheRead: 5_000_000, output: 100_000)));

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var body = await res.Content.ReadFromJsonAsync<TokenUsageSubmitResponse>();
        Assert.Equal(1, body!.RowsStored);
        // 1e6*3 + 2e5*3.75 + 5e6*0.30 + 1e5*15 = 6,750,000 per-million units -> 6.75 USD
        Assert.Equal(6.75m, body.TotalCostUsd);

        var stored = Assert.Single(_usage.Sessions);
        Assert.Equal("session-1", stored.SessionId);
        Assert.Equal("alice", stored.UserId);
        Assert.Equal(6.75m, stored.CostUsd);
    }

    [Fact]
    public async Task FiveMinuteAndOneHourCacheWrites_ArePricedAndStoredSeparately_AndBothCountAsTokensIn()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);

        var res = await client.PostAsJsonAsync("/api/token-usage", Batch("session-1",
            Row("2026-06-01", Sonnet, input: 100_000, cacheWrite5m: 200_000, cacheWrite1h: 500_000)));

        // 1e5*3 + 2e5*3.75 + 5e5*6 = 4,050,000 -> 4.05 USD
        Assert.Equal(4.05m, (await res.Content.ReadFromJsonAsync<TokenUsageSubmitResponse>())!.TotalCostUsd);
        var stored = Assert.Single(_usage.Sessions);
        Assert.Equal((200_000L, 500_000L), (stored.CacheWrite5mTokens, stored.CacheWrite1hTokens));
        var daily = Assert.Single(_usage.Daily);
        Assert.Equal((200_000L, 500_000L, 800_000L), (daily.CacheWrite5mTokens, daily.CacheWrite1hTokens, daily.TokensIn));
    }

    [Fact]
    public async Task StandardAndLongPromptRows_ArePricedSeparately_AndSummedIntoOneDailyRow()
    {
        using var factory = FactoryWith(new FakeModelPriceRepository(
            Price(Haiku, new DateOnly(2026, 1, 1), input: 0.1m, cacheWrite5m: 0m, cacheRead: 0m, output: 0.5m),
            Price(Haiku, new DateOnly(2026, 1, 1), input: 0.5m, cacheWrite5m: 0m, cacheRead: 0m, output: 2.5m, longPrompt: true)));
        using var client = await SignedInAs(factory, "alice", FakeAuthRepository.AlicePassword);

        var res = await client.PostAsJsonAsync("/api/token-usage", Batch("session-1",
            Row("2026-06-01", Haiku, input: 1_000_000, output: 200_000),
            Row("2026-06-01", Haiku, input: 2_000_000, output: 400_000, longPrompt: true)));

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        // Standard: 1e6*0.1 + 2e5*0.5 = 0.20 USD. Long prompt: 2e6*0.5 + 4e5*2.5 = 2.00 USD.
        Assert.Equal([(false, 0.20m), (true, 2.00m)], _usage.Sessions.Select(s => (s.LongPrompt, s.CostUsd)).ToArray());
        var daily = Assert.Single(_usage.Daily);
        Assert.Equal((3_000_000L, 600_000L, 2.20m), (daily.TokensIn, daily.TokensOut, daily.CostUsd));
    }

    [Fact]
    public async Task UserIdInBody_IsIgnored_AndTheJwtUserIsStored()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);

        var body = new { userId = "carol", sessionId = "session-1", rows = new[] { Row("2026-06-01", Sonnet, input: 1_000_000) } };
        var res = await client.PostAsJsonAsync("/api/token-usage", body);

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal("alice", Assert.Single(_usage.Sessions).UserId);
    }

    [Fact]
    public async Task WithoutToken_Returns401_AndStoresNothing()
    {
        var res = await _anonymous.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-06-01", Sonnet, input: 1)));

        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
        Assert.Empty(_usage.Sessions);
    }

    [Fact]
    public async Task ModelWithNoPriceOnTheUsageDate_Returns400_NamingTheModel_AndStoresNothing()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);

        var res = await client.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-06-01", "claude-unknown-9", input: 1)));

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Contains("claude-unknown-9", await res.Content.ReadAsStringAsync());
        Assert.Empty(_usage.Sessions);
        Assert.Empty(_usage.Daily);
    }

    [Fact]
    public async Task EachUsageDate_IsPricedWithThePriceEffectiveThen()
    {
        using var factory = FactoryWith(new FakeModelPriceRepository(
            Price(Sonnet, new DateOnly(2026, 1, 1), input: 3m, cacheWrite5m: 0m, cacheRead: 0m, output: 0m),
            Price(Sonnet, new DateOnly(2026, 6, 1), input: 4m, cacheWrite5m: 0m, cacheRead: 0m, output: 0m)));
        using var client = await SignedInAs(factory, "alice", FakeAuthRepository.AlicePassword);

        await client.PostAsJsonAsync("/api/token-usage", Batch("session-a", Row("2026-05-31", Sonnet, input: 1_000_000)));
        var onEffectiveDay = await client.PostAsJsonAsync("/api/token-usage", Batch("session-b", Row("2026-06-01", Sonnet, input: 1_000_000)));

        Assert.Equal(4m, (await onEffectiveDay.Content.ReadFromJsonAsync<TokenUsageSubmitResponse>())!.TotalCostUsd);
        Assert.Equal([3m, 4m], _usage.Sessions.OrderBy(s => s.UsageDate).Select(s => s.CostUsd).ToArray());
    }

    [Fact]
    public async Task DailyRollup_EqualsTheSumOfTheSessionContributions()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);

        await client.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-06-01", Sonnet, input: 1_000_000, cacheWrite5m: 200_000, cacheRead: 5_000_000, output: 100_000)));
        await client.PostAsJsonAsync("/api/token-usage", Batch("session-2", Row("2026-06-01", Sonnet, input: 2_000_000, output: 100_000)));

        // Session 1: 6.75 USD (see above). Session 2: 2e6*3 + 1e5*15 = 7,500,000 -> 7.50 USD.
        // Daily tokens in = (1e6 + 2e5 + 5e6) + 2e6 = 8,200,000.
        var daily = Assert.Single(_usage.Daily);
        Assert.Equal(8_200_000, daily.TokensIn);
        Assert.Equal(200_000, daily.CacheWrite5mTokens);
        Assert.Equal(5_000_000, daily.CacheReadTokens);
        Assert.Equal(200_000, daily.TokensOut);
        Assert.Equal(14.25m, daily.CostUsd);
    }

    [Fact]
    public async Task FirstSubmission_AuditsTheInsertsOfSessionAndDailyRows()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);

        await client.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-06-01", Sonnet, input: 1_000_000)));

        Assert.Equal(
            [("Insert", "TokenUsageSession"), ("Insert", "TokenUsage")],
            _audit.Entries.Select(e => (e.Action, e.Table)).ToArray());
    }

    [Fact]
    public async Task SecondSessionOnSameDailyKey_AuditsTheSessionInsertAndTheDailyUpdate()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);
        await client.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-06-01", Sonnet, input: 1_000_000)));
        _audit.Entries.Clear();

        await client.PostAsJsonAsync("/api/token-usage", Batch("session-2", Row("2026-06-01", Sonnet, input: 1_000_000)));

        Assert.Equal(
            [("Insert", "TokenUsageSession"), ("Update", "TokenUsage")],
            _audit.Entries.Select(e => (e.Action, e.Table)).ToArray());
    }

    [Fact]
    public async Task NegativeCount_Returns400_NamingTheField_AndStoresNothing()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);

        var res = await client.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-06-01", Sonnet, cacheRead: -1)));

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Contains("CacheReadTokens", await res.Content.ReadAsStringAsync());
        Assert.Empty(_usage.Sessions);
        Assert.Empty(_usage.Daily);
    }

    [Fact]
    public async Task MissingSessionId_Returns400_NamingTheField_AndStoresNothing()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);

        var res = await client.PostAsJsonAsync("/api/token-usage", Batch("", Row("2026-06-01", Sonnet, input: 1)));

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Contains("SessionId", await res.Content.ReadAsStringAsync());
        Assert.Empty(_usage.Sessions);
        Assert.Empty(_usage.Daily);
    }

    [Fact]
    public async Task EmptyBatch_Returns400_AndStoresNothing()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);

        var res = await client.PostAsJsonAsync("/api/token-usage", Batch("session-1"));

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Contains("Rows", await res.Content.ReadAsStringAsync());
        Assert.Empty(_usage.Sessions);
        Assert.Empty(_usage.Daily);
    }

    [Fact]
    public async Task UsageDateMoreThan30DaysBeforeTaipeiToday_Returns400_AndStoresNothing()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);

        // Clock is 2026-06-15 12:00 Taipei, so the window starts 2026-05-16. 2026-05-15 is outside it.
        var res = await client.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-05-15", Sonnet, input: 1)));

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Contains("UsageDate", await res.Content.ReadAsStringAsync());
        Assert.Empty(_usage.Sessions);
        Assert.Empty(_usage.Daily);
    }

    [Fact]
    public async Task UsageDateAfterTaipeiTomorrow_Returns400_AndStoresNothing()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);

        // The window ends at Taipei tomorrow, 2026-06-16. 2026-06-17 is outside it.
        var res = await client.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-06-17", Sonnet, input: 1)));

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Contains("UsageDate", await res.Content.ReadAsStringAsync());
        Assert.Empty(_usage.Sessions);
        Assert.Empty(_usage.Daily);
    }

    [Fact]
    public async Task UsageDatesOnTheWindowEdges_TaipeiTodayMinus30AndTomorrow_AreAccepted()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);

        var res = await client.PostAsJsonAsync("/api/token-usage", Batch("session-1",
            Row("2026-05-16", Sonnet, input: 1),
            Row("2026-06-16", Sonnet, input: 1)));

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal(2, _usage.Sessions.Count);
    }

    [Fact]
    public async Task WindowIsAnchoredOnTaipeiDate_NotTheUtcDate()
    {
        // 2026-06-15 17:30 UTC is 2026-06-16 01:30 in Taipei. Taipei tomorrow is 2026-06-17, which a UTC-based window would reject.
        using var factory = FactoryWith(new FakeModelPriceRepository(
            Price(Sonnet, new DateOnly(2026, 1, 1), input: 3m, cacheWrite5m: 0m, cacheRead: 0m, output: 0m)),
            new DateTimeOffset(2026, 6, 15, 17, 30, 0, TimeSpan.Zero));
        using var client = await SignedInAs(factory, "alice", FakeAuthRepository.AlicePassword);

        var res = await client.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-06-17", Sonnet, input: 1)));

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
    }

    [Fact]
    public async Task BatchWithOneRowOutsideTheWindow_Returns400_AndWritesNoRowsOrAudit()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);

        var res = await client.PostAsJsonAsync("/api/token-usage", Batch("session-1",
            Row("2026-06-01", Sonnet, input: 1_000_000),
            Row("2026-07-01", Sonnet, input: 1_000_000)));

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Empty(_usage.Sessions);
        Assert.Empty(_usage.Daily);
        Assert.Empty(_audit.Entries);
    }

    [Fact]
    public async Task ResubmittingTheSameSession_ReplacesItsEarlierFigures_AndDoesNotDoubleCount()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);
        await client.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-06-01", Sonnet, input: 1_000_000)));

        var res = await client.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-06-01", Sonnet, input: 2_000_000)));

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        // Session 1 now contributes 2e6 * 3 = 6 USD only; the earlier 3 USD is removed, not added.
        Assert.Equal(6m, Assert.Single(_usage.Sessions).CostUsd);
        var daily = Assert.Single(_usage.Daily);
        Assert.Equal(2_000_000, daily.TokensIn);
        Assert.Equal(6m, daily.CostUsd);
    }

    [Fact]
    public async Task ResubmittingWithAModelRemoved_RemovesThatModelsDailyRow()
    {
        using var factory = FactoryWith(new FakeModelPriceRepository(
            Price(Sonnet, new DateOnly(2026, 1, 1), input: 3m, cacheWrite5m: 0m, cacheRead: 0m, output: 0m),
            Price(Haiku, new DateOnly(2026, 1, 1), input: 1m, cacheWrite5m: 0m, cacheRead: 0m, output: 0m)));
        using var client = await SignedInAs(factory, "alice", FakeAuthRepository.AlicePassword);
        await client.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-06-01", Sonnet, input: 1_000_000)));

        await client.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-06-01", Haiku, input: 1_000_000)));

        var daily = Assert.Single(_usage.Daily);
        Assert.Equal(Haiku, daily.Model);
        Assert.Equal(1m, daily.CostUsd);
    }

    [Fact]
    public async Task OneBatchWithTwoUsageDates_WritesTwoSetsOfDailyRows()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);

        var res = await client.PostAsJsonAsync("/api/token-usage", Batch("session-1",
            Row("2026-06-01", Sonnet, input: 1_000_000),
            Row("2026-06-02", Sonnet, input: 2_000_000)));

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal(2, _usage.Daily.Count);
        Assert.Equal(3m, _usage.Daily.Single(d => d.UsageDate == new DateOnly(2026, 6, 1)).CostUsd);
        Assert.Equal(6m, _usage.Daily.Single(d => d.UsageDate == new DateOnly(2026, 6, 2)).CostUsd);
    }

    [Fact]
    public async Task OneBatchWithSeveralModels_PricesAndRollsUpEachModelSeparately()
    {
        using var factory = FactoryWith(new FakeModelPriceRepository(
            Price(Sonnet, new DateOnly(2026, 1, 1), input: 3m, cacheWrite5m: 0m, cacheRead: 0m, output: 0m),
            Price(Haiku, new DateOnly(2026, 1, 1), input: 1m, cacheWrite5m: 0m, cacheRead: 0m, output: 0m)));
        using var client = await SignedInAs(factory, "alice", FakeAuthRepository.AlicePassword);

        var res = await client.PostAsJsonAsync("/api/token-usage", Batch("session-1",
            Row("2026-06-01", Sonnet, input: 1_000_000),
            Row("2026-06-01", Haiku, input: 4_000_000)));

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal(7m, (await res.Content.ReadFromJsonAsync<TokenUsageSubmitResponse>())!.TotalCostUsd);
        Assert.Equal(2, _usage.Daily.Count);
        Assert.Equal(3m, _usage.Daily.Single(d => d.Model == Sonnet).CostUsd);
        Assert.Equal(4m, _usage.Daily.Single(d => d.Model == Haiku).CostUsd);
    }

    [Fact]
    public async Task ResubmissionAuditsTheSessionDeleteAndInsertAndTheDailyUpdate()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);
        await client.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-06-01", Sonnet, input: 1_000_000)));
        _audit.Entries.Clear();

        await client.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-06-01", Sonnet, input: 2_000_000)));

        Assert.Equal(
            [("Delete", "TokenUsageSession"), ("Insert", "TokenUsageSession"), ("Update", "TokenUsage")],
            _audit.Entries.Select(e => (e.Action, e.Table)).ToArray());
    }

    [Fact]
    public async Task FailureMidTransaction_RollsBackTheWholeBatch_LeavingEarlierFiguresIntact()
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);
        await client.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-06-01", Sonnet, input: 1_000_000)));
        _audit.FailOnTable = "TokenUsage";

        // Session 2 adds to the same daily key; its daily update fails after its session row was written.
        var res = await client.PostAsJsonAsync("/api/token-usage", Batch("session-2", Row("2026-06-01", Sonnet, input: 1_000_000)));

        Assert.Equal(HttpStatusCode.InternalServerError, res.StatusCode);
        Assert.Equal("session-1", Assert.Single(_usage.Sessions).SessionId);
        Assert.Equal(3m, Assert.Single(_usage.Daily).CostUsd);
    }

    [Fact]
    public async Task SameSessionIdUnderTwoUsers_IsStoredIndependently()
    {
        using var alice = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);
        using var carol = await SignedInAs(_factory, "carol", "Carol#Test1");

        await alice.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-06-01", Sonnet, input: 1_000_000)));
        var res = await carol.PostAsJsonAsync("/api/token-usage", Batch("session-1", Row("2026-06-01", Sonnet, input: 2_000_000)));

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal(3m, _usage.Daily.Single(d => d.UserId == "alice").CostUsd);
        Assert.Equal(6m, _usage.Daily.Single(d => d.UserId == "carol").CostUsd);
    }

    [Theory]
    [InlineData("cms")]
    [InlineData("CMS")] // SQL Server's default collation ignores case...
    [InlineData("cms ")] // ...and trailing spaces, so these are the same key.
    public async Task DuplicateDateProjectModelAndLongPromptInOneBatch_Returns400_AndStoresNothing(string secondProject) =>
        await AssertRejected(Batch("session-1",
            Row("2026-06-01", Sonnet, input: 1), Row("2026-06-01", Sonnet, input: 2, project: secondProject)), "Rows[1]", "duplicate");

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task BlankProject_Returns400_NamingTheField(string project) =>
        await AssertRejected(Batch("session-1", Row("2026-06-01", Sonnet, input: 1, project: project)), "Rows[0].Project", "Project is required");

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task BlankModel_Returns400_NamingTheField(string model) =>
        await AssertRejected(Batch("session-1", Row("2026-06-01", model, input: 1)), "Rows[0].Model", "Model is required");

    [Theory]
    [InlineData("SessionId", 101, 1, 1)]
    [InlineData("Project", 1, 201, 1)]
    [InlineData("Model", 1, 1, 101)]
    public async Task ValueLongerThanItsColumn_Returns400_NamingTheField(string field, int sessionId, int project, int model) =>
        await AssertRejected(Batch(new string('s', sessionId),
            Row("2026-06-01", new string('m', model), input: 1, project: new string('p', project))), field, "at most");

    [Fact]
    public async Task ValuesAtTheColumnLengths_AreAccepted()
    {
        var model = new string('m', 100);
        using var factory = FactoryWith(new FakeModelPriceRepository(
            Price(model, new DateOnly(2026, 1, 1), input: 3m, cacheWrite5m: 0m, cacheRead: 0m, output: 0m)));
        using var client = await SignedInAs(factory, "alice", FakeAuthRepository.AlicePassword);

        var res = await client.PostAsJsonAsync("/api/token-usage",
            Batch(new string('s', 100), Row("2026-06-01", model, input: 1, project: new string('p', 200))));

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
    }

    [Fact]
    public async Task MissingUsageDate_Returns400_NamingTheField() =>
        await AssertRejected(Batch("session-1", new { project = "cms", model = Sonnet, inputTokens = 1 }), "UsageDate is required");

    [Fact]
    public async Task NullRow_Returns400() =>
        await AssertRejected(new { sessionId = "session-1", rows = new object?[] { null } }, "Rows[0]");

    private async Task AssertRejected(object batch, params string[] expectedInBody)
    {
        using var client = await SignedInAs(_factory, "alice", FakeAuthRepository.AlicePassword);

        var res = await client.PostAsJsonAsync("/api/token-usage", batch);

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        var body = await res.Content.ReadAsStringAsync();
        foreach (var expected in expectedInBody) Assert.Contains(expected, body);
        Assert.Empty(_usage.Sessions);
        Assert.Empty(_usage.Daily);
    }

    /// <summary>A factory with the fakes wired in, so no database is touched. Each factory gets its own fake state.
    /// The server clock defaults to 2026-06-15 12:00 Taipei so the date window is deterministic.</summary>
    private WebApplicationFactory<Program> FactoryWith(FakeModelPriceRepository prices, DateTimeOffset? utcNow = null) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s =>
            {
                s.Replace(ServiceDescriptor.Singleton<IAuthRepository>(new FakeAuthRepository()));
                s.Replace(ServiceDescriptor.Singleton<IModelPriceRepository>(prices));
                s.Replace(ServiceDescriptor.Singleton<ITokenUsageRepository>(_usage));
                s.Replace(ServiceDescriptor.Singleton<IRowAuditWriter>(_audit));
                s.Replace(ServiceDescriptor.Singleton<TimeProvider>(
                    new FakeTimeProvider(utcNow ?? new DateTimeOffset(2026, 6, 15, 4, 0, 0, TimeSpan.Zero))));
            }));

    private static async Task<HttpClient> SignedInAs(WebApplicationFactory<Program> factory, string userId, string password)
    {
        using var anonymous = factory.CreateClient();
        var client = factory.CreateClient();
        client.UseBearer(await TestAuth.LoginAsync(anonymous, userId, password));
        return client;
    }

    private static object Batch(string sessionId, params object[] rows) => new { sessionId, rows };

    private static object Row(string date, string model, long input = 0, long cacheWrite5m = 0, long cacheWrite1h = 0, long cacheRead = 0, long output = 0, string project = "cms", bool longPrompt = false) =>
        new { usageDate = date, project, model, longPrompt, inputTokens = input, cacheWrite5mTokens = cacheWrite5m, cacheWrite1hTokens = cacheWrite1h, cacheReadTokens = cacheRead, outputTokens = output };

    private static ModelPrice Price(string model, DateOnly effectiveFrom, decimal input, decimal cacheWrite5m, decimal cacheRead, decimal output, decimal cacheWrite1h = 0m, bool longPrompt = false) => new()
    {
        Model = model, EffectiveFrom = effectiveFrom, LongPrompt = longPrompt,
        InputUsdPerMTok = input, CacheWrite5mUsdPerMTok = cacheWrite5m, CacheWrite1hUsdPerMTok = cacheWrite1h, CacheReadUsdPerMTok = cacheRead, OutputUsdPerMTok = output,
    };
}
