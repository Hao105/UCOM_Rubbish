using CMS.API.Data;
using CMS.API.Models;
using CMS.API.Services;
using Dapper;

namespace CMS.API.Repositories;

public class CourseRepository(IDbConnectionFactory db, IRowAuditWriter audit) : ICourseRepository
{
    private const string SelectSql = """
        SELECT c.pkid, c.Title, c.OfficialTitle, c.CourseId, c.ProdCourseId, c.FriendlyUrl, c.DisplayOrder,
               c.Partner_pkid AS PartnerPkid, p.Name AS PartnerName,
               c.CourseGroup_pkid AS CourseGroupPkid, g.Description AS CourseGroupDescription,
               c.PublishStatus_pkid AS PublishStatusPkid, ps.Description AS PublishStatusDescription,
               c.ScheduleOn, c.ScheduleOff, c.Hour, c.ListPrice, c.LearningCredit,
               c.Material, c.Objective, c.Target, c.Prerequisites, c.Outline, c.TowardCertOrExam,
               c.Note, c.OtherInfo, c.CanRepeat
        FROM Course c
        JOIN Partner p ON p.pkid = c.Partner_pkid
        LEFT JOIN CourseGroup g ON g.pkid = c.CourseGroup_pkid
        JOIN PublishStatus ps ON ps.pkid = c.PublishStatus_pkid
        """;

    private const string OrderSql = " ORDER BY c.DisplayOrder, c.pkid";

