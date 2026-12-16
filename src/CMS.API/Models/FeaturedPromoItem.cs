namespace CMS.API.Models;

/// <summary>Response model for FeaturedPromoItem (上稿作業). Joins TrainingCenter and Promotion2.</summary>
public class FeaturedPromoItem
{
    public int Pkid { get; set; }
    public DateOnly ScheduleOn { get; set; }
    public short TrainingCenterPkid { get; set; }
    // Topic must stay the first string property: RowAudit ActionDesc uses the first string property.
    public string Topic { get; set; } = "";
    public string TrainingCenterName { get; set; } = "";
    public byte Slot { get; set; }
    public int PromotionPkid { get; set; }
    public string PromoCode { get; set; } = "";
    public string Description { get; set; } = "";
}

/// <summary>Result of a PromoCode lookup against Promotion2.</summary>
public class PromotionLookup
{
    public int Pkid { get; set; }
    public string PromoCode { get; set; } = "";
    public string Topic { get; set; } = "";
}

/// <summary>Slim lookup item for the TrainingCenter tabs / dropdown.</summary>
public class TrainingCenterLookup
{
    public short Pkid { get; set; }
    public string Name { get; set; } = "";
}
