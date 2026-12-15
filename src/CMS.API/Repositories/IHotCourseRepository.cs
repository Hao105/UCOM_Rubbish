using CMS.API.Models;

namespace CMS.API.Repositories;

/// <summary>Thrown when Course_pkid does not reference an existing course (SQL 547 on insert/update).</summary>
public class CourseNotFoundException(string message) : Exception(message);

public interface IHotCourseRepository
{
    Task<IEnumerable<HotCourse>> GetAllAsync();
    Task<IEnumerable<HotCourse>> QueryAsync(HotCourseQuery query);
    Task<HotCourse?> GetByIdAsync(int pkid);
    /// <returns>The new IDENTITY pkid.</returns>
    /// <exception cref="CourseNotFoundException">CoursePkid does not exist.</exception>
    Task<int> CreateAsync(HotCourseRequest request);
    /// <returns>false when no row with the given pkid exists.</returns>
    /// <exception cref="CourseNotFoundException">CoursePkid does not exist.</exception>
    Task<bool> UpdateAsync(HotCourseRequest request);
    Task<bool> DeleteAsync(int pkid);
}
