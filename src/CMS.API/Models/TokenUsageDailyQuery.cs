namespace CMS.API.Models;

/// <summary>Filters for the admin query over the daily TokenUsage rollup. An unset (null or blank) filter is not applied.</summary>
public class TokenUsageDailyQuery
{
    /// <summary>Exact match on UserId.</summary>
    public string? UserId { get; set; }

    /// <summary>Inclusive lower bound on UsageDate.</summary>
    public DateOnly? UsageDateFrom { get; set; }

    /// <summary>Inclusive upper bound on UsageDate.</summary>
    public DateOnly? UsageDateTo { get; set; }

    /// <summary>Exact match on Project.</summary>
    public string? Project { get; set; }

    /// <summary>Exact match on Model.</summary>
    public string? Model { get; set; }
}
