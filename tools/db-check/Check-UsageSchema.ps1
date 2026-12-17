#requires -Version 5.1
<#
.SYNOPSIS
    Checks database/admin.sql (RowAudit) and database/usage.sql on a throwaway LocalDB database.

.DESCRIPTION
    1. Creates a database with a unique name on the LocalDB instance.
    2. Runs the RowAudit table from database/admin.sql, then database/usage.sql.
    3. Runs database/usage.sql a second time and checks that nothing changed (idempotent).
    4. Asserts that dbo.ModelPrice holds as many rows as the seed VALUES list in usage.sql
       (the count is read from the file, not hard-coded).
    5. Drops the throwaway database in a finally block.

    Both SQL files start with USE [CMS]. That line is rewritten to the throwaway name in
    the copies this script runs, so the real CMS database is never opened. Every query after
    the CREATE DATABASE runs with -d <throwaway>, and the script checks DB_NAME() before it
    runs any SQL file.

.PARAMETER Server
    The LocalDB instance. Defaults to (localdb)\MSSQLLocalDB.

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File tools\db-check\Check-UsageSchema.ps1
#>
[CmdletBinding()]
param(
    [string]$Server = '(localdb)\MSSQLLocalDB'
)

$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$adminSqlPath = Join-Path $repoRoot 'database\admin.sql'
$usageSqlPath = Join-Path $repoRoot 'database\usage.sql'
$cmsName = 'CMS'

if (-not (Get-Command sqlcmd -ErrorAction SilentlyContinue)) {
    throw 'sqlcmd was not found on PATH. Install the SQL Server command line tools and run this again.'
}

function Invoke-Sql {
    param([string]$Database, [string]$Query)
    $output = & sqlcmd -S $Server -E -b -d $Database -h -1 -W -Q "SET NOCOUNT ON; $Query"
    if ($LASTEXITCODE -ne 0) { throw "sqlcmd failed against [$Database] (exit $LASTEXITCODE): $output" }
    return ($output | Where-Object { $_ -and $_.Trim() } | Select-Object -Last 1)
}

function Invoke-SqlFile {
    param([string]$Database, [string]$Path)
    & sqlcmd -S $Server -E -b -d $Database -i $Path -o NUL
    if ($LASTEXITCODE -ne 0) { throw "sqlcmd failed running $(Split-Path $Path -Leaf) against [$Database] (exit $LASTEXITCODE)." }
}

# Rewrites every USE statement to the throwaway database and refuses any other database name.
function New-ScriptCopy {
    param([string]$Text, [string]$Database, [string]$DestinationPath)
    $rewritten = [regex]::Replace($Text, '(?im)^\s*USE\s+\[[^\]]+\]', "USE [$Database]")
    $uses = [regex]::Matches($rewritten, '(?im)^\s*USE\s+\[([^\]]+)\]')
    foreach ($m in $uses) {
        if ($m.Groups[1].Value -ne $Database) { throw "Refusing to run a script that switches to [$($m.Groups[1].Value)]." }
    }
    [IO.File]::WriteAllText($DestinationPath, $rewritten, (New-Object System.Text.UTF8Encoding $false))
}

# The RowAudit table is the block from its header up to the next table in admin.sql.
function Get-RowAuditBlock {
    param([string]$Text)
    $start = $Text.IndexOf('/****** Object:  Table [dbo].[RowAudit]')
    $end = $Text.IndexOf('/****** Object:  Table [dbo].[SysConfig]')
    if ($start -lt 0 -or $end -le $start) { throw 'RowAudit table block was not found in database/admin.sql.' }
    return $Text.Substring($start, $end - $start)
}

# The seed rows are the tuples between "FROM (VALUES" and ") AS v" in usage.sql.
function Get-SeedCount {
    param([string]$Text)
    $values = [regex]::Match($Text, 'FROM \(VALUES(.*?)\) AS v', 'Singleline')
    if (-not $values.Success) { throw 'Seed VALUES list was not found in database/usage.sql.' }
    $count = ([regex]::Matches($values.Groups[1].Value, "(?m)^\s*\(N'")).Count
    if ($count -le 0) { throw 'Seed VALUES list in database/usage.sql is empty.' }
    return $count
}

