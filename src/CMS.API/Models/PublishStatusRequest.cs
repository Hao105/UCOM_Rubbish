using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>Write DTO for PublishStatus. Pkid is a tinyint without IDENTITY, so the caller supplies it.</summary>
public class PublishStatusRequest
{
    [Range(0, 255)]
    public int Pkid { get; set; }

    [Required, StringLength(50)]
    public string Description { get; set; } = "";

    public bool IsDraft { get; set; }
    public bool IsPublished { get; set; }
    public bool IsDiscontinued { get; set; }
}
