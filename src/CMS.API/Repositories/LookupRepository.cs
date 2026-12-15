using CMS.API.Data;
using CMS.API.Models;
using Dapper;

namespace CMS.API.Repositories;

public interface ILookupRepository
{
    Task<IEnumerable<UserLookup>> GetAppUsersAsync();
    Task<IEnumerable<RoleLookup>> GetAppRolesAsync();
    Task<IEnumerable<PublishStatusLookup>> GetPublishStatusesAsync();
    Task<IEnumerable<PartnerLookup>> GetPartnersAsync();
    Task<IEnumerable<CourseGroupLookup>> GetCourseGroupsAsync();
    Task<IEnumerable<CourseLookup>> GetCoursesAsync();
    Task<IEnumerable<CertificationLookup>> GetCertificationsAsync();
    Task<IEnumerable<JobCategoryLookup>> GetJobCategoriesAsync();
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

    public async Task<IEnumerable<RoleLookup>> GetAppRolesAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<RoleLookup>(
            "SELECT pkid, RoleId, RoleName FROM AppRole ORDER BY RoleId");
    }

    public async Task<IEnumerable<PublishStatusLookup>> GetPublishStatusesAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<PublishStatusLookup>(
            "SELECT pkid, Description FROM PublishStatus ORDER BY pkid");
    }

    public async Task<IEnumerable<PartnerLookup>> GetPartnersAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<PartnerLookup>(
            "SELECT pkid, Name FROM Partner ORDER BY DisplayOrder, pkid");
    }

    public async Task<IEnumerable<CourseGroupLookup>> GetCourseGroupsAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<CourseGroupLookup>(
            "SELECT pkid, Description FROM CourseGroup ORDER BY pkid");
    }

    public async Task<IEnumerable<CourseLookup>> GetCoursesAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<CourseLookup>(
            "SELECT pkid AS Pkid, CourseId + ' ' + Title AS Label FROM Course ORDER BY CourseId");
    }

    public async Task<IEnumerable<CertificationLookup>> GetCertificationsAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<CertificationLookup>("""
            SELECT cert.pkid AS Pkid, RTRIM(ISNULL(cert.Title, '')) + ' (' + p.Name + ')' AS Label
            FROM Certification cert
            JOIN Partner p ON p.pkid = cert.Partner_pkid
            ORDER BY cert.Partner_pkid, cert.Title
            """);
    }

    public async Task<IEnumerable<JobCategoryLookup>> GetJobCategoriesAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<JobCategoryLookup>(
            "SELECT pkid AS Pkid, Description FROM JobCategory ORDER BY pkid");
    }

    public async Task<IEnumerable<TrainingCenterLookup>> GetTrainingCentersAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<TrainingCenterLookup>(
            "SELECT pkid, Name FROM TrainingCenter ORDER BY DisplayOrder, pkid");
    }
}
