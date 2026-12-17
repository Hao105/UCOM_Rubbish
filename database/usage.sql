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
	[InputUsdPerMTok] [decimal](12, 6) NOT NULL,
	[CacheWriteUsdPerMTok] [decimal](12, 6) NOT NULL,
	[CacheReadUsdPerMTok] [decimal](12, 6) NOT NULL,
	[OutputUsdPerMTok] [decimal](12, 6) NOT NULL,
 CONSTRAINT [PK_ModelPrice] PRIMARY KEY CLUSTERED
(
	[Model] ASC,
	[EffectiveFrom] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO

/****** Object:  Table [dbo].[TokenUsageSession]    Script Date: 12/17/2026 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[TokenUsageSession](
	[SessionId] [nvarchar](100) NOT NULL,
	[UserId] [nvarchar](200) NOT NULL,
	[UsageDate] [date] NOT NULL,
	[Project] [nvarchar](200) NOT NULL,
	[Model] [nvarchar](100) NOT NULL,
	[InputTokens] [bigint] NOT NULL,
	[CacheWriteTokens] [bigint] NOT NULL,
	[CacheReadTokens] [bigint] NOT NULL,
	[OutputTokens] [bigint] NOT NULL,
	[CostUsd] [decimal](12, 6) NOT NULL,
 CONSTRAINT [PK_TokenUsageSession] PRIMARY KEY CLUSTERED
(
	[SessionId] ASC,
	[UsageDate] ASC,
	[Project] ASC,
	[Model] ASC
)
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
	[CacheWriteTokens] [bigint] NOT NULL,
	[CacheReadTokens] [bigint] NOT NULL,
	[TokensOut] [bigint] NOT NULL,
	[CostUsd] [decimal](12, 6) NOT NULL,
 CONSTRAINT [PK_TokenUsage] PRIMARY KEY CLUSTERED
(
	[UserId] ASC,
	[UsageDate] ASC,
	[Project] ASC,
	[Model] ASC
)
) ON [PRIMARY]
GO
