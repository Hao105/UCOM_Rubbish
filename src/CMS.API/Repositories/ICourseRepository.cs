using CMS.API.Models;

namespace CMS.API.Repositories;

public enum CourseDeleteResult
{
    Deleted,
    NotFound,
    /// <summary>Still referenced by a child table (e.g. CourseFAQ) with no cascade.</summary>
    InUse,
}

public interface ICourseRepository
{
    Task<IEnumerable<Course>> GetAllAsync();
    Task<IEnumerable<Course>> QueryAsync(CourseQuery query);
    /// <summary>Includes the n-n lists.</summary>
    Task<Course?> GetByIdAsync(int pkid);
    Task<bool> ExistsAsync(int pkid);
    /// <returns>The new IDENTITY pkid.</returns>
    Task<int> CreateAsync(CourseRequest request);
    /// <returns>false when no row with the given pkid exists.</returns>
    Task<bool> UpdateAsync(CourseRequest request);
    Task<CourseDeleteResult> DeleteAsync(int pkid);
}
