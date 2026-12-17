using CMS.API.Models;
using CMS.API.Services;

namespace CMS.API.Tests;

public class ModelPriceLookupTests
{
    private const string Sonnet = "claude-sonnet-4";
    private const string Haiku = "claude-haiku-4";

    [Fact]
    public async Task OnTheEffectiveDay_AppliesTheNewPrice_AndTheDayBeforeKeepsTheOldOne()
    {
        var lookup = new ModelPriceLookup(new FakeModelPriceRepository(
            Price(Sonnet, new DateOnly(2026, 1, 1), input: 3m),
            Price(Sonnet, new DateOnly(2026, 6, 1), input: 4m)));

        var onDay = await lookup.FindAsync(Sonnet, new DateOnly(2026, 6, 1), longPrompt: false);
        var dayBefore = await lookup.FindAsync(Sonnet, new DateOnly(2026, 5, 31), longPrompt: false);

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

        Assert.Equal(3m, Input(await lookup.FindAsync(Sonnet, new DateOnly(2026, 3, 31), longPrompt: false)));
        Assert.Equal(2.5m, Input(await lookup.FindAsync(Sonnet, new DateOnly(2026, 4, 1), longPrompt: false)));
        Assert.Equal(2.5m, Input(await lookup.FindAsync(Sonnet, new DateOnly(2026, 9, 14), longPrompt: false)));
        Assert.Equal(5m, Input(await lookup.FindAsync(Sonnet, new DateOnly(2026, 9, 15), longPrompt: false)));
        Assert.Equal(5m, Input(await lookup.FindAsync(Sonnet, new DateOnly(2027, 2, 1), longPrompt: false)));
    }

    [Fact]
    public async Task UnknownModel_ReturnsNoPriceNamingTheModel()
    {
        var lookup = new ModelPriceLookup(new FakeModelPriceRepository(
            Price(Sonnet, new DateOnly(2026, 1, 1), input: 3m)));

        var result = await lookup.FindAsync("claude-unknown-9", new DateOnly(2026, 6, 1), longPrompt: false);

        Assert.Equal("claude-unknown-9", Assert.IsType<ModelPriceNotFound>(result).Model);
    }

    [Fact]
    public async Task DateBeforeFirstPrice_ReturnsNoPriceNamingTheModel()
    {
        var lookup = new ModelPriceLookup(new FakeModelPriceRepository(
            Price(Sonnet, new DateOnly(2026, 1, 1), input: 3m)));

        var result = await lookup.FindAsync(Sonnet, new DateOnly(2025, 12, 31), longPrompt: false);

        Assert.Equal(Sonnet, Assert.IsType<ModelPriceNotFound>(result).Model);
    }

    [Fact]
    public async Task LongPrompt_UsesTheLongPromptPriceOfTheEffectiveDate_AndStandardUsageIgnoresIt()
    {
        var lookup = new ModelPriceLookup(new FakeModelPriceRepository(
            Price(Haiku, new DateOnly(2026, 1, 1), input: 0.1m),
            Price(Haiku, new DateOnly(2026, 1, 1), input: 0.5m, longPrompt: true)));

        Assert.Equal(0.5m, Input(await lookup.FindAsync(Haiku, new DateOnly(2026, 6, 1), longPrompt: true)));
        Assert.Equal(0.1m, Input(await lookup.FindAsync(Haiku, new DateOnly(2026, 6, 1), longPrompt: false)));
    }

    [Fact]
    public async Task LongPrompt_WithoutALongPromptPriceOnTheEffectiveDate_UsesTheStandardPrice()
    {
        // The June price change dropped the long-prompt price, so January's no longer applies.
        var lookup = new ModelPriceLookup(new FakeModelPriceRepository(
            Price(Haiku, new DateOnly(2026, 1, 1), input: 0.1m),
            Price(Haiku, new DateOnly(2026, 1, 1), input: 0.5m, longPrompt: true),
            Price(Haiku, new DateOnly(2026, 6, 1), input: 0.2m)));

        Assert.Equal(0.5m, Input(await lookup.FindAsync(Haiku, new DateOnly(2026, 5, 31), longPrompt: true)));
        Assert.Equal(0.2m, Input(await lookup.FindAsync(Haiku, new DateOnly(2026, 6, 1), longPrompt: true)));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task ALongPromptPriceAlone_IsNotAPriceForTheModel(bool longPrompt)
    {
        var lookup = new ModelPriceLookup(new FakeModelPriceRepository(
            Price(Haiku, new DateOnly(2026, 1, 1), input: 0.5m, longPrompt: true)));

        Assert.IsType<ModelPriceNotFound>(await lookup.FindAsync(Haiku, new DateOnly(2026, 6, 1), longPrompt));
    }

    private static decimal Input(ModelPriceLookupResult result) =>
        Assert.IsType<ModelPriceFound>(result).Price.InputUsdPerMTok;

    private static ModelPrice Price(string model, DateOnly effectiveFrom, decimal input, bool longPrompt = false) => new()
    {
        Model = model,
        EffectiveFrom = effectiveFrom,
        LongPrompt = longPrompt,
        InputUsdPerMTok = input,
        CacheWrite5mUsdPerMTok = 0m,
        CacheWrite1hUsdPerMTok = 0m,
        CacheReadUsdPerMTok = 0m,
        OutputUsdPerMTok = 0m,
    };
}
