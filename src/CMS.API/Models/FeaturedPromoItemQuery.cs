namespace CMS.API.Models;

/// <summary>Search DTO for FeaturedPromoItem.</summary>
public class FeaturedPromoItemQuery
{
    /// <summary>TrainingCenter tab. Null = all centers.</summary>
    public short? TrainingCenterPkid { get; set; }

    /// <summary>Any date inside the wanted week. Null = no date filter.</summary>
    public DateOnly? WeekOf { get; set; }

    /// <summary>Monday of the week that contains <see cref="WeekOf"/>.</summary>
    public DateOnly? WeekStart => WeekOf is { } d ? d.AddDays(-(((int)d.DayOfWeek + 6) % 7)) : null;

    /// <summary>Sunday of the same week (Monday + 6 days).</summary>
    public DateOnly? WeekEnd => WeekStart?.AddDays(6);
}
