namespace CMS.API.Models;

/// <summary>Outcome of looking up the price in effect for a model on a usage date.</summary>
public abstract record ModelPriceLookupResult;

/// <summary>A price row is effective on the usage date.</summary>
public sealed record ModelPriceFound(ModelPrice Price) : ModelPriceLookupResult;

/// <summary>No price row for the model is effective on the usage date ("查無單價").</summary>
public sealed record ModelPriceNotFound(string Model) : ModelPriceLookupResult;
