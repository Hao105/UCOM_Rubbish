using CMS.API.Models;
using CMS.API.Services;

namespace CMS.API.Tests;

public class ModelPriceLookupTests
{
    private const string Sonnet = "claude-sonnet-4";

    [Fact]
    public async Task OnTheEffectiveDay_AppliesTheNewPrice_AndTheDayBeforeKeepsTheOldOne()
    {
        var lookup = new ModelPriceLookup(new FakeModelPriceRepository(
            Price(Sonnet, new DateOnly(2026, 1, 1), input: 3m),
            Price(Sonnet, new DateOnly(2026, 6, 1), input: 4m)));

        var onDay = await lookup.FindAsync(Sonnet, new DateOnly(2026, 6, 1));
        var dayBefore = await lookup.FindAsync(Sonnet, new DateOnly(2026, 5, 31));

        Assert.Equal(4m, Assert.IsType<ModelPriceFound>(onDay).Price.InputUsdPerMTok);
        Assert.Equal(3m, Assert.IsType<ModelPriceFound>(dayBefore).Price.InputUsdPerMTok);
    }

    [Fact]
    public async Task MultiplePriceChanges_EachUsageDateGetsThePriceEffectiveThen()
    {
        var lookup = new ModelPriceLookup(new FakeModelPriceRepository(
            Price(Sonnet, new DateOnly(2026, 1, 1), input: 3m),
            Price(Sonnet, new DateOnly(2026, 4, 1), input: 2.5m),
            Price(Sonnet, new DateOnly(2026, 9, 15), input: 5m)));

        Assert.Equal(3m, Input(await lookup.FindAsync(Sonnet, new DateOnly(2026, 3, 31))));
        Assert.Equal(2.5m, Input(await lookup.FindAsync(Sonnet, new DateOnly(2026, 4, 1))));
        Assert.Equal(2.5m, Input(await lookup.FindAsync(Sonnet, new DateOnly(2026, 9, 14))));
        Assert.Equal(5m, Input(await lookup.FindAsync(Sonnet, new DateOnly(2026, 9, 15))));
        Assert.Equal(5m, Input(await lookup.FindAsync(Sonnet, new DateOnly(2027, 2, 1))));
    }

    [Fact]
    public async Task UnknownModel_ReturnsNoPriceNamingTheModel()
    {
        var lookup = new ModelPriceLookup(new FakeModelPriceRepository(
            Price(Sonnet, new DateOnly(2026, 1, 1), input: 3m)));

        var result = await lookup.FindAsync("claude-unknown-9", new DateOnly(2026, 6, 1));

        Assert.Equal("claude-unknown-9", Assert.IsType<ModelPriceNotFound>(result).Model);
    }

    [Fact]
    public async Task DateBeforeFirstPrice_ReturnsNoPriceNamingTheModel()
    {
        var lookup = new ModelPriceLookup(new FakeModelPriceRepository(
            Price(Sonnet, new DateOnly(2026, 1, 1), input: 3m)));

        var result = await lookup.FindAsync(Sonnet, new DateOnly(2025, 12, 31));

        Assert.Equal(Sonnet, Assert.IsType<ModelPriceNotFound>(result).Model);
    }

    private static decimal Input(ModelPriceLookupResult result) =>
        Assert.IsType<ModelPriceFound>(result).Price.InputUsdPerMTok;

    private static ModelPrice Price(string model, DateOnly effectiveFrom, decimal input) => new()
    {
        Model = model,
        EffectiveFrom = effectiveFrom,
        InputUsdPerMTok = input,
        CacheWrite5mUsdPerMTok = 0m,
        CacheWrite1hUsdPerMTok = 0m,
        CacheReadUsdPerMTok = 0m,
        OutputUsdPerMTok = 0m,
    };
}
