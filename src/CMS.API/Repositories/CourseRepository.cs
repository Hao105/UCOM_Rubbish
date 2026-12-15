using System.Data;
using CMS.API.Data;
using CMS.API.Models;
using Dapper;
using Microsoft.Data.SqlClient;

namespace CMS.API.Repositories;

public class CourseRepository(IDbConnectionFactory db) : ICourseRepository
{
    private const string SelectSql = """
        SELECT c.pkid, c.Title, c.OfficialTitle, c.CourseId, c.ProdCourseId, c.FriendlyUrl,
               c.DisplayOrder, c.Partner_pkid AS PartnerPkid, c.CourseGroup_pkid AS CourseGroupPkid,
               c.PublishStatus_pkid AS PublishStatusPkid, c.ScheduleOn, c.ScheduleOff, c.Hour,
               c.ListPrice, c.LearningCredit, c.Material, c.Objective, c.Target, c.Prerequisites,
               c.Outline, c.TowardCertOrExam, c.Note, c.OtherInfo, c.CanRepeat,
               p.Name AS PartnerName,
               cg.Description AS CourseGroupDescription,
               ps.Description AS PublishStatusDescription
        FROM Course c
        JOIN Partner p ON p.pkid = c.Partner_pkid
        LEFT JOIN CourseGroup cg ON cg.pkid = c.CourseGroup_pkid
        JOIN PublishStatus ps ON ps.pkid = c.PublishStatus_pkid
        """;

    /// <summary>Certification label = Title (RTRIM, nchar column) + partner name.</summary>
    private const string CertificationLabelSql =
        "RTRIM(ISNULL(cert.Title, '')) + ' (' + certPartner.Name + ')'";

