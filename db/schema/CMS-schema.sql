-- TABLE dbo.AppRole
CREATE TABLE [dbo].[AppRole] (
    [pkid] int IDENTITY(1,1) NOT NULL,
    [RoleId] nvarchar(200) NOT NULL,
    [RoleName] nvarchar(200) NOT NULL,
    [PermissionLevel] int NOT NULL CONSTRAINT [DF_AppRole_Privilege] DEFAULT ((100)),
    [Description] nvarchar(400) NULL
);
GO
-- TABLE dbo.AppUser
CREATE TABLE [dbo].[AppUser] (
    [pkid] int IDENTITY(1,1) NOT NULL,
    [UserId] nvarchar(200) NOT NULL,
    [UserName] nvarchar(200) NOT NULL,
    [IsActive] bit NOT NULL CONSTRAINT [DF_AppUser_IsActive] DEFAULT ((1)),
    [PasswordUpdatedTime] datetime NULL,
    [PasswordHash] nvarchar(800) NOT NULL CONSTRAINT [DF_AppUser_PasswordHash] DEFAULT ('')
);
GO
-- TABLE dbo.AppUserRole
CREATE TABLE [dbo].[AppUserRole] (
    [pkid] int IDENTITY(1,1) NOT NULL,
    [UserId] nvarchar(200) NOT NULL,
    [RoleId] nvarchar(200) NOT NULL
);
GO
-- TABLE dbo.Certification
CREATE TABLE [dbo].[Certification] (
    [pkid] int IDENTITY(1,1) NOT NULL,
    [Partner_pkid] smallint NOT NULL,
    [Title] nchar(100) NULL
);
GO
-- TABLE dbo.CertificationJobCategories
CREATE TABLE [dbo].[CertificationJobCategories] (
    [Certification_pkid] int NOT NULL,
    [JobCategory_pkid] smallint NOT NULL
);
GO
-- TABLE dbo.Course
CREATE TABLE [dbo].[Course] (
    [pkid] int IDENTITY(1,1) NOT NULL,
    [Title] nvarchar(200) NOT NULL,
    [OfficialTitle] nvarchar(300) NULL,
    [CourseId] varchar(50) NOT NULL,
    [ProdCourseId] varchar(50) NOT NULL,
    [FriendlyUrl] nvarchar(100) NOT NULL,
    [DisplayOrder] int NOT NULL,
    [Partner_pkid] smallint NOT NULL,
    [CourseGroup_pkid] smallint NULL,
    [PublishStatus_pkid] tinyint NOT NULL,
    [ScheduleOn] date NOT NULL,
    [ScheduleOff] date NOT NULL,
    [Hour] smallint NOT NULL CONSTRAINT [DF_Course_Hour] DEFAULT ((0)),
    [ListPrice] decimal(9,0) NOT NULL CONSTRAINT [DF_Course_ListPrice] DEFAULT ((0)),
    [LearningCredit] decimal(9,1) NOT NULL CONSTRAINT [DF_Course_LearningCredits] DEFAULT ((0)),
    [Material] nvarchar(500) NULL,
    [Objective] nvarchar(4000) NULL,
    [Target] nvarchar(500) NULL,
    [Prerequisites] nvarchar(4000) NULL,
    [Outline] nvarchar(max) NULL,
    [TowardCertOrExam] nvarchar(max) NULL,
    [Note] nvarchar(4000) NULL,
    [CanRepeat] bit NOT NULL CONSTRAINT [DF_Course_CanRepeat] DEFAULT ((0)),
    [OtherInfo] nvarchar(4000) NULL
);
GO
-- TABLE dbo.CourseFAQ
CREATE TABLE [dbo].[CourseFAQ] (
    [pkid] int IDENTITY(1,1) NOT NULL,
    [Course_pkid] int NOT NULL,
    [Question] nvarchar(200) NULL,
    [Answer] nvarchar(2000) NOT NULL,
    [DisplayOrder] int NOT NULL
);
GO
-- TABLE dbo.CourseGroup
CREATE TABLE [dbo].[CourseGroup] (
    [pkid] smallint IDENTITY(1,1) NOT NULL,
    [Description] nvarchar(100) NOT NULL
);
GO
-- TABLE dbo.CourseInCertification
CREATE TABLE [dbo].[CourseInCertification] (
    [Course_pkid] int NOT NULL,
    [Certification_pkid] int NOT NULL
);
GO
-- TABLE dbo.CourseJobCategories
CREATE TABLE [dbo].[CourseJobCategories] (
    [Course_pkid] int NOT NULL,
    [JobCategory_pkid] smallint NOT NULL
);
GO
-- TABLE dbo.CourseRecomm
CREATE TABLE [dbo].[CourseRecomm] (
    [CourseId] varchar(50) NOT NULL,
    [RecommCourseId] varchar(50) NOT NULL,
    [CourseOrder] int NOT NULL
);
GO
-- TABLE dbo.CourseRelatedLink
CREATE TABLE [dbo].[CourseRelatedLink] (
    [pkid] int IDENTITY(1,1) NOT NULL,
    [Course_pkid] int NOT NULL,
    [DisplayOrder] int NOT NULL,
    [LinkDefinition_pkid] int NOT NULL
);
GO
-- TABLE dbo.FeaturedPromoItem
CREATE TABLE [dbo].[FeaturedPromoItem] (
    [pkid] int IDENTITY(1,1) NOT NULL,
    [ScheduleOn] date NOT NULL,
    [TrainingCenter_pkid] smallint NOT NULL,
    [Slot] tinyint NOT NULL,
    [Promotion_pkid] int NOT NULL,
    [Topic] nvarchar(100) NOT NULL,
    [Description] nvarchar(300) NOT NULL
);
GO
-- TABLE dbo.HotCourse
CREATE TABLE [dbo].[HotCourse] (
    [pkid] int IDENTITY(1,1) NOT NULL,
    [DisplayOrder] int NOT NULL,
    [Course_pkid] int NOT NULL,
    [Enable] bit NOT NULL CONSTRAINT [DF_HotCourse_Enable] DEFAULT ((1))
);
GO
-- TABLE dbo.JobCategory
CREATE TABLE [dbo].[JobCategory] (
    [pkid] smallint IDENTITY(1,1) NOT NULL,
    [Description] nvarchar(70) NOT NULL
);
GO
-- TABLE dbo.LinkDefinition
CREATE TABLE [dbo].[LinkDefinition] (
    [pkid] int IDENTITY(1,1) NOT NULL,
    [Name] nvarchar(50) NOT NULL,
    [LinkURL] nvarchar(500) NOT NULL,
    [Text] nvarchar(100) NOT NULL,
    [Tooltip] nvarchar(500) NULL,
    [Target] varchar(20) NULL,
    [ClassName] varchar(50) NULL,
    [Alt] nvarchar(50) NULL
);
GO
-- TABLE dbo.Partner
CREATE TABLE [dbo].[Partner] (
    [pkid] smallint IDENTITY(1,1) NOT NULL,
    [Name] nvarchar(50) NOT NULL,
    [AppKey] varchar(10) NOT NULL,
    [NameOnPartnerMenu] nvarchar(200) NOT NULL,
    [NameOnCourseDetailPage] nvarchar(50) NOT NULL,
    [DisplayOrder] int NOT NULL,
    [ImageFilename] varchar(50) NULL
);
GO
-- TABLE dbo.PartnerCourseGroup
CREATE TABLE [dbo].[PartnerCourseGroup] (
    [pkid] int IDENTITY(1,1) NOT NULL,
    [Partner_pkid] smallint NOT NULL,
    [CourseGroup_pkid] smallint NOT NULL,
    [DisplayOrder] int NOT NULL,
    [Description] nvarchar(100) NOT NULL
);
GO
-- TABLE dbo.Promotion
CREATE TABLE [dbo].[Promotion] (
    [pkid] int IDENTITY(1,1) NOT NULL,
    [Topic] nvarchar(300) NOT NULL,
    [Description] nvarchar(1000) NOT NULL,
    [DisplayOrder] int NOT NULL,
    [ScheduleOn] date NOT NULL,
    [ScheduleOff] date NOT NULL,
    [LinkDefinition_pkid] int NOT NULL
);
GO
-- TABLE dbo.Promotion2
CREATE TABLE [dbo].[Promotion2] (
    [pkid] int IDENTITY(1,1) NOT NULL,
    [PublishStatus_pkid] tinyint NOT NULL,
    [ObjectId] uniqueidentifier NOT NULL,
    [PromoCode] nvarchar(30) NOT NULL,
    [Topic] nvarchar(100) NOT NULL,
    [Description] nvarchar(300) NOT NULL,
    [DisplayOrder] int NOT NULL,
    [ScheduleOn] date NOT NULL,
    [ScheduleOff] date NOT NULL,
    [EdmTopic] nvarchar(100) NULL,
    [Image_200x100] nvarchar(50) NULL,
    [Image_266x160] nvarchar(50) NULL,
    [Flash_200x100] nvarchar(30) NULL,
    [Flash_266x160] nvarchar(30) NULL,
    [RelatedPartner_pkid] smallint NULL,
    [RelatedPartnerCourseGroup_pkid] int NULL,
    [Seminar_pkid] int NULL
);
GO
-- TABLE dbo.PromotionLocations
CREATE TABLE [dbo].[PromotionLocations] (
    [Promotion_pkid] int NOT NULL,
    [TrainingCenter_pkid] smallint NOT NULL
);
GO
-- TABLE dbo.PublishStatus
CREATE TABLE [dbo].[PublishStatus] (
    [pkid] tinyint NOT NULL,
    [Description] nvarchar(50) NOT NULL,
    [IsDraft] bit NOT NULL,
    [IsPublished] bit NOT NULL,
    [IsDiscontinued] bit NOT NULL
);
GO
-- TABLE dbo.RowAudit
CREATE TABLE [dbo].[RowAudit] (
    [pkid] int IDENTITY(1,1) NOT NULL,
    [TableName] varchar(50) NOT NULL,
    [UserName] nvarchar(100) NOT NULL,
    [PrimaryKeyValues] nvarchar(100) NOT NULL,
    [ActionType] varchar(20) NOT NULL,
    [ActionDesc] varchar(1000) NULL,
    [DateTime] datetime NOT NULL
);
GO
-- TABLE dbo.Seminar
CREATE TABLE [dbo].[Seminar] (
    [pkid] int IDENTITY(1,1) NOT NULL,
    [Title] nvarchar(200) NOT NULL,
    [Partner_pkid] smallint NULL,
    [Description] nvarchar(3000) NOT NULL,
    [attr_id] nvarchar(50) NULL
);
GO
-- TABLE dbo.SysConfig
CREATE TABLE [dbo].[SysConfig] (
    [configKey] nvarchar(200) NOT NULL,
    [configValue] nvarchar(4000) NOT NULL
);
GO
-- TABLE dbo.sysdiagrams
CREATE TABLE [dbo].[sysdiagrams] (
    [name] sysname NOT NULL,
    [principal_id] int NOT NULL,
    [diagram_id] int IDENTITY(1,1) NOT NULL,
    [version] int NULL,
    [definition] varbinary(max) NULL
);
GO
-- TABLE dbo.TrainingCenter
CREATE TABLE [dbo].[TrainingCenter] (
    [pkid] smallint IDENTITY(1,1) NOT NULL,
    [Name] nvarchar(10) NOT NULL,
    [AppKey] varchar(3) NOT NULL,
    [DisplayOrder] int NOT NULL,
    [City] nvarchar(30) NOT NULL,
    [Address] nvarchar(200) NOT NULL,
    [PhoneNumber] nvarchar(30) NOT NULL,
    [FaxNumber] nvarchar(30) NOT NULL,
    [Transportation] nvarchar(2000) NOT NULL,
    [MapImageFilename] nvarchar(50) NOT NULL,
    [CourseRegistrationEmail] nvarchar(100) NOT NULL,
    [SeminarRegistrationEmail] nvarchar(100) NOT NULL,
    [ServiceEmail] nvarchar(100) NOT NULL,
    [IsDefault] bit NOT NULL,
    [TestCenterAddress] nvarchar(200) NOT NULL,
    [TestCenterPhone] nvarchar(30) NOT NULL,
    [TestCenterFax] nvarchar(30) NOT NULL,
    [PrometricCode] varchar(20) NOT NULL,
    [VueCode] varchar(20) NOT NULL,
    [CorporateSalesPhone] nvarchar(30) NOT NULL,
    [SkillTrainingFax] nvarchar(30) NOT NULL,
    [MarketingPhone] nvarchar(30) NOT NULL,
    [SalesEmail] nvarchar(100) NOT NULL,
    [RetainEmailAddress] varchar(100) NOT NULL,
    [CustomerServiceExt] varchar(30) NOT NULL
);
GO
-- KEY PK_AppRole
ALTER TABLE [dbo].[AppRole] ADD CONSTRAINT [PK_AppRole] PRIMARY KEY CLUSTERED ([RoleId] ASC);
GO
-- KEY PK_AppUser
ALTER TABLE [dbo].[AppUser] ADD CONSTRAINT [PK_AppUser] PRIMARY KEY CLUSTERED ([UserId] ASC);
GO
-- KEY PK_AppUserRole
ALTER TABLE [dbo].[AppUserRole] ADD CONSTRAINT [PK_AppUserRole] PRIMARY KEY CLUSTERED ([UserId] ASC, [RoleId] ASC);
GO
-- KEY IX_Certification
ALTER TABLE [dbo].[Certification] ADD CONSTRAINT [IX_Certification] UNIQUE NONCLUSTERED ([pkid] ASC, [Partner_pkid] ASC);
GO
-- KEY PK_Certification
ALTER TABLE [dbo].[Certification] ADD CONSTRAINT [PK_Certification] PRIMARY KEY CLUSTERED ([pkid] ASC);
GO
-- KEY PK_CertificationJobCategories
ALTER TABLE [dbo].[CertificationJobCategories] ADD CONSTRAINT [PK_CertificationJobCategories] PRIMARY KEY CLUSTERED ([Certification_pkid] ASC, [JobCategory_pkid] ASC);
GO
-- KEY PK_Course
ALTER TABLE [dbo].[Course] ADD CONSTRAINT [PK_Course] PRIMARY KEY CLUSTERED ([pkid] ASC);
GO
-- KEY PK_CourseFAQ
ALTER TABLE [dbo].[CourseFAQ] ADD CONSTRAINT [PK_CourseFAQ] PRIMARY KEY CLUSTERED ([pkid] ASC);
GO
-- KEY PK_CourseGroup
ALTER TABLE [dbo].[CourseGroup] ADD CONSTRAINT [PK_CourseGroup] PRIMARY KEY CLUSTERED ([pkid] ASC);
GO
-- KEY PK_CourseInCertification
ALTER TABLE [dbo].[CourseInCertification] ADD CONSTRAINT [PK_CourseInCertification] PRIMARY KEY CLUSTERED ([Course_pkid] ASC, [Certification_pkid] ASC);
GO
-- KEY PK_CourseJobCategories
ALTER TABLE [dbo].[CourseJobCategories] ADD CONSTRAINT [PK_CourseJobCategories] PRIMARY KEY CLUSTERED ([Course_pkid] ASC, [JobCategory_pkid] ASC);
GO
-- KEY PK_CourseRecomm
ALTER TABLE [dbo].[CourseRecomm] ADD CONSTRAINT [PK_CourseRecomm] PRIMARY KEY CLUSTERED ([CourseId] ASC, [RecommCourseId] ASC);
GO
-- KEY PK_CourseRelatedLink
ALTER TABLE [dbo].[CourseRelatedLink] ADD CONSTRAINT [PK_CourseRelatedLink] PRIMARY KEY CLUSTERED ([pkid] ASC);
GO
-- KEY IX_FeaturedPromoItem_UniqueDateLocSlot
ALTER TABLE [dbo].[FeaturedPromoItem] ADD CONSTRAINT [IX_FeaturedPromoItem_UniqueDateLocSlot] UNIQUE NONCLUSTERED ([ScheduleOn] ASC, [TrainingCenter_pkid] ASC, [Slot] ASC);
GO
-- KEY PK_FeaturedPromoItem
ALTER TABLE [dbo].[FeaturedPromoItem] ADD CONSTRAINT [PK_FeaturedPromoItem] PRIMARY KEY CLUSTERED ([pkid] ASC);
GO
-- KEY PK_HotCourse_1
ALTER TABLE [dbo].[HotCourse] ADD CONSTRAINT [PK_HotCourse_1] PRIMARY KEY CLUSTERED ([pkid] ASC);
GO
-- KEY PK_JobCategory
ALTER TABLE [dbo].[JobCategory] ADD CONSTRAINT [PK_JobCategory] PRIMARY KEY CLUSTERED ([pkid] ASC);
GO
-- KEY PK_LinkDefinition
ALTER TABLE [dbo].[LinkDefinition] ADD CONSTRAINT [PK_LinkDefinition] PRIMARY KEY CLUSTERED ([pkid] ASC);
GO
-- KEY PK_Partner
ALTER TABLE [dbo].[Partner] ADD CONSTRAINT [PK_Partner] PRIMARY KEY CLUSTERED ([pkid] ASC);
GO
-- KEY PK_PartnerCourseGroup
ALTER TABLE [dbo].[PartnerCourseGroup] ADD CONSTRAINT [PK_PartnerCourseGroup] PRIMARY KEY CLUSTERED ([pkid] ASC);
GO
-- KEY PK_Promotion
ALTER TABLE [dbo].[Promotion] ADD CONSTRAINT [PK_Promotion] PRIMARY KEY CLUSTERED ([pkid] ASC);
GO
-- KEY IX_Promotion2_UniquePromoCode
ALTER TABLE [dbo].[Promotion2] ADD CONSTRAINT [IX_Promotion2_UniquePromoCode] UNIQUE NONCLUSTERED ([PromoCode] ASC);
GO
-- KEY PK_Promotion2
ALTER TABLE [dbo].[Promotion2] ADD CONSTRAINT [PK_Promotion2] PRIMARY KEY CLUSTERED ([pkid] ASC);
GO
-- KEY PK_PromotionLocations
ALTER TABLE [dbo].[PromotionLocations] ADD CONSTRAINT [PK_PromotionLocations] PRIMARY KEY CLUSTERED ([Promotion_pkid] ASC, [TrainingCenter_pkid] ASC);
GO
-- KEY PK_PublishingStatus
ALTER TABLE [dbo].[PublishStatus] ADD CONSTRAINT [PK_PublishingStatus] PRIMARY KEY CLUSTERED ([pkid] ASC);
GO
-- KEY PK_RowAudit
ALTER TABLE [dbo].[RowAudit] ADD CONSTRAINT [PK_RowAudit] PRIMARY KEY CLUSTERED ([pkid] ASC);
GO
-- KEY PK_Seminar
ALTER TABLE [dbo].[Seminar] ADD CONSTRAINT [PK_Seminar] PRIMARY KEY CLUSTERED ([pkid] ASC);
GO
-- KEY PK_SysConfig
ALTER TABLE [dbo].[SysConfig] ADD CONSTRAINT [PK_SysConfig] PRIMARY KEY CLUSTERED ([configKey] ASC);
GO
-- KEY PK__sysdiagr__C2B05B6100551192
ALTER TABLE [dbo].[sysdiagrams] ADD CONSTRAINT [PK__sysdiagr__C2B05B6100551192] PRIMARY KEY CLUSTERED ([diagram_id] ASC);
GO
-- KEY UK_principal_name
ALTER TABLE [dbo].[sysdiagrams] ADD CONSTRAINT [UK_principal_name] UNIQUE NONCLUSTERED ([principal_id] ASC, [name] ASC);
GO
-- KEY PK_TrainingCenter
ALTER TABLE [dbo].[TrainingCenter] ADD CONSTRAINT [PK_TrainingCenter] PRIMARY KEY CLUSTERED ([pkid] ASC);
GO
-- FK FK_AppUserRole_AppRole
ALTER TABLE [dbo].[AppUserRole] WITH CHECK ADD CONSTRAINT [FK_AppUserRole_AppRole] FOREIGN KEY ([RoleId]) REFERENCES [dbo].[AppRole] ([RoleId]);
GO
-- FK FK_AppUserRole_AppUser
ALTER TABLE [dbo].[AppUserRole] WITH CHECK ADD CONSTRAINT [FK_AppUserRole_AppUser] FOREIGN KEY ([UserId]) REFERENCES [dbo].[AppUser] ([UserId]);
GO
-- FK FK_Certification_Partner
ALTER TABLE [dbo].[Certification] WITH CHECK ADD CONSTRAINT [FK_Certification_Partner] FOREIGN KEY ([Partner_pkid]) REFERENCES [dbo].[Partner] ([pkid]);
GO
-- FK FK_CertificationJobCategories_Certification
ALTER TABLE [dbo].[CertificationJobCategories] WITH CHECK ADD CONSTRAINT [FK_CertificationJobCategories_Certification] FOREIGN KEY ([Certification_pkid]) REFERENCES [dbo].[Certification] ([pkid]) ON DELETE CASCADE;
GO
-- FK FK_CertificationJobCategories_JobCategory
ALTER TABLE [dbo].[CertificationJobCategories] WITH CHECK ADD CONSTRAINT [FK_CertificationJobCategories_JobCategory] FOREIGN KEY ([JobCategory_pkid]) REFERENCES [dbo].[JobCategory] ([pkid]);
GO
-- FK FK_Course_CourseGroup
ALTER TABLE [dbo].[Course] WITH CHECK ADD CONSTRAINT [FK_Course_CourseGroup] FOREIGN KEY ([CourseGroup_pkid]) REFERENCES [dbo].[CourseGroup] ([pkid]) ON DELETE CASCADE;
GO
-- FK FK_Course_Partner
ALTER TABLE [dbo].[Course] WITH CHECK ADD CONSTRAINT [FK_Course_Partner] FOREIGN KEY ([Partner_pkid]) REFERENCES [dbo].[Partner] ([pkid]);
GO
-- FK FK_Course_PublishStatus
ALTER TABLE [dbo].[Course] WITH CHECK ADD CONSTRAINT [FK_Course_PublishStatus] FOREIGN KEY ([PublishStatus_pkid]) REFERENCES [dbo].[PublishStatus] ([pkid]);
GO
-- FK FK_CourseFAQ_Course
ALTER TABLE [dbo].[CourseFAQ] WITH CHECK ADD CONSTRAINT [FK_CourseFAQ_Course] FOREIGN KEY ([Course_pkid]) REFERENCES [dbo].[Course] ([pkid]);
GO
-- FK FK_CourseInCertification_Certification
ALTER TABLE [dbo].[CourseInCertification] WITH CHECK ADD CONSTRAINT [FK_CourseInCertification_Certification] FOREIGN KEY ([Certification_pkid]) REFERENCES [dbo].[Certification] ([pkid]);
GO
-- FK FK_CourseInCertification_Course
ALTER TABLE [dbo].[CourseInCertification] WITH CHECK ADD CONSTRAINT [FK_CourseInCertification_Course] FOREIGN KEY ([Course_pkid]) REFERENCES [dbo].[Course] ([pkid]) ON DELETE CASCADE;
GO
-- FK FK_CourseJobCategories_Course
ALTER TABLE [dbo].[CourseJobCategories] WITH CHECK ADD CONSTRAINT [FK_CourseJobCategories_Course] FOREIGN KEY ([Course_pkid]) REFERENCES [dbo].[Course] ([pkid]) ON DELETE CASCADE;
GO
-- FK FK_CourseJobCategories_JobCategory
ALTER TABLE [dbo].[CourseJobCategories] WITH CHECK ADD CONSTRAINT [FK_CourseJobCategories_JobCategory] FOREIGN KEY ([JobCategory_pkid]) REFERENCES [dbo].[JobCategory] ([pkid]);
GO
-- FK FK_CourseRelatedLink_Course
ALTER TABLE [dbo].[CourseRelatedLink] WITH CHECK ADD CONSTRAINT [FK_CourseRelatedLink_Course] FOREIGN KEY ([Course_pkid]) REFERENCES [dbo].[Course] ([pkid]);
GO
-- FK FK_CourseRelatedLink_LinkDefinition
ALTER TABLE [dbo].[CourseRelatedLink] WITH CHECK ADD CONSTRAINT [FK_CourseRelatedLink_LinkDefinition] FOREIGN KEY ([LinkDefinition_pkid]) REFERENCES [dbo].[LinkDefinition] ([pkid]);
GO
-- FK FK_FeaturedPromoItem_Promotion21
ALTER TABLE [dbo].[FeaturedPromoItem] WITH CHECK ADD CONSTRAINT [FK_FeaturedPromoItem_Promotion21] FOREIGN KEY ([Promotion_pkid]) REFERENCES [dbo].[Promotion2] ([pkid]);
GO
-- FK FK_FeaturedPromoItem_TrainingCenter
ALTER TABLE [dbo].[FeaturedPromoItem] WITH CHECK ADD CONSTRAINT [FK_FeaturedPromoItem_TrainingCenter] FOREIGN KEY ([TrainingCenter_pkid]) REFERENCES [dbo].[TrainingCenter] ([pkid]);
GO
-- FK FK_HotCourse_Course
ALTER TABLE [dbo].[HotCourse] WITH CHECK ADD CONSTRAINT [FK_HotCourse_Course] FOREIGN KEY ([Course_pkid]) REFERENCES [dbo].[Course] ([pkid]);
GO
-- FK FK_PartnerCourseGroup_CourseGroup
ALTER TABLE [dbo].[PartnerCourseGroup] WITH CHECK ADD CONSTRAINT [FK_PartnerCourseGroup_CourseGroup] FOREIGN KEY ([CourseGroup_pkid]) REFERENCES [dbo].[CourseGroup] ([pkid]);
GO
-- FK FK_PartnerCourseGroup_Partner
ALTER TABLE [dbo].[PartnerCourseGroup] WITH CHECK ADD CONSTRAINT [FK_PartnerCourseGroup_Partner] FOREIGN KEY ([Partner_pkid]) REFERENCES [dbo].[Partner] ([pkid]);
GO
-- FK FK_Promotion_LinkDefinition
ALTER TABLE [dbo].[Promotion] WITH CHECK ADD CONSTRAINT [FK_Promotion_LinkDefinition] FOREIGN KEY ([LinkDefinition_pkid]) REFERENCES [dbo].[LinkDefinition] ([pkid]);
GO
-- FK FK_Promotion2_Partner
ALTER TABLE [dbo].[Promotion2] WITH CHECK ADD CONSTRAINT [FK_Promotion2_Partner] FOREIGN KEY ([RelatedPartner_pkid]) REFERENCES [dbo].[Partner] ([pkid]);
GO
-- FK FK_Promotion2_PartnerCourseGroup
ALTER TABLE [dbo].[Promotion2] WITH CHECK ADD CONSTRAINT [FK_Promotion2_PartnerCourseGroup] FOREIGN KEY ([RelatedPartnerCourseGroup_pkid]) REFERENCES [dbo].[PartnerCourseGroup] ([pkid]);
GO
-- FK FK_Promotion2_PublishStatus
ALTER TABLE [dbo].[Promotion2] WITH CHECK ADD CONSTRAINT [FK_Promotion2_PublishStatus] FOREIGN KEY ([PublishStatus_pkid]) REFERENCES [dbo].[PublishStatus] ([pkid]);
GO
-- FK FK_Promotion2_Seminar
ALTER TABLE [dbo].[Promotion2] WITH CHECK ADD CONSTRAINT [FK_Promotion2_Seminar] FOREIGN KEY ([Seminar_pkid]) REFERENCES [dbo].[Seminar] ([pkid]);
GO
-- FK FK_PromotionLocations_Promotion
ALTER TABLE [dbo].[PromotionLocations] WITH CHECK ADD CONSTRAINT [FK_PromotionLocations_Promotion] FOREIGN KEY ([Promotion_pkid]) REFERENCES [dbo].[Promotion] ([pkid]);
GO
-- FK FK_PromotionLocations_TrainingCenter
ALTER TABLE [dbo].[PromotionLocations] WITH CHECK ADD CONSTRAINT [FK_PromotionLocations_TrainingCenter] FOREIGN KEY ([TrainingCenter_pkid]) REFERENCES [dbo].[TrainingCenter] ([pkid]);
GO
-- INDEX IX_Course_UniqueCourseId
CREATE UNIQUE NONCLUSTERED INDEX [IX_Course_UniqueCourseId] ON [dbo].[Course] ([CourseId] ASC);
GO
-- INDEX IX_LinkDefinition_UniqueName
CREATE UNIQUE NONCLUSTERED INDEX [IX_LinkDefinition_UniqueName] ON [dbo].[LinkDefinition] ([Name] ASC);
GO
-- INDEX IX_TrainingCenter_Name
CREATE UNIQUE NONCLUSTERED INDEX [IX_TrainingCenter_Name] ON [dbo].[TrainingCenter] ([Name] ASC);
GO
-- MODULE dbo.fn_diagramobjects
	CREATE FUNCTION dbo.fn_diagramobjects() 
	RETURNS int
	WITH EXECUTE AS N'dbo'
	AS
	BEGIN
		declare @id_upgraddiagrams		int
		declare @id_sysdiagrams			int
		declare @id_helpdiagrams		int
		declare @id_helpdiagramdefinition	int
		declare @id_creatediagram	int
		declare @id_renamediagram	int
		declare @id_alterdiagram 	int 
		declare @id_dropdiagram		int
		declare @InstalledObjects	int
		select @InstalledObjects = 0
		select 	@id_upgraddiagrams = object_id(N'dbo.sp_upgraddiagrams'),
			@id_sysdiagrams = object_id(N'dbo.sysdiagrams'),
			@id_helpdiagrams = object_id(N'dbo.sp_helpdiagrams'),
			@id_helpdiagramdefinition = object_id(N'dbo.sp_helpdiagramdefinition'),
			@id_creatediagram = object_id(N'dbo.sp_creatediagram'),
			@id_renamediagram = object_id(N'dbo.sp_renamediagram'),
			@id_alterdiagram = object_id(N'dbo.sp_alterdiagram'), 
			@id_dropdiagram = object_id(N'dbo.sp_dropdiagram')
		if @id_upgraddiagrams is not null
			select @InstalledObjects = @InstalledObjects + 1
		if @id_sysdiagrams is not null
			select @InstalledObjects = @InstalledObjects + 2
		if @id_helpdiagrams is not null
			select @InstalledObjects = @InstalledObjects + 4
		if @id_helpdiagramdefinition is not null
			select @InstalledObjects = @InstalledObjects + 8
		if @id_creatediagram is not null
			select @InstalledObjects = @InstalledObjects + 16
		if @id_renamediagram is not null
			select @InstalledObjects = @InstalledObjects + 32
		if @id_alterdiagram  is not null
			select @InstalledObjects = @InstalledObjects + 64
		if @id_dropdiagram is not null
			select @InstalledObjects = @InstalledObjects + 128
		return @InstalledObjects 
	END
