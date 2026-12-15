using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>Write DTO for PublishStatus. pkid is supplied by the caller (not IDENTITY).</summary>
public class PublishStatusRequest
{
    [Required]
    public byte Pkid { get; set; }

    [Required, StringLength(50)]
    public string Description { get; set; } = "";

    public bool IsDraft { get; set; }
    public bool IsPublished { get; set; }
    public bool IsDiscontinued { get; set; }
}
