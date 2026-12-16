USE [CMS];
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* MenuItem: one self-referencing table. Groups have no Route; leaves have a Route. */
IF OBJECT_ID(N'dbo.MenuItem', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.MenuItem (
        pkid      INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_MenuItem PRIMARY KEY,
        ParentId  INT NULL CONSTRAINT FK_MenuItem_Parent REFERENCES dbo.MenuItem (pkid),
        LabelEn   NVARCHAR(100) NOT NULL,
        LabelZh   NVARCHAR(100) NOT NULL,
        Route     NVARCHAR(200) NULL,
        Icon      NVARCHAR(100) NULL,
        SortOrder INT NOT NULL CONSTRAINT DF_MenuItem_SortOrder DEFAULT (0),
        IsActive  BIT NOT NULL CONSTRAINT DF_MenuItem_IsActive DEFAULT (1)
    );
    CREATE UNIQUE INDEX UX_MenuItem_Route ON dbo.MenuItem (Route) WHERE Route IS NOT NULL;
END
GO

/* RoleMenuItem: which AppRole can see which MenuItem. pkid keeps RowAudit keyed like every other table. */
IF OBJECT_ID(N'dbo.RoleMenuItem', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.RoleMenuItem (
        pkid       INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_RoleMenuItem PRIMARY KEY,
        RoleId     NVARCHAR(200) NOT NULL CONSTRAINT FK_RoleMenuItem_AppRole REFERENCES dbo.AppRole (RoleId),
        MenuItemId INT NOT NULL CONSTRAINT FK_RoleMenuItem_MenuItem REFERENCES dbo.MenuItem (pkid),
        CONSTRAINT UQ_RoleMenuItem UNIQUE (RoleId, MenuItemId)
    );
END
GO

/*
  Seed: the groups and items that used to be hard-coded in app.ts.
  Re-runnable: only rows that are actually inserted get a RowAudit row (UserName 'system').
  One batch, so the temp tables stay in scope.
*/
IF OBJECT_ID(N'tempdb..#newItems') IS NOT NULL DROP TABLE #newItems;
CREATE TABLE #newItems (pkid INT NOT NULL, LabelEn NVARCHAR(100) NOT NULL);
IF OBJECT_ID(N'tempdb..#newGrants') IS NOT NULL DROP TABLE #newGrants;
CREATE TABLE #newGrants (pkid INT NOT NULL, RoleId NVARCHAR(200) NOT NULL);

INSERT INTO dbo.MenuItem (ParentId, LabelEn, LabelZh, Route, Icon, SortOrder, IsActive)
OUTPUT inserted.pkid, inserted.LabelEn INTO #newItems (pkid, LabelEn)
SELECT NULL, N'Admin', N'系統管理', NULL, N'pi pi-shield', 10, 1
WHERE NOT EXISTS (SELECT 1 FROM dbo.MenuItem WHERE ParentId IS NULL AND LabelEn = N'Admin');

INSERT INTO dbo.MenuItem (ParentId, LabelEn, LabelZh, Route, Icon, SortOrder, IsActive)
OUTPUT inserted.pkid, inserted.LabelEn INTO #newItems (pkid, LabelEn)
SELECT NULL, N'Course', N'課程管理', NULL, N'pi pi-book', 20, 1
WHERE NOT EXISTS (SELECT 1 FROM dbo.MenuItem WHERE ParentId IS NULL AND LabelEn = N'Course');

INSERT INTO dbo.MenuItem (ParentId, LabelEn, LabelZh, Route, Icon, SortOrder, IsActive)
OUTPUT inserted.pkid, inserted.LabelEn INTO #newItems (pkid, LabelEn)
SELECT NULL, N'Home', N'首頁', NULL, N'pi pi-home', 30, 1
WHERE NOT EXISTS (SELECT 1 FROM dbo.MenuItem WHERE ParentId IS NULL AND LabelEn = N'Home');

INSERT INTO dbo.MenuItem (ParentId, LabelEn, LabelZh, Route, Icon, SortOrder, IsActive)
OUTPUT inserted.pkid, inserted.LabelEn INTO #newItems (pkid, LabelEn)
SELECT g.pkid, v.LabelEn, v.LabelZh, v.Route, v.Icon, v.SortOrder, 1
FROM (VALUES
    (N'Admin',  N'AppRole',           N'角色',     N'/app-roles',           N'pi pi-id-card',       1),
    (N'Admin',  N'PublishStatus',     N'上架狀態', N'/publish-statuses',    N'pi pi-flag',          2),
    (N'Admin',  N'AppUser',           N'使用者',   N'/app-users',           N'pi pi-users',         3),
    (N'Admin',  N'MenuEditor',        N'選單編輯', N'/menu-items',          N'pi pi-bars',          4),
    (N'Admin',  N'MenuAuthorization', N'選單授權', N'/menu-authorization',  N'pi pi-sliders-h',     5),
    (N'Course', N'Partner',           N'原廠',     N'/partners',            N'pi pi-building',      1),
    (N'Course', N'CourseGroup',       N'課程群組', N'/course-groups',       N'pi pi-th-large',      2),
    (N'Course', N'Course',            N'課程',     N'/courses',             N'pi pi-graduation-cap',3),
    (N'Home',   N'FeaturedPromoItem', N'上稿作業', N'/featured-promo-items', N'pi pi-megaphone',     1)
) AS v (GroupEn, LabelEn, LabelZh, Route, Icon, SortOrder)
JOIN dbo.MenuItem g ON g.ParentId IS NULL AND g.LabelEn = v.GroupEn
WHERE NOT EXISTS (SELECT 1 FROM dbo.MenuItem m WHERE m.Route = v.Route);

/*
  Grants. Admin gets every leaf (first-deploy rule: Admin keeps the full menu).
  User gets the leaves that were previously visible to everyone (Course and Home groups),
  so ordinary users keep the sidebar they had before the menu moved into the database.
*/
INSERT INTO dbo.RoleMenuItem (RoleId, MenuItemId)
OUTPUT inserted.pkid, inserted.RoleId INTO #newGrants (pkid, RoleId)
SELECT r.RoleId, m.pkid
FROM dbo.MenuItem m
CROSS JOIN (VALUES (N'Admin'), (N'User')) AS r (RoleId)
WHERE m.Route IS NOT NULL
  AND (r.RoleId = N'Admin'
       OR EXISTS (SELECT 1 FROM dbo.MenuItem g WHERE g.pkid = m.ParentId AND g.LabelEn IN (N'Course', N'Home')))
  AND EXISTS (SELECT 1 FROM dbo.AppRole a WHERE a.RoleId = r.RoleId)
  AND NOT EXISTS (SELECT 1 FROM dbo.RoleMenuItem rm WHERE rm.RoleId = r.RoleId AND rm.MenuItemId = m.pkid);

/* RowAudit for what the seed inserted. PrimaryKeyValues = pkid; ActionDesc = first string property. */
INSERT INTO dbo.RowAudit (TableName, UserName, PrimaryKeyValues, ActionType, ActionDesc, [DateTime])
SELECT 'MenuItem', N'system', CONVERT(NVARCHAR(50), pkid), 'Insert', LEFT(LabelEn, 1000), GETDATE()
FROM #newItems;

INSERT INTO dbo.RowAudit (TableName, UserName, PrimaryKeyValues, ActionType, ActionDesc, [DateTime])
SELECT 'RoleMenuItem', N'system', CONVERT(NVARCHAR(50), pkid), 'Insert', LEFT(RoleId, 1000), GETDATE()
FROM #newGrants;

DROP TABLE #newItems;
DROP TABLE #newGrants;
GO
