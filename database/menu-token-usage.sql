USE [CMS];
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/*
  One-off: adds the 用量 (TokenUsage) report under 系統管理 and grants it to Admin.
  database/menu.sql seeds only an empty MenuItem table, so databases seeded before this report existed
  need this script. Safe to re-run: it adds the item only when its Route is not there yet, and grants only
  when the Admin grant is missing. Later changes to the item belong to the Menu editor, not here.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF NOT EXISTS (SELECT 1 FROM dbo.AppRole WHERE RoleId = N'Admin')
BEGIN
    RAISERROR(N'AppRole has no Admin role: nothing was changed.', 16, 1);
    RETURN;
END

DECLARE @AdminGroup INT = (SELECT pkid FROM dbo.MenuItem WHERE ParentId IS NULL AND LabelEn = N'Admin');
IF @AdminGroup IS NULL
BEGIN
    RAISERROR(N'The 系統管理 Admin group is missing: run database/menu.sql first. Nothing was changed.', 16, 1);
    RETURN;
END

BEGIN TRANSACTION;

IF NOT EXISTS (SELECT 1 FROM dbo.MenuItem WHERE Route = N'/token-usage')
BEGIN
    INSERT INTO dbo.MenuItem (ParentId, LabelEn, LabelZh, Route, Icon, SortOrder, IsActive)
    VALUES (@AdminGroup, N'TokenUsage', N'用量', N'/token-usage', N'pi pi-chart-bar', 6, 1);

    -- RowAudit in the same transaction, as every insert does (PrimaryKeyValues = pkid, ActionDesc = LabelEn).
    INSERT INTO dbo.RowAudit (TableName, UserName, PrimaryKeyValues, ActionType, ActionDesc, [DateTime])
    SELECT 'MenuItem', N'system', CONVERT(NVARCHAR(50), pkid), 'Insert', LabelEn, GETDATE()
    FROM dbo.MenuItem WHERE Route = N'/token-usage';
    PRINT N'Added the 用量 menu item.';
END

DECLARE @ItemId INT = (SELECT pkid FROM dbo.MenuItem WHERE Route = N'/token-usage');

IF NOT EXISTS (SELECT 1 FROM dbo.RoleMenuItem WHERE RoleId = N'Admin' AND MenuItemId = @ItemId)
BEGIN
    INSERT INTO dbo.RoleMenuItem (RoleId, MenuItemId) VALUES (N'Admin', @ItemId);

    INSERT INTO dbo.RowAudit (TableName, UserName, PrimaryKeyValues, ActionType, ActionDesc, [DateTime])
    SELECT 'RoleMenuItem', N'system', CONVERT(NVARCHAR(50), rm.pkid), 'Insert',
           rm.RoleId + N': ' + m.LabelZh + N' ' + m.LabelEn, GETDATE()
    FROM dbo.RoleMenuItem rm
    JOIN dbo.MenuItem m ON m.pkid = rm.MenuItemId
    WHERE rm.RoleId = N'Admin' AND rm.MenuItemId = @ItemId;
    PRINT N'Granted the 用量 menu item to Admin.';
END

COMMIT TRANSACTION;
GO
