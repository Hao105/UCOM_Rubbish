USE [CMS]
GO
/****** Object:  Table [dbo].[ModelPrice]    Script Date: 12/17/2026 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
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
GO

-- The primary keys of the two usage tables are NONCLUSTERED on purpose: they are up to 1204 and 1003 bytes, over the
-- 900-byte limit of a clustered key but within the 1700 bytes allowed for a nonclustered one.

/****** Object:  Table [dbo].[TokenUsageSession]    Script Date: 12/17/2026 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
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
GO
-- Supports the daily sum: one user's rows for one date, project and model (the last two are filtered within the date).
CREATE CLUSTERED INDEX [IX_TokenUsageSession_UserId_UsageDate] ON [dbo].[TokenUsageSession]
(
	[UserId] ASC,
	[UsageDate] ASC
) ON [PRIMARY]
GO

/****** Object:  Table [dbo].[TokenUsage]    Script Date: 12/17/2026 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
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
GO
-- Supports the admin query: a date range, ordered by date and user.
CREATE CLUSTERED INDEX [IX_TokenUsage_UsageDate_UserId] ON [dbo].[TokenUsage]
(
	[UsageDate] ASC,
	[UserId] ASC
) ON [PRIMARY]
GO
