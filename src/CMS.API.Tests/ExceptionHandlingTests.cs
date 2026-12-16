using System.Net;
using System.Net.Http.Json;
using CMS.API.Middleware;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class ExceptionHandlingTests : IDisposable
{
    private const string LeakyMessage = "Invalid object name 'CourseGroup'. SELECT secret FROM dbo.Vault";
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _anonymous;
    private readonly HttpClient _client;

    public ExceptionHandlingTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s =>
            {
                s.Replace(ServiceDescriptor.Singleton<ICourseGroupRepository>(new ThrowingCourseGroupRepository()));
                s.Replace(ServiceDescriptor.Scoped<IAuthRepository>(_ => new FakeAuthRepository()));
            }));
        _anonymous = _factory.CreateClient();
        var token = TestAuth.LoginAsync(_anonymous, "alice", FakeAuthRepository.AlicePassword).GetAwaiter().GetResult();
        _client = _factory.CreateClient();
        _client.UseBearer(token);
    }

    public void Dispose()
    {
        _anonymous.Dispose();
        _client.Dispose();
        _factory.Dispose();
    }

    [Fact]
    public async Task UnhandledException_Returns500_WithGenericMessage_AndNoInternals()
    {
        var res = await _client.GetAsync("/api/course-groups");
        var body = await res.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.InternalServerError, res.StatusCode);
        Assert.Contains(ExceptionHandlingMiddleware.GenericMessage, body);
        Assert.DoesNotContain("SELECT", body);
        Assert.DoesNotContain("Invalid object name", body);
        Assert.DoesNotContain("   at ", body);
        Assert.DoesNotContain("StackTrace", body);
    }

    [Fact]
    public async Task Unauthenticated_StillReturns401_NotAffectedByTheMiddleware()
    {
        var res = await _anonymous.GetAsync("/api/course-groups");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task Validation_StillReturns400()
    {
        var res = await _client.PostAsJsonAsync("/api/course-groups", new CourseGroupRequest { Description = "" });
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    /// <summary>Fails the way a real database error would, with SQL text in the message.</summary>
    private sealed class ThrowingCourseGroupRepository : ICourseGroupRepository
    {
        public Task<IEnumerable<CourseGroup>> GetAllAsync() => throw new InvalidOperationException(LeakyMessage);
        public Task<IEnumerable<CourseGroup>> QueryAsync(CourseGroupQuery query) => throw new InvalidOperationException(LeakyMessage);
        public Task<CourseGroup?> GetByIdAsync(int pkid) => throw new InvalidOperationException(LeakyMessage);
        public Task<int> CreateAsync(CourseGroupRequest request) => throw new InvalidOperationException(LeakyMessage);
        public Task<bool> UpdateAsync(CourseGroupRequest request) => throw new InvalidOperationException(LeakyMessage);
        public Task<bool> DeleteAsync(int pkid) => throw new InvalidOperationException(LeakyMessage);
    }
}
