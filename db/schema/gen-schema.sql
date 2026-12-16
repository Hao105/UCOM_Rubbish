SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
DECLARE @nl nvarchar(2) = CHAR(13) + CHAR(10);

-- 1) CREATE TABLE
SELECT '-- TABLE ' + s.name + '.' + t.name + @nl +
       'CREATE TABLE ' + QUOTENAME(s.name) + '.' + QUOTENAME(t.name) + ' (' + @nl +
       STUFF((
         SELECT ',' + @nl + '    ' + QUOTENAME(c.name) + ' ' + TYPE_NAME(c.user_type_id) +
           CASE WHEN TYPE_NAME(c.user_type_id) IN ('varchar','char','varbinary','binary')
                THEN '(' + CASE WHEN c.max_length = -1 THEN 'max' ELSE CAST(c.max_length AS varchar(10)) END + ')'
                WHEN TYPE_NAME(c.user_type_id) IN ('nvarchar','nchar')
                THEN '(' + CASE WHEN c.max_length = -1 THEN 'max' ELSE CAST(c.max_length / 2 AS varchar(10)) END + ')'
                WHEN TYPE_NAME(c.user_type_id) IN ('decimal','numeric')
                THEN '(' + CAST(c.precision AS varchar(10)) + ',' + CAST(c.scale AS varchar(10)) + ')'
                WHEN TYPE_NAME(c.user_type_id) IN ('datetime2','datetimeoffset','time')
                THEN '(' + CAST(c.scale AS varchar(10)) + ')'
                ELSE '' END +
           CASE WHEN c.is_identity = 1 THEN ' IDENTITY(1,1)' ELSE '' END +
           CASE WHEN c.is_nullable = 1 THEN ' NULL' ELSE ' NOT NULL' END +
           ISNULL(' CONSTRAINT ' + QUOTENAME(dc.name) + ' DEFAULT ' + dc.definition, '')
         FROM sys.columns c
         LEFT JOIN sys.default_constraints dc ON dc.parent_object_id = c.object_id AND dc.parent_column_id = c.column_id
         WHERE c.object_id = t.object_id
         ORDER BY c.column_id
         FOR XML PATH(''), TYPE).value('.', 'nvarchar(max)') COLLATE DATABASE_DEFAULT, 1, 1, '') +
       @nl + ');' + @nl + 'GO' AS script
FROM sys.tables t
JOIN sys.schemas s ON s.schema_id = t.schema_id
ORDER BY s.name, t.name;

-- 2) PRIMARY KEY and UNIQUE constraints
SELECT '-- KEY ' + kc.name + @nl +
       'ALTER TABLE ' + QUOTENAME(s.name) + '.' + QUOTENAME(t.name) + ' ADD CONSTRAINT ' + QUOTENAME(kc.name) +
       CASE WHEN kc.type = 'PK' THEN ' PRIMARY KEY ' ELSE ' UNIQUE ' END +
       CASE WHEN i.type_desc = 'NONCLUSTERED' THEN 'NONCLUSTERED ' ELSE 'CLUSTERED ' END +
       '(' + STUFF((
         SELECT ', ' + QUOTENAME(c.name) + CASE WHEN ic.is_descending_key = 1 THEN ' DESC' ELSE ' ASC' END
         FROM sys.index_columns ic JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
         WHERE ic.object_id = i.object_id AND ic.index_id = i.index_id
         ORDER BY ic.key_ordinal
         FOR XML PATH(''), TYPE).value('.', 'nvarchar(max)') COLLATE DATABASE_DEFAULT, 1, 2, '') + ');' + @nl + 'GO' AS script
FROM sys.key_constraints kc
JOIN sys.tables t ON t.object_id = kc.parent_object_id
JOIN sys.schemas s ON s.schema_id = t.schema_id
JOIN sys.indexes i ON i.object_id = kc.parent_object_id AND i.index_id = kc.unique_index_id
ORDER BY s.name, t.name, kc.name;

-- 3) CHECK constraints
SELECT '-- CHECK ' + cc.name + @nl +
       'ALTER TABLE ' + QUOTENAME(s.name) + '.' + QUOTENAME(t.name) + ' WITH CHECK ADD CONSTRAINT ' + QUOTENAME(cc.name) +
       ' CHECK ' + cc.definition + ';' + @nl + 'GO' AS script
