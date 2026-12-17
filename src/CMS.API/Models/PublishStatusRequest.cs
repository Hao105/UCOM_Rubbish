using System.Text.Json.Serialization;
using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>Write DTO for PublishStatus. Pkid is a tinyint without IDENTITY, so the caller supplies it.</summary>
public class PublishStatusRequest
{
    [Range(0, 255)]
    public int Pkid { get; set; }

    [Required, StringLength(50)]
    public string Description { get; set; } = "";

    [JsonRequired]
    public bool IsDraft { get; set; }
    [JsonRequired]
    public bool IsPublished { get; set; }
    [JsonRequired]
    public bool IsDiscontinued { get; set; }
}
