using System.Text.Json.Serialization;
using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>Create/update body for the Menu editor. Pkid is the route id on update and ignored on create.</summary>
public class MenuItemRequest
{
    public int Pkid { get; set; }

    public int? ParentId { get; set; }

    [Required, StringLength(100)]
    public string LabelEn { get; set; } = "";

    [Required, StringLength(100)]
    public string LabelZh { get; set; } = "";

    [StringLength(200)]
    public string? Route { get; set; }

    [StringLength(100)]
    public string? Icon { get; set; }

    [JsonRequired]
    public int SortOrder { get; set; }

    public bool IsActive { get; set; } = true;
}