GO
-- MODULE dbo.sp_alterdiagram
	CREATE PROCEDURE dbo.sp_alterdiagram
	(
		@diagramname 	sysname,
		@owner_id	int	= null,
		@version 	int,
		@definition 	varbinary(max)
	)
	WITH EXECUTE AS 'dbo'
	AS
	BEGIN
		set nocount on
		declare @theId 			int
		declare @retval 		int
		declare @IsDbo 			int
		declare @UIDFound 		int
		declare @DiagId			int
		declare @ShouldChangeUID	int
		if(@diagramname is null)
		begin
			RAISERROR ('Invalid ARG', 16, 1)
			return -1
		end
		execute as caller;
		select @theId = DATABASE_PRINCIPAL_ID();	 
		select @IsDbo = IS_MEMBER(N'db_owner'); 
		if(@owner_id is null)
			select @owner_id = @theId;
		revert;
		select @ShouldChangeUID = 0
		select @DiagId = diagram_id, @UIDFound = principal_id from dbo.sysdiagrams where principal_id = @owner_id and name = @diagramname 
		if(@DiagId IS NULL or (@IsDbo = 0 and @theId <> @UIDFound))
		begin
			RAISERROR ('Diagram does not exist or you do not have permission.', 16, 1);
			return -3
		end
		if(@IsDbo <> 0)
		begin
			if(@UIDFound is null or USER_NAME(@UIDFound) is null) -- invalid principal_id
			begin
				select @ShouldChangeUID = 1 ;
			end
		end
		-- update dds data			
		update dbo.sysdiagrams set definition = @definition where diagram_id = @DiagId ;
		-- change owner
		if(@ShouldChangeUID = 1)
			update dbo.sysdiagrams set principal_id = @theId where diagram_id = @DiagId ;
		-- update dds version
		if(@version is not null)
			update dbo.sysdiagrams set version = @version where diagram_id = @DiagId ;
		return 0
	END
