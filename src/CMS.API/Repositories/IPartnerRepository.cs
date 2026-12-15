using CMS.API.Models;

namespace CMS.API.Repositories;

public enum PartnerDeleteResult
{
    Deleted,
    NotFound,
    /// <summary>Referenced by Course, Certification, PartnerCourseGroup or Promotion2 (FK violation).</summary>
    InUse,
}

public interface IPartnerRepository
{
    Task<IEnumerable<Partner>> GetAllAsync();
    Task<IEnumerable<Partner>> QueryAsync(PartnerQuery query);
    Task<Partner?> GetByIdAsync(short pkid);
    /// <returns>The new IDENTITY pkid.</returns>
    Task<short> CreateAsync(PartnerRequest request);
    /// <returns>false when no row with the given pkid exists.</returns>
    Task<bool> UpdateAsync(PartnerRequest request);
    Task<PartnerDeleteResult> DeleteAsync(short pkid);
}
