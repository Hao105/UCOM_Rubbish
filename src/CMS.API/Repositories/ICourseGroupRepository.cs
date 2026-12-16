using CMS.API.Models;

namespace CMS.API.Repositories;

public interface ICourseGroupRepository
{
    Task<IEnumerable<CourseGroup>> GetAllAsync();
    Task<IEnumerable<CourseGroup>> QueryAsync(CourseGroupQuery query);
    Task<CourseGroup?> GetByIdAsync(int pkid);
    Task<int> CreateAsync(CourseGroupRequest request);
    /// <returns>false when no row with the given pkid exists.</returns>
    Task<bool> UpdateAsync(CourseGroupRequest request);
    /// <returns>false when no row with the given pkid exists.</returns>
    Task<bool> DeleteAsync(int pkid);
}