GO
-- MODULE dbo.sp_creatediagram
	CREATE PROCEDURE dbo.sp_creatediagram
	(
		@diagramname 	sysname,
		@owner_id		int	= null, 	
		@version 		int,
		@definition 	varbinary(max)
	)
	WITH EXECUTE AS 'dbo'
	AS
	BEGIN
		set nocount on
		declare @theId int
		declare @retval int
		declare @IsDbo	int
		declare @userName sysname
		if(@version is null or @diagramname is null)
		begin
			RAISERROR (N'E_INVALIDARG', 16, 1);
			return -1
		end
		execute as caller;
		select @theId = DATABASE_PRINCIPAL_ID(); 
		select @IsDbo = IS_MEMBER(N'db_owner');
		revert; 
		if @owner_id is null
		begin
			select @owner_id = @theId;
		end
		else
		begin
			if @theId <> @owner_id
			begin
				if @IsDbo = 0
				begin
					RAISERROR (N'E_INVALIDARG', 16, 1);
					return -1
				end
				select @theId = @owner_id
			end
		end
		-- next 2 line only for test, will be removed after define name unique
		if EXISTS(select diagram_id from dbo.sysdiagrams where principal_id = @theId and name = @diagramname)
		begin
			RAISERROR ('The name is already used.', 16, 1);
			return -2
		end
		insert into dbo.sysdiagrams(name, principal_id , version, definition)
				VALUES(@diagramname, @theId, @version, @definition) ;
		select @retval = @@IDENTITY 
		return @retval
	END
