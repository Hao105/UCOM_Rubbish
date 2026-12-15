using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class PartnersApiTests : IDisposable
{
    private readonly FakePartnerRepository _repo = new();
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public PartnersApiTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s => s.Replace(ServiceDescriptor.Scoped<IPartnerRepository>(_ => _repo))));
        _client = _factory.CreateClient();
    }

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    // ---- list / filter ----

    [Fact]
    public async Task GetAll_OrdersByDisplayOrderThenPkidDesc()
    {
        var rows = await _client.GetFromJsonAsync<List<Partner>>("/api/partners");

        Assert.NotNull(rows);
        Assert.Equal([(short)3, (short)1, (short)2], rows!.Select(r => r.Pkid));
    }

    [Fact]
    public async Task Query_WithKeyword_MatchesNameOrAppKeyOrMenuName()
    {
        var res = await _client.PostAsJsonAsync("/api/partners/query", new PartnerQuery { Keyword = "beta" });
        var rows = await res.Content.ReadFromJsonAsync<List<Partner>>();

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal([(short)2], rows!.Select(r => r.Pkid));
    }

    // ---- get ----

    [Fact]
    public async Task Get_Found_Returns200()
    {
        var res = await _client.GetAsync("/api/partners/2");
        var row = await res.Content.ReadFromJsonAsync<Partner>();

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal("Beta", row!.Name);
        Assert.Equal("beta.png", row.ImageFilename);
    }

    [Fact]
    public async Task Get_Missing_Returns404()
    {
        var res = await _client.GetAsync("/api/partners/99");

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    // ---- create ----

    [Fact]
    public async Task Create_Valid_Returns201_WithNewPkid()
    {
        var req = new PartnerRequest
        {
            Name = "Delta",
            AppKey = "DELTA",
            NameOnPartnerMenu = "Delta 合作",
            NameOnCourseDetailPage = "Delta",
            DisplayOrder = 30,
        };

        var res = await _client.PostAsJsonAsync("/api/partners", req);

        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        Assert.Contains(_repo.Rows, r => r.Name == "Delta" && r.Pkid == 4);
    }

    [Fact]
    public async Task Create_MissingRequiredField_Returns400()
    {
        var res = await _client.PostAsJsonAsync("/api/partners",
            new { name = "", appKey = "X", nameOnPartnerMenu = "M", nameOnCourseDetailPage = "D", displayOrder = 1 });

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Create_AppKeyTooLong_Returns400()
    {
        var res = await _client.PostAsJsonAsync("/api/partners",
            new { name = "N", appKey = "ABCDEFGHIJK", nameOnPartnerMenu = "M", nameOnCourseDetailPage = "D", displayOrder = 1 });

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    // ---- update ----

    [Fact]
    public async Task Update_Existing_Returns204_AndChangesFields()
    {
        var req = new PartnerRequest
        {
            Pkid = 1,
            Name = "Alpha 2",
            AppKey = "ALPHA2",
            NameOnPartnerMenu = "Alpha 選單",
            NameOnCourseDetailPage = "Alpha 課程頁",
            DisplayOrder = 99,
            ImageFilename = null,
        };

        var res = await _client.PutAsJsonAsync("/api/partners", req);

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        var row = _repo.Rows.Single(r => r.Pkid == 1);
        Assert.Equal("Alpha 2", row.Name);
        Assert.Equal(99, row.DisplayOrder);
    }

    [Fact]
    public async Task Update_Missing_Returns404()
    {
        var res = await _client.PutAsJsonAsync("/api/partners", new PartnerRequest
        {
            Pkid = 99,
            Name = "x",
            AppKey = "X",
            NameOnPartnerMenu = "x",
            NameOnCourseDetailPage = "x",
            DisplayOrder = 1,
        });

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    // ---- delete ----

    [Fact]
    public async Task Delete_Unreferenced_Returns204()
    {
        var res = await _client.DeleteAsync("/api/partners/3");

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        Assert.DoesNotContain(_repo.Rows, r => r.Pkid == 3);
    }

    [Fact]
    public async Task Delete_ReferencedByCourseOrOthers_Returns409()
    {
        var res = await _client.DeleteAsync("/api/partners/2");

        Assert.Equal(HttpStatusCode.Conflict, res.StatusCode);
        Assert.Contains(_repo.Rows, r => r.Pkid == 2);
    }

    [Fact]
    public async Task Delete_Missing_Returns404()
    {
        var res = await _client.DeleteAsync("/api/partners/99");

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }
}