    public async Task<IEnumerable<Course>> GetAllAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<Course>(SelectSql + OrderSql);
    }

    public async Task<IEnumerable<Course>> QueryAsync(CourseQuery q)
    {
        var conditions = new List<string>();
        var p = new DynamicParameters();

        if (!string.IsNullOrWhiteSpace(q.Keyword))
        {
            conditions.Add("""
                (c.Title LIKE @Keyword OR c.OfficialTitle LIKE @Keyword OR c.CourseId LIKE @Keyword
                 OR c.ProdCourseId LIKE @Keyword OR c.FriendlyUrl LIKE @Keyword)
                """);
            p.Add("Keyword", $"%{EscapeLike(q.Keyword.Trim())}%");
        }
        if (q.PartnerPkid is { } partner) { conditions.Add("c.Partner_pkid = @PartnerPkid"); p.Add("PartnerPkid", partner); }
        if (q.CourseGroupPkid is { } group) { conditions.Add("c.CourseGroup_pkid = @CourseGroupPkid"); p.Add("CourseGroupPkid", group); }
        if (q.PublishStatusPkid is { } status) { conditions.Add("c.PublishStatus_pkid = @PublishStatusPkid"); p.Add("PublishStatusPkid", status); }
        if (q.JobCategoryPkid is { } job)
        {
            conditions.Add("EXISTS (SELECT 1 FROM CourseJobCategories j WHERE j.Course_pkid = c.pkid AND j.JobCategory_pkid = @JobCategoryPkid)");
            p.Add("JobCategoryPkid", job);
        }
        if (q.ScheduleOnFrom is { } onFrom) { conditions.Add("c.ScheduleOn >= @ScheduleOnFrom"); p.Add("ScheduleOnFrom", onFrom); }
        if (q.ScheduleOnTo is { } onTo) { conditions.Add("c.ScheduleOn <= @ScheduleOnTo"); p.Add("ScheduleOnTo", onTo); }
        if (q.ScheduleOffFrom is { } offFrom) { conditions.Add("c.ScheduleOff >= @ScheduleOffFrom"); p.Add("ScheduleOffFrom", offFrom); }
        if (q.ScheduleOffTo is { } offTo) { conditions.Add("c.ScheduleOff <= @ScheduleOffTo"); p.Add("ScheduleOffTo", offTo); }
        if (q.CanRepeat is { } canRepeat) { conditions.Add("c.CanRepeat = @CanRepeat"); p.Add("CanRepeat", canRepeat); }

        var sql = SelectSql;
        if (conditions.Count > 0) sql += " WHERE " + string.Join(" AND ", conditions);
        sql += OrderSql;

        using var conn = db.Create();
        return await conn.QueryAsync<Course>(sql, p);
    }

    public async Task<Course?> GetByIdAsync(int pkid)
    {
        using var conn = db.Create();
        var course = await conn.QuerySingleOrDefaultAsync<Course>($"{SelectSql} WHERE c.pkid = @pkid", new { pkid });
        if (course is null) return null;
        course.JobCategoryPkids = (await conn.QueryAsync<int>(
            "SELECT JobCategory_pkid FROM CourseJobCategories WHERE Course_pkid = @pkid ORDER BY JobCategory_pkid",
            new { pkid })).ToList();
        return course;
    }

    public async Task<int> CreateAsync(CourseRequest request)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        var pkid = await conn.ExecuteScalarAsync<int>("""
            INSERT INTO Course (Title, OfficialTitle, CourseId, ProdCourseId, FriendlyUrl, DisplayOrder,
                                Partner_pkid, CourseGroup_pkid, PublishStatus_pkid, ScheduleOn, ScheduleOff,
                                Hour, ListPrice, LearningCredit, Material, Objective, Target, Prerequisites,
                                Outline, TowardCertOrExam, Note, OtherInfo, CanRepeat)
            VALUES (@Title, @OfficialTitle, @CourseId, @ProdCourseId, @FriendlyUrl, @DisplayOrder,
                    @PartnerPkid, @CourseGroupPkid, @PublishStatusPkid, @ScheduleOn, @ScheduleOff,
                    @Hour, @ListPrice, @LearningCredit, @Material, @Objective, @Target, @Prerequisites,
                    @Outline, @TowardCertOrExam, @Note, @OtherInfo, @CanRepeat);
            SELECT CAST(SCOPE_IDENTITY() AS int);
            """, Bind(request), tx);

        await InsertJobCategoriesAsync(conn, tx, pkid, request.JobCategoryPkids);
        var inserted = await LoadAsync(conn, tx, pkid);
        await audit.LogInsertAsync(conn, tx, "Course", inserted!);
        tx.Commit();
        return pkid;
    }

    public async Task<bool> UpdateAsync(CourseRequest request)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        var before = await LoadAsync(conn, tx, request.Pkid);
        if (before is null) return false;

        var rows = await conn.ExecuteAsync("""
            UPDATE Course
            SET Title = @Title, OfficialTitle = @OfficialTitle, CourseId = @CourseId, ProdCourseId = @ProdCourseId,
                FriendlyUrl = @FriendlyUrl, DisplayOrder = @DisplayOrder, Partner_pkid = @PartnerPkid,
                CourseGroup_pkid = @CourseGroupPkid, PublishStatus_pkid = @PublishStatusPkid,
                ScheduleOn = @ScheduleOn, ScheduleOff = @ScheduleOff, Hour = @Hour, ListPrice = @ListPrice,
                LearningCredit = @LearningCredit, Material = @Material, Objective = @Objective, Target = @Target,
                Prerequisites = @Prerequisites, Outline = @Outline, TowardCertOrExam = @TowardCertOrExam,
                Note = @Note, OtherInfo = @OtherInfo, CanRepeat = @CanRepeat
            WHERE pkid = @Pkid
            """, Bind(request), tx);
        if (rows == 0) return false; // transaction rolled back on dispose

        // n-n: delete-then-reinsert so the stored set equals the request set.
        await conn.ExecuteAsync("DELETE FROM CourseJobCategories WHERE Course_pkid = @pkid", new { pkid = request.Pkid }, tx);
        await InsertJobCategoriesAsync(conn, tx, request.Pkid, request.JobCategoryPkids);
        var after = await LoadAsync(conn, tx, request.Pkid);
        await audit.LogUpdateAsync(conn, tx, "Course", before, after!);
        tx.Commit();
        return true;
    }

    public async Task<bool> DeleteAsync(int pkid)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        var before = await LoadAsync(conn, tx, pkid);
        if (before is null) return false;

        // Remove our own n-n rows first. Other references (CourseFAQ, ...) still raise SQL 547 → 409.
        await conn.ExecuteAsync("DELETE FROM CourseJobCategories WHERE Course_pkid = @pkid", new { pkid }, tx);
        var rows = await conn.ExecuteAsync("DELETE FROM Course WHERE pkid = @pkid", new { pkid }, tx);
        if (rows == 0) return false;
        await audit.LogDeleteAsync(conn, tx, "Course", before);
        tx.Commit();
        return true;
    }

    /// <summary>Reads one row inside the caller's transaction, so before/after see the same state as the change.</summary>
    private static Task<Course?> LoadAsync(System.Data.IDbConnection conn, System.Data.IDbTransaction tx, int pkid) =>
        conn.QuerySingleOrDefaultAsync<Course>($"{SelectSql} WHERE c.pkid = @pkid", new { pkid }, tx);

    private static Task InsertJobCategoriesAsync(System.Data.IDbConnection conn, System.Data.IDbTransaction tx, int coursePkid, IEnumerable<int> jobCategoryPkids)
    {
        var rows = jobCategoryPkids.Distinct().Select(j => new { CoursePkid = coursePkid, JobCategoryPkid = j }).ToList();
        if (rows.Count == 0) return Task.CompletedTask;
        return conn.ExecuteAsync(
            "INSERT INTO CourseJobCategories (Course_pkid, JobCategory_pkid) VALUES (@CoursePkid, @JobCategoryPkid)",
            rows, tx);
    }

    private static object Bind(CourseRequest r) => new
    {
        r.Pkid, r.Title, r.OfficialTitle, r.CourseId, r.ProdCourseId, r.FriendlyUrl, r.DisplayOrder,
        PartnerPkid = r.PartnerPkid, r.CourseGroupPkid, PublishStatusPkid = r.PublishStatusPkid,
        ScheduleOn = r.ScheduleOn!.Value, ScheduleOff = r.ScheduleOff!.Value,
        r.Hour, r.ListPrice, r.LearningCredit, r.Material, r.Objective, r.Target, r.Prerequisites,
        r.Outline, r.TowardCertOrExam, r.Note, r.OtherInfo, r.CanRepeat,
    };

    private static string EscapeLike(string s) =>
        s.Replace("[", "[[]").Replace("%", "[%]").Replace("_", "[_]");
}