FROM sys.check_constraints cc
JOIN sys.tables t ON t.object_id = cc.parent_object_id
JOIN sys.schemas s ON s.schema_id = t.schema_id
ORDER BY s.name, t.name, cc.name;

-- 4) FOREIGN KEYS
SELECT '-- FK ' + fk.name + @nl +
       'ALTER TABLE ' + QUOTENAME(ps.name) + '.' + QUOTENAME(pt.name) + ' WITH CHECK ADD CONSTRAINT ' + QUOTENAME(fk.name) +
       ' FOREIGN KEY (' + STUFF((
         SELECT ', ' + QUOTENAME(pc.name)
         FROM sys.foreign_key_columns fkc JOIN sys.columns pc ON pc.object_id = fkc.parent_object_id AND pc.column_id = fkc.parent_column_id
         WHERE fkc.constraint_object_id = fk.object_id ORDER BY fkc.constraint_column_id
         FOR XML PATH(''), TYPE).value('.', 'nvarchar(max)') COLLATE DATABASE_DEFAULT, 1, 2, '') + ')' +
       ' REFERENCES ' + QUOTENAME(rs.name) + '.' + QUOTENAME(rt.name) + ' (' + STUFF((
         SELECT ', ' + QUOTENAME(rc.name)
         FROM sys.foreign_key_columns fkc JOIN sys.columns rc ON rc.object_id = fkc.referenced_object_id AND rc.column_id = fkc.referenced_column_id
         WHERE fkc.constraint_object_id = fk.object_id ORDER BY fkc.constraint_column_id
         FOR XML PATH(''), TYPE).value('.', 'nvarchar(max)') COLLATE DATABASE_DEFAULT, 1, 2, '') + ')' +
       CASE WHEN fk.delete_referential_action = 1 THEN ' ON DELETE CASCADE' ELSE '' END + ';' + @nl + 'GO' AS script
FROM sys.foreign_keys fk
JOIN sys.tables pt ON pt.object_id = fk.parent_object_id
JOIN sys.schemas ps ON ps.schema_id = pt.schema_id
JOIN sys.tables rt ON rt.object_id = fk.referenced_object_id
JOIN sys.schemas rs ON rs.schema_id = rt.schema_id
ORDER BY ps.name, pt.name, fk.name;

-- 5) Plain indexes
SELECT '-- INDEX ' + i.name + @nl +
       'CREATE ' + CASE WHEN i.is_unique = 1 THEN 'UNIQUE ' ELSE '' END + i.type_desc + ' INDEX ' + QUOTENAME(i.name) +
       ' ON ' + QUOTENAME(s.name) + '.' + QUOTENAME(t.name) + ' (' + STUFF((
         SELECT ', ' + QUOTENAME(c.name) + CASE WHEN ic.is_descending_key = 1 THEN ' DESC' ELSE ' ASC' END
         FROM sys.index_columns ic JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
         WHERE ic.object_id = i.object_id AND ic.index_id = i.index_id AND ic.is_included_column = 0
         ORDER BY ic.key_ordinal
         FOR XML PATH(''), TYPE).value('.', 'nvarchar(max)') COLLATE DATABASE_DEFAULT, 1, 2, '') + ')' +
       ISNULL(' INCLUDE (' + STUFF((
         SELECT ', ' + QUOTENAME(c.name)
         FROM sys.index_columns ic JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
         WHERE ic.object_id = i.object_id AND ic.index_id = i.index_id AND ic.is_included_column = 1
         ORDER BY ic.index_column_id
         FOR XML PATH(''), TYPE).value('.', 'nvarchar(max)') COLLATE DATABASE_DEFAULT, 1, 2, '') + ')', '') +
       ';' + @nl + 'GO' AS script
FROM sys.indexes i
JOIN sys.tables t ON t.object_id = i.object_id
JOIN sys.schemas s ON s.schema_id = t.schema_id
WHERE i.type IN (1, 2) AND i.is_primary_key = 0 AND i.is_unique_constraint = 0
ORDER BY s.name, t.name, i.name;

-- 6) Stored procedures and functions (definition text as stored)
SELECT '-- MODULE ' + s.name + '.' + o.name + @nl + m.definition + @nl + 'GO' AS script
FROM sys.sql_modules m
JOIN sys.objects o ON o.object_id = m.object_id
JOIN sys.schemas s ON s.schema_id = o.schema_id
WHERE o.type IN ('P', 'FN', 'IF', 'TF')
ORDER BY s.name, o.name;
