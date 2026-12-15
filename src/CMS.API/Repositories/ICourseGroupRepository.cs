using CMS.API.Models;

namespace CMS.API.Repositories;

public enum CourseGroupDeleteResult
{
    Deleted,
    NotFound,
    /// <summary>Still used by Course (would cascade-delete courses) or PartnerCourseGroup.</summary>
    InUse,
}

public interface ICourseGroupRepository
{
    Task<IEnumerable<CourseGroup>> GetAllAsync();
    Task<IEnumerable<CourseGroup>> QueryAsync(CourseGroupQuery query);
    Task<CourseGroup?> GetByIdAsync(short pkid);
    /// <returns>The new IDENTITY pkid.</returns>
    Task<short> CreateAsync(CourseGroupRequest request);
    /// <returns>false when no row with the given pkid exists.</returns>
    Task<bool> UpdateAsync(CourseGroupRequest request);
    Task<CourseGroupDeleteResult> DeleteAsync(short pkid);
}
