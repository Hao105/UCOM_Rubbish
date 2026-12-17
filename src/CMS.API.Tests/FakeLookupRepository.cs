using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>In-memory lookups. Only the lists a test seeds are non-empty, so no database is ever reached.</summary>
public class FakeLookupRepository : ILookupRepository
{
    public List<LookupItem> PublishStatuses { get; } = [];

    public Task<IEnumerable<UserLookup>> GetAppUsersAsync() => Task.FromResult(Enumerable.Empty<UserLookup>());
    public Task<IEnumerable<LookupItem>> GetPublishStatusesAsync() => Task.FromResult<IEnumerable<LookupItem>>(PublishStatuses);
    public Task<IEnumerable<LookupItem>> GetPartnersAsync() => Task.FromResult(Enumerable.Empty<LookupItem>());
    public Task<IEnumerable<LookupItem>> GetCourseGroupsAsync() => Task.FromResult(Enumerable.Empty<LookupItem>());
    public Task<IEnumerable<LookupItem>> GetJobCategoriesAsync() => Task.FromResult(Enumerable.Empty<LookupItem>());
    public Task<IEnumerable<CourseLookup>> GetCoursesAsync() => Task.FromResult(Enumerable.Empty<CourseLookup>());
    public Task<IEnumerable<TrainingCenterLookup>> GetTrainingCentersAsync() => Task.FromResult(Enumerable.Empty<TrainingCenterLookup>());
}
