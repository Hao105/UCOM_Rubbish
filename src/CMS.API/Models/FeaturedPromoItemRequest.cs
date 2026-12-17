using System.Text.Json.Serialization;
using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>Write DTO for FeaturedPromoItem. pkid is IDENTITY: ignored on create, required on update.</summary>
public class FeaturedPromoItemRequest
{
    public int Pkid { get; set; }

    [Required]
    public DateOnly? ScheduleOn { get; set; }

    [Required, Range(1, short.MaxValue)]
    public short TrainingCenterPkid { get; set; }

    /// <summary>Slot 1–3 within one (ScheduleOn, TrainingCenter) pair.</summary>
    [Required, Range(1, 3)]
    public byte Slot { get; set; }

    /// <summary>Promotion2.pkid, obtained through the PromoCode lookup.</summary>
    [Required, Range(1, int.MaxValue)]
    public int PromotionPkid { get; set; }

    [Required, StringLength(100)]
    public string Topic { get; set; } = "";

    [Required, StringLength(300)]
    public string Description { get; set; } = "";
}
