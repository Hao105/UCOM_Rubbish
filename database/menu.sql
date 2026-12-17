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
  First-run seed: the groups and items that used to be hard-coded in app.ts, and their grants.
  Runs only while dbo.MenuItem is empty. After that the menu belongs to the Menu editor and Menu authorization
  pages, so re-running this script never brings back a renamed or deleted item, or a revoked grant.
  Add new entries through the Menu editor (or a separate one-off script), not here.
  All or nothing: a half-finished seed would otherwise count as "not empty" on the next run.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF EXISTS (SELECT 1 FROM dbo.MenuItem)
BEGIN
    PRINT N'MenuItem already has rows: seed skipped.';
    RETURN;
END

IF NOT EXISTS (SELECT 1 FROM dbo.AppRole WHERE RoleId = N'Admin')
BEGIN
    -- Seeding without the Admin grants would hide the menu from everyone, and a re-run would not repair it.
    RAISERROR(N'AppRole has no Admin role: create it first, then run this script again. Nothing was seeded.', 16, 1);
    RETURN;
END

BEGIN TRANSACTION;

INSERT INTO dbo.MenuItem (ParentId, LabelEn, LabelZh, Route, Icon, SortOrder, IsActive)
VALUES
    (NULL, N'Admin',  N'系統管理', NULL, N'pi pi-shield', 10, 1),
    (NULL, N'Course', N'課程管理', NULL, N'pi pi-book',   20, 1),
    (NULL, N'Home',   N'首頁',     NULL, N'pi pi-home',   30, 1);

INSERT INTO dbo.MenuItem (ParentId, LabelEn, LabelZh, Route, Icon, SortOrder, IsActive)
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
ORDER BY g.SortOrder, v.SortOrder;

/*
  Grants. Admin gets every leaf (first-deploy rule: Admin keeps the full menu).
  User gets the leaves that were previously visible to everyone (Course and Home groups),
  so ordinary users keep the sidebar they had before the menu moved into the database.
*/
INSERT INTO dbo.RoleMenuItem (RoleId, MenuItemId)
SELECT r.RoleId, m.pkid
FROM dbo.MenuItem m
CROSS JOIN (VALUES (N'Admin'), (N'User')) AS r (RoleId)
WHERE m.Route IS NOT NULL
  AND (r.RoleId = N'Admin'
       OR EXISTS (SELECT 1 FROM dbo.MenuItem g WHERE g.pkid = m.ParentId AND g.LabelEn IN (N'Course', N'Home')))
  AND EXISTS (SELECT 1 FROM dbo.AppRole a WHERE a.RoleId = r.RoleId);

/*
  RowAudit for what the seed inserted (both tables were empty before). PrimaryKeyValues = pkid;
  ActionDesc = first string property: LabelEn for an item, "Role: 中文 English" for a grant (RoleMenuGrant.ActionDesc).
*/
INSERT INTO dbo.RowAudit (TableName, UserName, PrimaryKeyValues, ActionType, ActionDesc, [DateTime])
SELECT 'MenuItem', N'system', CONVERT(NVARCHAR(50), pkid), 'Insert', LabelEn, GETDATE()
FROM dbo.MenuItem
ORDER BY pkid;

INSERT INTO dbo.RowAudit (TableName, UserName, PrimaryKeyValues, ActionType, ActionDesc, [DateTime])
SELECT 'RoleMenuItem', N'system', CONVERT(NVARCHAR(50), rm.pkid), 'Insert',
       rm.RoleId + N': ' + m.LabelZh + N' ' + m.LabelEn, GETDATE()
FROM dbo.RoleMenuItem rm
JOIN dbo.MenuItem m ON m.pkid = rm.MenuItemId
ORDER BY rm.pkid;

COMMIT TRANSACTION;
GO
