using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using CMS.API.Services;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class TokenUsageQueryTests : IDisposable
{
    private const string Sonnet = "claude-sonnet-4";
    private const string Haiku = "claude-haiku-4";

    private readonly FakeRowAuditWriter _audit = new();
    private readonly FakeTokenUsageRepository _usage;
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _nonAdmin;
    private readonly HttpClient _adminClient;

    public TokenUsageQueryTests()
    {
        _usage = new FakeTokenUsageRepository(_audit);
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s =>
            {
                s.Replace(ServiceDescriptor.Singleton<IAuthRepository>(new FakeAuthRepository()));
                s.Replace(ServiceDescriptor.Singleton<IModelPriceRepository>(new FakeModelPriceRepository(
                    new ModelPrice
                    {
                        Model = Sonnet, EffectiveFrom = new DateOnly(2026, 1, 1),
                        InputUsdPerMTok = 3m, CacheWrite5mUsdPerMTok = 3.75m, CacheWrite1hUsdPerMTok = 6m, CacheReadUsdPerMTok = 0.30m, OutputUsdPerMTok = 15m,
                    },
                    new ModelPrice
                    {
                        Model = Haiku, EffectiveFrom = new DateOnly(2026, 1, 1),
                        InputUsdPerMTok = 1m, CacheWrite5mUsdPerMTok = 1.25m, CacheWrite1hUsdPerMTok = 2m, CacheReadUsdPerMTok = 0.10m, OutputUsdPerMTok = 5m,
                    })));
                s.Replace(ServiceDescriptor.Singleton<ITokenUsageRepository>(_usage));
                s.Replace(ServiceDescriptor.Singleton<IRowAuditWriter>(_audit));
                // Fixed server clock (2026-06-15 12:00 Taipei) so the usage date window is deterministic.
                s.Replace(ServiceDescriptor.Singleton<TimeProvider>(new FakeTimeProvider(new DateTimeOffset(2026, 6, 15, 4, 0, 0, TimeSpan.Zero))));
            }));

        // carol is active with no roles, so she is a signed-in non-admin.
        _nonAdmin = _factory.CreateClient();
        _nonAdmin.UseBearer(TestAuth.LoginAsync(_factory.CreateClient(), "carol", "Carol#Test1").GetAwaiter().GetResult());

        // alice has the Admin role.
        _adminClient = _factory.CreateClient();
        _adminClient.UseBearer(TestAuth.LoginAsync(_factory.CreateClient(), "alice", FakeAuthRepository.AlicePassword).GetAwaiter().GetResult());
    }

    public void Dispose()
    {
        _adminClient.Dispose();
        _nonAdmin.Dispose();
        _factory.Dispose();
    }

    [Fact]
    public async Task NonAdmin_IsForbidden()
    {
        var res = await _nonAdmin.PostAsJsonAsync("/api/token-usage/query", new { });

        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task NoFilters_ReturnsEveryDailyRow_WithAllFields()
    {
        // alice 2026-06-01 cms: tokensIn = 1e6 + 2e5 + 5e6 = 6,200,000; cost = 1e6*3 + 1.5e5*3.75 + 5e4*6 + 5e6*0.30 + 1e5*15 = 6.8625 USD.
        await SubmitAs("alice", AlicePassword, "s1", Row("2026-06-01", "cms", input: 1_000_000, cacheWrite5m: 150_000, cacheWrite1h: 50_000, cacheRead: 5_000_000, output: 100_000));
        await SubmitAs("alice", AlicePassword, "s2", Row("2026-06-02", "portal", input: 1_000_000));
        await SubmitAs("carol", "Carol#Test1", "s3", Row("2026-06-03", "cms", input: 1_000_000));

        var rows = await Query(new { });

        Assert.Equal(3, rows.Count);
        var first = rows[0];
        Assert.Equal("alice", first.UserId);
        Assert.Equal(new DateOnly(2026, 6, 1), first.UsageDate);
        Assert.Equal("cms", first.Project);
        Assert.Equal(Sonnet, first.Model);
        Assert.Equal(6_200_000, first.TokensIn);
        Assert.Equal(150_000, first.CacheWrite5mTokens);
        Assert.Equal(50_000, first.CacheWrite1hTokens);
        Assert.Equal(5_000_000, first.CacheReadTokens);
        Assert.Equal(100_000, first.TokensOut);
        Assert.Equal(6.8625m, first.CostUsd);
    }

    [Fact]
    public async Task UserFilter_ReturnsOnlyThatUsersRows()
    {
        await SeedThreeRows();

        var rows = await Query(new { userId = "carol" });

        Assert.Equal("carol", Assert.Single(rows).UserId);
    }

    [Fact]
    public async Task DateRange_IsInclusiveOnBothEnds()
    {
        await SeedThreeRows(); // dates 06-01 (alice cms), 06-02 (alice portal), 06-03 (carol cms)

        var rows = await Query(new { usageDateFrom = "2026-06-02", usageDateTo = "2026-06-03" });

        Assert.Equal([new DateOnly(2026, 6, 2), new DateOnly(2026, 6, 3)], rows.Select(r => r.UsageDate).ToArray());
    }

    [Fact]
    public async Task ProjectFilter_ReturnsOnlyThatProjectsRows()
    {
        await SeedThreeRows();

        var rows = await Query(new { project = "portal" });

        Assert.Equal("portal", Assert.Single(rows).Project);
    }

    [Fact]
    public async Task BlankFilters_AreNotApplied()
    {
        await SeedThreeRows();

        var rows = await Query(new { userId = "", project = "  ", model = "  " });

        Assert.Equal(3, rows.Count);
    }

    [Fact]
    public async Task ModelFilter_ReturnsOnlyThatModelsRows()
    {
        await SeedThreeRows();
        await SubmitAs("alice", AlicePassword, "s4", Row("2026-06-04", "cms", model: Haiku, input: 1_000_000));

        var rows = await Query(new { model = Haiku });

        Assert.Equal(Haiku, Assert.Single(rows).Model);
    }

    [Fact]
    public async Task ModelFilter_NoMatch_ReturnsEmpty()
    {
        await SeedThreeRows();

        var rows = await Query(new { model = Haiku });

        Assert.Empty(rows);
    }

    [Fact]
    public async Task ModelFilter_IsCombinedWithOtherFilters()
    {
        await SeedThreeRows();
        await SubmitAs("alice", AlicePassword, "s4", Row("2026-06-04", "cms", model: Haiku, input: 1_000_000));
        await SubmitAs("alice", AlicePassword, "s5", Row("2026-06-05", "portal", model: Haiku, input: 1_000_000));

        var rows = await Query(new { model = Haiku, project = "cms" });

        Assert.Equal(new DateOnly(2026, 6, 4), Assert.Single(rows).UsageDate);
    }

    [Fact]
    public async Task ModelFilter_IsForbiddenForNonAdmin()
    {
        var res = await _nonAdmin.PostAsJsonAsync("/api/token-usage/query", new { model = Haiku });

        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    private const string AlicePassword = FakeAuthRepository.AlicePassword;

    private async Task SeedThreeRows()
    {
        await SubmitAs("alice", AlicePassword, "s1", Row("2026-06-01", "cms", input: 1_000_000));
        await SubmitAs("alice", AlicePassword, "s2", Row("2026-06-02", "portal", input: 1_000_000));
        await SubmitAs("carol", "Carol#Test1", "s3", Row("2026-06-03", "cms", input: 1_000_000));
    }

    private async Task SubmitAs(string userId, string password, string sessionId, object row)
    {
        using var client = _factory.CreateClient();
        client.UseBearer(await TestAuth.LoginAsync(_factory.CreateClient(), userId, password));
        var res = await client.PostAsJsonAsync("/api/token-usage", new { sessionId, rows = new[] { row } });
        res.EnsureSuccessStatusCode();
    }

    private async Task<List<TokenUsageDailyRow>> Query(object filter)
    {
        var res = await _adminClient.PostAsJsonAsync("/api/token-usage/query", filter);
        res.EnsureSuccessStatusCode();
        return (await res.Content.ReadFromJsonAsync<List<TokenUsageDailyRow>>())!;
    }

    private static object Row(string date, string project, string model = Sonnet, long input = 0, long cacheWrite5m = 0, long cacheWrite1h = 0, long cacheRead = 0, long output = 0) =>
        new { usageDate = date, project, model, inputTokens = input, cacheWrite5mTokens = cacheWrite5m, cacheWrite1hTokens = cacheWrite1h, cacheReadTokens = cacheRead, outputTokens = output };
}