GO
-- MODULE dbo.sp_dropdiagram
	CREATE PROCEDURE dbo.sp_dropdiagram
	(
		@diagramname 	sysname,
		@owner_id	int	= null
	)
	WITH EXECUTE AS 'dbo'
	AS
	BEGIN
		set nocount on
		declare @theId 			int
		declare @IsDbo 			int
		declare @UIDFound 		int
		declare @DiagId			int
		if(@diagramname is null)
		begin
			RAISERROR ('Invalid value', 16, 1);
			return -1
		end
		EXECUTE AS CALLER;
		select @theId = DATABASE_PRINCIPAL_ID();
		select @IsDbo = IS_MEMBER(N'db_owner'); 
		if(@owner_id is null)
			select @owner_id = @theId;
		REVERT; 
		select @DiagId = diagram_id, @UIDFound = principal_id from dbo.sysdiagrams where principal_id = @owner_id and name = @diagramname 
		if(@DiagId IS NULL or (@IsDbo = 0 and @UIDFound <> @theId))
		begin
			RAISERROR ('Diagram does not exist or you do not have permission.', 16, 1)
			return -3
		end
		delete from dbo.sysdiagrams where diagram_id = @DiagId;
		return 0;
	END
GO
-- MODULE dbo.sp_helpdiagramdefinition
	CREATE PROCEDURE dbo.sp_helpdiagramdefinition
	(
		@diagramname 	sysname,
		@owner_id	int	= null 		
	)
	WITH EXECUTE AS N'dbo'
	AS
	BEGIN
		set nocount on
		declare @theId 		int
		declare @IsDbo 		int
		declare @DiagId		int
		declare @UIDFound	int
		if(@diagramname is null)
		begin
			RAISERROR (N'E_INVALIDARG', 16, 1);
			return -1
		end
		execute as caller;
		select @theId = DATABASE_PRINCIPAL_ID();
		select @IsDbo = IS_MEMBER(N'db_owner');
		if(@owner_id is null)
			select @owner_id = @theId;
		revert; 
		select @DiagId = diagram_id, @UIDFound = principal_id from dbo.sysdiagrams where principal_id = @owner_id and name = @diagramname;
		if(@DiagId IS NULL or (@IsDbo = 0 and @UIDFound <> @theId ))
		begin
			RAISERROR ('Diagram does not exist or you do not have permission.', 16, 1);
			return -3
		end
		select version, definition FROM dbo.sysdiagrams where diagram_id = @DiagId ; 
		return 0
	END