$adminText = [IO.File]::ReadAllText($adminSqlPath)
$usageText = [IO.File]::ReadAllText($usageSqlPath)
$seedCount = Get-SeedCount $usageText
$rowAuditBlock = Get-RowAuditBlock $adminText

$database = 'CmsUsageCheck_' + [guid]::NewGuid().ToString('N')
$workDir = Join-Path ([IO.Path]::GetTempPath()) ('cms-db-check-' + [guid]::NewGuid().ToString('N'))
$created = $false
$failures = New-Object System.Collections.Generic.List[string]

function Write-Check {
    param([string]$Name, [bool]$Passed, [string]$Detail)
    $status = if ($Passed) { 'PASS' } else { 'FAIL' }
    Write-Output ("{0}  {1}  ({2})" -f $status, $Name, $Detail)
    if (-not $Passed) { $failures.Add($Name) }
}

try {
    New-Item -ItemType Directory -Path $workDir | Out-Null
    Write-Output "Server:   $Server"
    Write-Output "Database: $database (throwaway, dropped at the end)"
    Write-Output "Seed rows in database/usage.sql: $seedCount"

    Invoke-Sql -Database 'master' -Query "CREATE DATABASE [$database]"
    $created = $true

    $connected = Invoke-Sql -Database $database -Query 'SELECT DB_NAME()'
    if ($connected -ne $database) { throw "Connected to [$connected], expected [$database]. Stopping." }

    $rowAuditPath = Join-Path $workDir 'rowaudit.sql'
    $usagePath = Join-Path $workDir 'usage.sql'
    New-ScriptCopy -Text $rowAuditBlock -Database $database -DestinationPath $rowAuditPath
    New-ScriptCopy -Text $usageText -Database $database -DestinationPath $usagePath

    Invoke-SqlFile -Database $database -Path $rowAuditPath
    Write-Check 'RowAudit table created from admin.sql' $true 'ok'

    Invoke-SqlFile -Database $database -Path $usagePath
    $countAfterFirst = [int](Invoke-Sql -Database $database -Query 'SELECT COUNT(*) FROM dbo.ModelPrice')
    $auditAfterFirst = [int](Invoke-Sql -Database $database -Query "SELECT COUNT(*) FROM dbo.RowAudit WHERE TableName = 'ModelPrice'")
    Write-Check 'usage.sql ran (first time)' $true "ModelPrice rows: $countAfterFirst"
    Write-Check 'ModelPrice seed count' ($countAfterFirst -eq $seedCount) "expected $seedCount, found $countAfterFirst"
    Write-Check 'RowAudit row per seeded price' ($auditAfterFirst -eq $seedCount) "expected $seedCount, found $auditAfterFirst"

    Invoke-SqlFile -Database $database -Path $usagePath
    $countAfterSecond = [int](Invoke-Sql -Database $database -Query 'SELECT COUNT(*) FROM dbo.ModelPrice')
    $auditAfterSecond = [int](Invoke-Sql -Database $database -Query "SELECT COUNT(*) FROM dbo.RowAudit WHERE TableName = 'ModelPrice'")
    Write-Check 'usage.sql is idempotent (second run)' (($countAfterSecond -eq $countAfterFirst) -and ($auditAfterSecond -eq $auditAfterFirst)) "ModelPrice $countAfterSecond, RowAudit $auditAfterSecond"
}
finally {
    if (Test-Path $workDir) { Remove-Item -Recurse -Force $workDir }
    if ($created) {
        try {
            Invoke-Sql -Database 'master' -Query "IF DB_ID(N'$database') IS NOT NULL BEGIN ALTER DATABASE [$database] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [$database]; END" | Out-Null
            Write-Output "Dropped throwaway database $database"
        }
        catch {
            Write-Output "WARNING: could not drop $database. Drop it by hand: $($_.Exception.Message)"
            $failures.Add('drop database')
        }
    }
}

if ($failures.Count -gt 0) {
    Write-Output ("RESULT: FAILED ({0})" -f ($failures -join ', '))
    exit 1
}
Write-Output 'RESULT: PASSED'
exit 0