    public async Task<IEnumerable<Course>> GetAllAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<Course>($"{SelectSql} ORDER BY c.DisplayOrder, c.pkid DESC");
    }

    public async Task<IEnumerable<Course>> QueryAsync(CourseQuery query)
    {
        var where = new List<string>();
        var p = new DynamicParameters();

        if (!string.IsNullOrWhiteSpace(query.Keyword))
        {
            where.Add("""
                (c.Title LIKE @Keyword OR c.OfficialTitle LIKE @Keyword OR c.CourseId LIKE @Keyword
                 OR c.ProdCourseId LIKE @Keyword OR c.FriendlyUrl LIKE @Keyword)
                """);
            p.Add("Keyword", $"%{EscapeLike(query.Keyword.Trim())}%");
        }
        if (query.PartnerPkid is not null)
        {
            where.Add("c.Partner_pkid = @PartnerPkid");
            p.Add("PartnerPkid", query.PartnerPkid);
        }
        if (query.CourseGroupPkid is not null)
        {
            where.Add("c.CourseGroup_pkid = @CourseGroupPkid");
            p.Add("CourseGroupPkid", query.CourseGroupPkid);
        }
        if (query.PublishStatusPkid is not null)
        {
            where.Add("c.PublishStatus_pkid = @PublishStatusPkid");
            p.Add("PublishStatusPkid", query.PublishStatusPkid);
        }
        if (query.ScheduleOnFrom is not null)
        {
            where.Add("c.ScheduleOn >= @ScheduleOnFrom");
            p.Add("ScheduleOnFrom", query.ScheduleOnFrom);
        }
        if (query.ScheduleOnTo is not null)
        {
            where.Add("c.ScheduleOn <= @ScheduleOnTo");
            p.Add("ScheduleOnTo", query.ScheduleOnTo);
        }
        if (query.ScheduleOffFrom is not null)
        {
            where.Add("c.ScheduleOff >= @ScheduleOffFrom");
            p.Add("ScheduleOffFrom", query.ScheduleOffFrom);
        }
        if (query.ScheduleOffTo is not null)
        {
            where.Add("c.ScheduleOff <= @ScheduleOffTo");
            p.Add("ScheduleOffTo", query.ScheduleOffTo);
        }
        if (query.CanRepeat is not null)
        {
            where.Add("c.CanRepeat = @CanRepeat");
            p.Add("CanRepeat", query.CanRepeat);
        }

        var sql = SelectSql
            + (where.Count > 0 ? " WHERE " + string.Join(" AND ", where) : "")
            + " ORDER BY c.DisplayOrder, c.pkid DESC";

        using var conn = db.Create();
        return await conn.QueryAsync<Course>(sql, p);
    }

    public async Task<Course?> GetByIdAsync(int pkid)
    {
        using var conn = db.Create();
        var course = await conn.QuerySingleOrDefaultAsync<Course>($"{SelectSql} WHERE c.pkid = @pkid", new { pkid });
        if (course is null) return null;

        // n-n: separate queries on the same connection
        course.Certifications = (await conn.QueryAsync<CertificationLookup>($"""
            SELECT ci.Certification_pkid AS Pkid, {CertificationLabelSql} AS Label
            FROM CourseInCertification ci
            JOIN Certification cert ON cert.pkid = ci.Certification_pkid
            JOIN Partner certPartner ON certPartner.pkid = cert.Partner_pkid
            WHERE ci.Course_pkid = @pkid
            ORDER BY cert.Partner_pkid, cert.Title
            """, new { pkid })).ToList();
        course.CertificationPkids = course.Certifications.Select(c => c.Pkid).ToList();

        course.JobCategories = (await conn.QueryAsync<JobCategoryLookup>("""
            SELECT j.pkid AS Pkid, j.Description
            FROM CourseJobCategories cj
            JOIN JobCategory j ON j.pkid = cj.JobCategory_pkid
            WHERE cj.Course_pkid = @pkid
            ORDER BY j.pkid
            """, new { pkid })).ToList();
        course.JobCategoryPkids = course.JobCategories.Select(j => j.Pkid).ToList();

        return course;
    }

    public async Task<bool> ExistsAsync(int pkid)
    {
        using var conn = db.Create();
        return await conn.ExecuteScalarAsync<bool>(
            "SELECT CASE WHEN EXISTS (SELECT 1 FROM Course WHERE pkid = @pkid) THEN 1 ELSE 0 END",
            new { pkid });
    }

    public async Task<int> CreateAsync(CourseRequest request)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        var pkid = await conn.ExecuteScalarAsync<int>("""
            INSERT INTO Course (Title, OfficialTitle, CourseId, ProdCourseId, FriendlyUrl, DisplayOrder,
                Partner_pkid, CourseGroup_pkid, PublishStatus_pkid, ScheduleOn, ScheduleOff, Hour,
                ListPrice, LearningCredit, Material, Objective, Target, Prerequisites, Outline,
                TowardCertOrExam, Note, OtherInfo, CanRepeat)
            VALUES (@Title, @OfficialTitle, @CourseId, @ProdCourseId, @FriendlyUrl, @DisplayOrder,
                @PartnerPkid, @CourseGroupPkid, @PublishStatusPkid, @ScheduleOn, @ScheduleOff, @Hour,
                @ListPrice, @LearningCredit, @Material, @Objective, @Target, @Prerequisites, @Outline,
                @TowardCertOrExam, @Note, @OtherInfo, @CanRepeat);
            SELECT CAST(SCOPE_IDENTITY() AS int);
            """, request, tx);

        await SyncNToNAsync(conn, tx, pkid, request);
        tx.Commit();
        return pkid;
    }

    public async Task<bool> UpdateAsync(CourseRequest request)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        var rows = await conn.ExecuteAsync("""
            UPDATE Course
            SET Title = @Title, OfficialTitle = @OfficialTitle, CourseId = @CourseId,
                ProdCourseId = @ProdCourseId, FriendlyUrl = @FriendlyUrl, DisplayOrder = @DisplayOrder,
                Partner_pkid = @PartnerPkid, CourseGroup_pkid = @CourseGroupPkid,
                PublishStatus_pkid = @PublishStatusPkid, ScheduleOn = @ScheduleOn, ScheduleOff = @ScheduleOff,
                Hour = @Hour, ListPrice = @ListPrice, LearningCredit = @LearningCredit,
                Material = @Material, Objective = @Objective, Target = @Target,
                Prerequisites = @Prerequisites, Outline = @Outline, TowardCertOrExam = @TowardCertOrExam,
                Note = @Note, OtherInfo = @OtherInfo, CanRepeat = @CanRepeat
            WHERE pkid = @Pkid
            """, request, tx);
        if (rows == 0) return false;

        // n-n: delete-then-reinsert
        await SyncNToNAsync(conn, tx, request.Pkid, request);
        tx.Commit();
        return true;
    }

    public async Task<CourseDeleteResult> DeleteAsync(int pkid)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        if (!await ExistsRowAsync(conn, tx, pkid)) return CourseDeleteResult.NotFound;

        try
        {
            await conn.ExecuteAsync("DELETE FROM CourseInCertification WHERE Course_pkid = @pkid", new { pkid }, tx);
            await conn.ExecuteAsync("DELETE FROM CourseJobCategories WHERE Course_pkid = @pkid", new { pkid }, tx);
            await conn.ExecuteAsync("DELETE FROM Course WHERE pkid = @pkid", new { pkid }, tx);
            tx.Commit();
            return CourseDeleteResult.Deleted;
        }
        catch (SqlException ex) when (ex.Number == 547) // child table still references the course
        {
            tx.Rollback();
            return CourseDeleteResult.InUse;
        }
    }

    private static Task<bool> ExistsRowAsync(IDbConnection conn, IDbTransaction tx, int pkid) =>
        conn.ExecuteScalarAsync<bool>(
            "SELECT CASE WHEN EXISTS (SELECT 1 FROM Course WHERE pkid = @pkid) THEN 1 ELSE 0 END",
            new { pkid }, tx);

    private static async Task SyncNToNAsync(IDbConnection conn, IDbTransaction tx, int coursePkid, CourseRequest request)
    {
        await conn.ExecuteAsync("DELETE FROM CourseInCertification WHERE Course_pkid = @coursePkid", new { coursePkid }, tx);
        var certs = request.CertificationPkids.Distinct()
            .Select(id => new { CoursePkid = coursePkid, CertificationPkid = id }).ToList();
        if (certs.Count > 0)
            await conn.ExecuteAsync(
                "INSERT INTO CourseInCertification (Course_pkid, Certification_pkid) VALUES (@CoursePkid, @CertificationPkid)",
                certs, tx);

        await conn.ExecuteAsync("DELETE FROM CourseJobCategories WHERE Course_pkid = @coursePkid", new { coursePkid }, tx);
        var jobs = request.JobCategoryPkids.Distinct()
            .Select(id => new { CoursePkid = coursePkid, JobCategoryPkid = id }).ToList();
        if (jobs.Count > 0)
            await conn.ExecuteAsync(
                "INSERT INTO CourseJobCategories (Course_pkid, JobCategory_pkid) VALUES (@CoursePkid, @JobCategoryPkid)",
                jobs, tx);
    }

    private static string EscapeLike(string s) =>
        s.Replace("[", "[[]").Replace("%", "[%]").Replace("_", "[_]");
}
