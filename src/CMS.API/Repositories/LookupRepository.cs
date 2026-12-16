using CMS.API.Data;
using CMS.API.Models;
using Dapper;

namespace CMS.API.Repositories;

public interface ILookupRepository
{
    Task<IEnumerable<UserLookup>> GetAppUsersAsync();
    Task<IEnumerable<LookupItem>> GetPublishStatusesAsync();
    Task<IEnumerable<LookupItem>> GetPartnersAsync();
    Task<IEnumerable<LookupItem>> GetCourseGroupsAsync();
    Task<IEnumerable<LookupItem>> GetJobCategoriesAsync();
    Task<IEnumerable<CourseLookup>> GetCoursesAsync();
    Task<IEnumerable<TrainingCenterLookup>> GetTrainingCentersAsync();
}

public class LookupRepository(IDbConnectionFactory db) : ILookupRepository
{
    public async Task<IEnumerable<UserLookup>> GetAppUsersAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<UserLookup>(
            "SELECT UserId, UserName FROM AppUser ORDER BY UserName");
    }

    public async Task<IEnumerable<LookupItem>> GetPublishStatusesAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<LookupItem>(
            "SELECT pkid AS Pkid, Description AS Label FROM PublishStatus ORDER BY pkid");
    }

    public async Task<IEnumerable<LookupItem>> GetPartnersAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<LookupItem>(
            "SELECT pkid AS Pkid, Name AS Label FROM Partner ORDER BY DisplayOrder, pkid");
    }

    public async Task<IEnumerable<LookupItem>> GetCourseGroupsAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<LookupItem>(
            "SELECT pkid AS Pkid, Description AS Label FROM CourseGroup ORDER BY pkid");
    }

    public async Task<IEnumerable<LookupItem>> GetJobCategoriesAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<LookupItem>(
            "SELECT pkid AS Pkid, Description AS Label FROM JobCategory ORDER BY pkid");
    }

    public async Task<IEnumerable<CourseLookup>> GetCoursesAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<CourseLookup>(
            "SELECT pkid AS Pkid, CourseId + ' ' + Title AS Label FROM Course ORDER BY CourseId");
    }

    public async Task<IEnumerable<TrainingCenterLookup>> GetTrainingCentersAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<TrainingCenterLookup>(
            "SELECT pkid, Name FROM TrainingCenter ORDER BY DisplayOrder, pkid");
    }
}