GO
-- MODULE dbo.sp_helpdiagrams
	CREATE PROCEDURE dbo.sp_helpdiagrams
	(
		@diagramname sysname = NULL,
		@owner_id int = NULL
	)
	WITH EXECUTE AS N'dbo'
	AS
	BEGIN
		DECLARE @user sysname
		DECLARE @dboLogin bit
		EXECUTE AS CALLER;
			SET @user = USER_NAME();
			SET @dboLogin = CONVERT(bit,IS_MEMBER('db_owner'));
		REVERT;
		SELECT
			[Database] = DB_NAME(),
			[Name] = name,
			[ID] = diagram_id,
			[Owner] = USER_NAME(principal_id),
			[OwnerID] = principal_id
		FROM
			sysdiagrams
		WHERE
			(@dboLogin = 1 OR USER_NAME(principal_id) = @user) AND
			(@diagramname IS NULL OR name = @diagramname) AND
			(@owner_id IS NULL OR principal_id = @owner_id)
		ORDER BY
			4, 5, 1
	END
GO
-- MODULE dbo.sp_renamediagram
	CREATE PROCEDURE dbo.sp_renamediagram
	(
		@diagramname 		sysname,
		@owner_id		int	= null,
		@new_diagramname	sysname
	)
	WITH EXECUTE AS 'dbo'
	AS
	BEGIN
		set nocount on
		declare @theId 			int
		declare @IsDbo 			int
		declare @UIDFound 		int
		declare @DiagId			int
		declare @DiagIdTarg		int
		declare @u_name			sysname
		if((@diagramname is null) or (@new_diagramname is null))
		begin
			RAISERROR ('Invalid value', 16, 1);
			return -1
		end
		EXECUTE AS CALLER;
		select @theId = DATABASE_PRINCIPAL_ID();
		select @IsDbo = IS_MEMBER(N'db_owner'); 
		if(@owner_id is null)
			select @owner_id = @theId;
		REVERT;
		select @u_name = USER_NAME(@owner_id)
		select @DiagId = diagram_id, @UIDFound = principal_id from dbo.sysdiagrams where principal_id = @owner_id and name = @diagramname 
		if(@DiagId IS NULL or (@IsDbo = 0 and @UIDFound <> @theId))
		begin
			RAISERROR ('Diagram does not exist or you do not have permission.', 16, 1)
			return -3
		end
		-- if((@u_name is not null) and (@new_diagramname = @diagramname))	-- nothing will change
		--	return 0;
		if(@u_name is null)
			select @DiagIdTarg = diagram_id from dbo.sysdiagrams where principal_id = @theId and name = @new_diagramname
		else
			select @DiagIdTarg = diagram_id from dbo.sysdiagrams where principal_id = @owner_id and name = @new_diagramname
		if((@DiagIdTarg is not null) and  @DiagId <> @DiagIdTarg)
		begin
			RAISERROR ('The name is already used.', 16, 1);
			return -2
		end		
		if(@u_name is null)
			update dbo.sysdiagrams set [name] = @new_diagramname, principal_id = @theId where diagram_id = @DiagId
		else
			update dbo.sysdiagrams set [name] = @new_diagramname where diagram_id = @DiagId
		return 0
	END
