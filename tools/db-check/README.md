# db-check

`Check-UsageSchema.ps1` checks the usage schema on a throwaway LocalDB database.

## Run

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools\db-check\Check-UsageSchema.ps1
```

Needs `sqlcmd` on PATH and the LocalDB instance `(localdb)\MSSQLLocalDB`. Windows authentication is used.

## What it does

1. Creates `CmsUsageCheck_<guid>` on the instance.
2. Runs the RowAudit table from `database/admin.sql`, then `database/usage.sql`.
3. Runs `usage.sql` again and checks that nothing changed.
4. Checks that `dbo.ModelPrice` has as many rows as the seed `VALUES` list in `usage.sql`, and that each seeded row has a RowAudit row.
5. Drops the database in a `finally` block, even when a check fails.

## Safety

- Both SQL files start with `USE [CMS]`. The script rewrites every `USE` to the throwaway name in its temporary copies, and refuses to run a file that names another database.
- Every query after `CREATE DATABASE` runs with `-d` set to the throwaway name, and the script checks `DB_NAME()` before it runs any SQL file.
- The script creates and drops only the database it named itself. If the drop fails, it prints the name so you can drop it by hand.
