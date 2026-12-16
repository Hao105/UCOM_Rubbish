using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class RowAuditApiTests : IDisposable
{
    private readonly FakeRowAuditRepository _repo = new();
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _anonymous;
    private readonly HttpClient _client;

    public RowAuditApiTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s =>
            {
                s.Replace(ServiceDescriptor.Singleton<IRowAuditRepository>(_repo));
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

    private void Seed(string table, string pkid, string action, DateTime at, string user = "alice", string? desc = null) =>
        _repo.Rows.Add((table, pkid, new RowAuditItem { DateTime = at, UserName = user, ActionType = action, ActionDesc = desc }));

    [Fact]
    public async Task GetHistory_FiltersByTableAndPkid_NewestFirst()
    {
        Seed("Course", "1", "Insert", new DateTime(2026, 6, 1, 9, 0, 0), desc: "Title A");
        Seed("Course", "1", "Update", new DateTime(2026, 6, 4, 14, 30, 0), desc: "Title, ListPrice");
        Seed("Course", "1", "Delete", new DateTime(2026, 6, 2, 8, 0, 0), desc: "Title A");
        Seed("Course", "2", "Insert", new DateTime(2026, 6, 5, 10, 0, 0), desc: "Other course");
        Seed("CourseGroup", "1", "Insert", new DateTime(2026, 6, 6, 10, 0, 0), desc: "Other table");

        var items = await _client.GetFromJsonAsync<List<RowAuditItem>>("/api/rowaudit?tableName=Course&pkid=1");

        Assert.Equal(["Update", "Delete", "Insert"], items!.Select(i => i.ActionType));
        Assert.Equal(new DateTime(2026, 6, 4, 14, 30, 0), items![0].DateTime);
        Assert.All(items, i => Assert.Equal("alice", i.UserName));
    }

    [Fact]
    public async Task GetHistory_NoRows_ReturnsEmptyList()
    {
        var items = await _client.GetFromJsonAsync<List<RowAuditItem>>("/api/rowaudit?tableName=Course&pkid=99");
        Assert.Empty(items!);
    }

    [Fact]
    public async Task GetHistory_MissingTableName_Returns400()
    {
        var res = await _client.GetAsync("/api/rowaudit?pkid=1");
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task GetHistory_WithoutToken_Returns401()
    {
        var res = await _anonymous.GetAsync("/api/rowaudit?tableName=Course&pkid=1");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }
}