GO
-- MODULE dbo.sp_TableRightsForCurrentUser
CREATE PROCEDURE [dbo].[sp_TableRightsForCurrentUser]
AS
BEGIN
	SET NOCOUNT ON;
select name,object_id,
HAS_PERMS_BY_NAME(QUOTENAME(SCHEMA_NAME(schema_id)) + '.' + QUOTENAME(name), 
'OBJECT', 'SELECT') AS have_select,
HAS_PERMS_BY_NAME
(QUOTENAME(SCHEMA_NAME(schema_id)) + '.' + QUOTENAME(name), 
'OBJECT', 'UPDATE') AS have_update,
HAS_PERMS_BY_NAME
(QUOTENAME(SCHEMA_NAME(schema_id)) + '.' + QUOTENAME(name), 
'OBJECT', 'INSERT') AS have_insert,
HAS_PERMS_BY_NAME
(QUOTENAME(SCHEMA_NAME(schema_id)) + '.' + QUOTENAME(name), 
'OBJECT', 'DELETE') AS have_delete
from sys.tables
END
GO
-- MODULE dbo.sp_upgraddiagrams
	CREATE PROCEDURE dbo.sp_upgraddiagrams
	AS
	BEGIN
		IF OBJECT_ID(N'dbo.sysdiagrams') IS NOT NULL
			return 0;
		CREATE TABLE dbo.sysdiagrams
		(
			name sysname NOT NULL,
			principal_id int NOT NULL,	-- we may change it to varbinary(85)
			diagram_id int PRIMARY KEY IDENTITY,
			version int,
			definition varbinary(max)
			CONSTRAINT UK_principal_name UNIQUE
			(
				principal_id,
				name
			)
		);
		/* Add this if we need to have some form of extended properties for diagrams */
		/*
		IF OBJECT_ID(N'dbo.sysdiagram_properties') IS NULL
		BEGIN
			CREATE TABLE dbo.sysdiagram_properties
			(
				diagram_id int,
				name sysname,
				value varbinary(max) NOT NULL
			)
		END
		*/
		IF OBJECT_ID(N'dbo.dtproperties') IS NOT NULL
		begin
			insert into dbo.sysdiagrams
			(
				[name],
				[principal_id],
				[version],
				[definition]
			)
			select	 
				convert(sysname, dgnm.[uvalue]),
				DATABASE_PRINCIPAL_ID(N'dbo'),			-- will change to the sid of sa
				0,							-- zero for old format, dgdef.[version],
				dgdef.[lvalue]
			from dbo.[dtproperties] dgnm
				inner join dbo.[dtproperties] dggd on dggd.[property] = 'DtgSchemaGUID' and dggd.[objectid] = dgnm.[objectid]	
				inner join dbo.[dtproperties] dgdef on dgdef.[property] = 'DtgSchemaDATA' and dgdef.[objectid] = dgnm.[objectid]
			where dgnm.[property] = 'DtgSchemaNAME' and dggd.[uvalue] like N'_EA3E6268-D998-11CE-9454-00AA00A3F36E_' 
			return 2;
		end
		return 1;
	END
GO
-- MODULE dbo.ufn_day_of_week_name
CREATE FUNCTION [dbo].[ufn_day_of_week_name](@date as datetime)  
RETURNS varchar(2)  AS  
BEGIN 
declare @day_of_week_name as varchar(2)
declare @dw as int
select @dw=DATEPART(weekday, @date) 
 if @dw=1 select @day_of_week_name='日'
 if @dw=2 select @day_of_week_name='一'
 if @dw=3 select @day_of_week_name='二'
 if @dw=4 select @day_of_week_name='三'
 if @dw=5 select @day_of_week_name='四'
 if @dw=6 select @day_of_week_name='五'
 if @dw=7 select @day_of_week_name='六'
return  @day_of_week_name
 END
GO
