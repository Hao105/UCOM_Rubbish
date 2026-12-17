USE [CMS]
GO
/****** Object:  Table [dbo].[ModelPrice]    Script Date: 12/17/2026 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
IF OBJECT_ID(N'dbo.ModelPrice', N'U') IS NULL
BEGIN
CREATE TABLE [dbo].[ModelPrice](
	[Model] [nvarchar](100) NOT NULL,
	[EffectiveFrom] [date] NOT NULL,
	[LongPrompt] [bit] NOT NULL,
	[InputUsdPerMTok] [decimal](12, 6) NOT NULL,
	[CacheWrite5mUsdPerMTok] [decimal](12, 6) NOT NULL,
	[CacheWrite1hUsdPerMTok] [decimal](12, 6) NOT NULL,
	[CacheReadUsdPerMTok] [decimal](12, 6) NOT NULL,
	[OutputUsdPerMTok] [decimal](12, 6) NOT NULL,
 CONSTRAINT [PK_ModelPrice] PRIMARY KEY CLUSTERED
(
	[Model] ASC,
	[EffectiveFrom] ASC,
	[LongPrompt] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
END
GO

-- The primary keys of the two usage tables are NONCLUSTERED on purpose: they are up to 1204 and 1003 bytes, over the
-- 900-byte limit of a clustered key but within the 1700 bytes allowed for a nonclustered one.

/****** Object:  Table [dbo].[TokenUsageSession]    Script Date: 12/17/2026 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
IF OBJECT_ID(N'dbo.TokenUsageSession', N'U') IS NULL
BEGIN
CREATE TABLE [dbo].[TokenUsageSession](
	[UserId] [nvarchar](200) NOT NULL,
	[SessionId] [nvarchar](100) NOT NULL,
	[UsageDate] [date] NOT NULL,
	[Project] [nvarchar](200) NOT NULL,
	[Model] [nvarchar](100) NOT NULL,
	[LongPrompt] [bit] NOT NULL,
	[InputTokens] [bigint] NOT NULL,
	[CacheWrite5mTokens] [bigint] NOT NULL,
	[CacheWrite1hTokens] [bigint] NOT NULL,
	[CacheReadTokens] [bigint] NOT NULL,
	[OutputTokens] [bigint] NOT NULL,
	[CostUsd] [decimal](12, 6) NOT NULL,
 CONSTRAINT [PK_TokenUsageSession] PRIMARY KEY NONCLUSTERED
(
	[UserId] ASC,
	[SessionId] ASC,
	[UsageDate] ASC,
	[Project] ASC,
	[Model] ASC,
	[LongPrompt] ASC
)
) ON [PRIMARY]
-- Supports the daily sum: one user's rows for one date, project and model (the last two are filtered within the date).
CREATE CLUSTERED INDEX [IX_TokenUsageSession_UserId_UsageDate] ON [dbo].[TokenUsageSession]
(
	[UserId] ASC,
	[UsageDate] ASC
) ON [PRIMARY]
END
GO

/****** Object:  Table [dbo].[TokenUsage]    Script Date: 12/17/2026 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
IF OBJECT_ID(N'dbo.TokenUsage', N'U') IS NULL
BEGIN
CREATE TABLE [dbo].[TokenUsage](
	[UserId] [nvarchar](200) NOT NULL,
	[UsageDate] [date] NOT NULL,
	[Project] [nvarchar](200) NOT NULL,
	[Model] [nvarchar](100) NOT NULL,
	[TokensIn] [bigint] NOT NULL,
	[CacheWrite5mTokens] [bigint] NOT NULL,
	[CacheWrite1hTokens] [bigint] NOT NULL,
	[CacheReadTokens] [bigint] NOT NULL,
	[TokensOut] [bigint] NOT NULL,
	[CostUsd] [decimal](12, 6) NOT NULL,
 CONSTRAINT [PK_TokenUsage] PRIMARY KEY NONCLUSTERED
(
	[UserId] ASC,
	[UsageDate] ASC,
	[Project] ASC,
	[Model] ASC
)
) ON [PRIMARY]
-- Supports the admin query: a date range, ordered by date and user.
CREATE CLUSTERED INDEX [IX_TokenUsage_UsageDate_UserId] ON [dbo].[TokenUsage]
(
	[UsageDate] ASC,
	[UserId] ASC
) ON [PRIMARY]
END
GO

/*
  Seed: the official first-party Claude API prices, in USD per million tokens.
  Source: https://platform.claude.com/docs/en/about-claude/pricing, fetched 2026-12-17.
  EffectiveFrom 2026-11-17 is the start of the 30-day window in which usage was accepted on that day. The same prices
  were already published on 2026-11-03.
  Covers the models that were not retired on the fetch date, except the limited-availability Mythos models. Model is
  the id Claude Code writes to its transcripts; a model that also has a dated id has a row for each.
  Safe to run again: only missing rows are inserted, and an existing price is never changed. A later price change is a
  new row with a later EffectiveFrom, never an edit here.
  Needs dbo.RowAudit (database/admin.sql).
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @EffectiveFrom DATE = '2026-11-17';
DECLARE @Inserted TABLE (Model NVARCHAR(100) NOT NULL, EffectiveFrom DATE NOT NULL, LongPrompt BIT NOT NULL);

BEGIN TRANSACTION;

INSERT INTO dbo.ModelPrice (Model, EffectiveFrom, LongPrompt,
    InputUsdPerMTok, CacheWrite5mUsdPerMTok, CacheWrite1hUsdPerMTok, CacheReadUsdPerMTok, OutputUsdPerMTok)
OUTPUT inserted.Model, inserted.EffectiveFrom, inserted.LongPrompt INTO @Inserted (Model, EffectiveFrom, LongPrompt)
SELECT v.Model, @EffectiveFrom, v.LongPrompt, v.Input, v.CacheWrite5m, v.CacheWrite1h, v.CacheRead, v.[Output]
FROM (VALUES
    -- Model, LongPrompt, input, 5m cache write, 1h cache write, cache read, output
    (N'claude-fable-5-2',          0,  8.000, 10.000, 16.000,  0.200, 40.000),
    (N'claude-fable-5-1',          0, 10.000, 12.500, 20.000,  0.250, 50.000),
    (N'claude-fable-5',            0, 10.000, 12.500, 20.000,  1.000, 50.000),
    (N'claude-opus-5-5',           0,  4.000,  5.000,  8.000,  0.200, 20.000),
    (N'claude-opus-5',             0,  5.000,  6.250, 10.000,  0.500, 25.000),
    (N'claude-opus-4-8',           0,  5.000,  6.250, 10.000,  0.500, 25.000),
    (N'claude-opus-4-7',           0,  5.000,  6.250, 10.000,  0.500, 25.000),
    (N'claude-opus-4-6',           0,  5.000,  6.250, 10.000,  0.500, 25.000),
    (N'claude-opus-4-5',           0,  5.000,  6.250, 10.000,  0.500, 25.000),
    (N'claude-opus-4-5-20251101',  0,  5.000,  6.250, 10.000,  0.500, 25.000),
    (N'claude-sonnet-5-5',         0,  2.000,  2.500,  4.000,  0.100, 10.000),
    (N'claude-sonnet-5',           0,  2.000,  2.500,  4.000,  0.200, 10.000),
    (N'claude-sonnet-4-6',         0,  3.000,  3.750,  6.000,  0.300, 15.000),
    (N'claude-haiku-5-5',          0,  0.100,  0.125,  0.200,  0.010,  0.500),
    (N'claude-haiku-5-5',          1,  0.500,  0.625,  1.000,  0.050,  2.500), -- prompts over 100,000 tokens
    (N'claude-haiku-4-5',          0,  1.000,  1.250,  2.000,  0.100,  5.000),
    (N'claude-haiku-4-5-20251001', 0,  1.000,  1.250,  2.000,  0.100,  5.000)
) AS v (Model, LongPrompt, Input, CacheWrite5m, CacheWrite1h, CacheRead, [Output])
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.ModelPrice p WITH (UPDLOCK, HOLDLOCK)
    WHERE p.Model = v.Model AND p.EffectiveFrom = @EffectiveFrom AND p.LongPrompt = v.LongPrompt);

/*
  RowAudit for the rows inserted by this run. PrimaryKeyValues = Model|EffectiveFrom|LongPrompt, the composite key format
  of docs/cross-cutting.md (every key here is within the 100 characters); ActionDesc = first string property: Model.
*/
INSERT INTO dbo.RowAudit (TableName, UserName, PrimaryKeyValues, ActionType, ActionDesc, [DateTime])
SELECT 'ModelPrice', N'system',
       Model + N'|' + CONVERT(NCHAR(10), EffectiveFrom, 23) + N'|' + CONVERT(NCHAR(1), LongPrompt), 'Insert', Model, GETDATE()
FROM @Inserted
ORDER BY Model, LongPrompt;

COMMIT TRANSACTION;
GO
