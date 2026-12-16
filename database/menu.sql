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

/* RoleMenuItem: which AppRole can see which MenuItem. */
IF OBJECT_ID(N'dbo.RoleMenuItem', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.RoleMenuItem (
        RoleId     NVARCHAR(200) NOT NULL CONSTRAINT FK_RoleMenuItem_AppRole REFERENCES dbo.AppRole (RoleId),
        MenuItemId INT NOT NULL CONSTRAINT FK_RoleMenuItem_MenuItem REFERENCES dbo.MenuItem (pkid),
        CONSTRAINT PK_RoleMenuItem PRIMARY KEY (RoleId, MenuItemId)
    );
END
GO

/* Seed: the groups and items that used to be hard-coded in app.ts. Safe to re-run. */
INSERT INTO dbo.MenuItem (ParentId, LabelEn, LabelZh, Route, Icon, SortOrder, IsActive)
SELECT NULL, N'Admin', N'系統管理', NULL, N'pi pi-shield', 10, 1
WHERE NOT EXISTS (SELECT 1 FROM dbo.MenuItem WHERE ParentId IS NULL AND LabelEn = N'Admin');

INSERT INTO dbo.MenuItem (ParentId, LabelEn, LabelZh, Route, Icon, SortOrder, IsActive)
SELECT NULL, N'Course', N'課程管理', NULL, N'pi pi-book', 20, 1
WHERE NOT EXISTS (SELECT 1 FROM dbo.MenuItem WHERE ParentId IS NULL AND LabelEn = N'Course');

INSERT INTO dbo.MenuItem (ParentId, LabelEn, LabelZh, Route, Icon, SortOrder, IsActive)
SELECT NULL, N'Home', N'首頁', NULL, N'pi pi-home', 30, 1
WHERE NOT EXISTS (SELECT 1 FROM dbo.MenuItem WHERE ParentId IS NULL AND LabelEn = N'Home');

INSERT INTO dbo.MenuItem (ParentId, LabelEn, LabelZh, Route, Icon, SortOrder, IsActive)
SELECT g.pkid, v.LabelEn, v.LabelZh, v.Route, v.Icon, v.SortOrder, 1
FROM (VALUES
    (N'Admin',  N'AppRole',           N'角色',     N'/app-roles',           N'pi pi-id-card',       1),
    (N'Admin',  N'PublishStatus',     N'上架狀態', N'/publish-statuses',    N'pi pi-flag',          2),
    (N'Admin',  N'AppUser',           N'使用者',   N'/app-users',           N'pi pi-users',         3),
    (N'Course', N'Partner',           N'原廠',     N'/partners',            N'pi pi-building',      1),
    (N'Course', N'CourseGroup',       N'課程群組', N'/course-groups',       N'pi pi-th-large',      2),
    (N'Course', N'Course',            N'課程',     N'/courses',             N'pi pi-graduation-cap',3),
    (N'Home',   N'FeaturedPromoItem', N'上稿作業', N'/featured-promo-items', N'pi pi-megaphone',     1)
) AS v (GroupEn, LabelEn, LabelZh, Route, Icon, SortOrder)
JOIN dbo.MenuItem g ON g.ParentId IS NULL AND g.LabelEn = v.GroupEn
WHERE NOT EXISTS (SELECT 1 FROM dbo.MenuItem m WHERE m.Route = v.Route);
GO

/* Grant every leaf to Admin (the first-deploy rule: Admin keeps the full menu). */
INSERT INTO dbo.RoleMenuItem (RoleId, MenuItemId)
SELECT N'Admin', m.pkid
FROM dbo.MenuItem m
WHERE m.Route IS NOT NULL
  AND EXISTS (SELECT 1 FROM dbo.AppRole WHERE RoleId = N'Admin')
  AND NOT EXISTS (SELECT 1 FROM dbo.RoleMenuItem rm WHERE rm.RoleId = N'Admin' AND rm.MenuItemId = m.pkid);
GO
