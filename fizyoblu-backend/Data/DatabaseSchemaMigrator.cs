using System.Data;
using Microsoft.EntityFrameworkCore;

namespace FizyoBlu.Backend.Data;

/// <summary>
/// Idempotently prepares the database schema across PostgreSQL (EF Core versioned migrations)
/// and SQLite fallback environments without dropping existing tables or data.
/// </summary>
public static class DatabaseSchemaMigrator
{
    public static async Task EnsureSchemaReadyAsync(AppDbContext context, bool usePostgres, ILogger logger)
    {
        if (usePostgres)
        {
            await EnsurePostgreSqlBaselineAsync(context, logger);
            await context.Database.MigrateAsync();
        }
        else
        {
            context.Database.EnsureCreated();
            EnsureSqliteColumn(context, "BlogPosts", "ComplianceNotes");
            EnsureSqliteColumn(context, "Services", "ComplianceNotes");
            await EnsureSqliteStoredImagesTableAsync(context);
        }
    }

    private static async Task EnsurePostgreSqlBaselineAsync(AppDbContext context, ILogger logger)
    {
        var conn = context.Database.GetDbConnection();
        bool wasClosed = conn.State != ConnectionState.Open;
        if (wasClosed) await conn.OpenAsync();

        try
        {
            bool usersExists = await PostgresTableExistsAsync(conn, "Users");
            bool historyExists = await PostgresTableExistsAsync(conn, "__EFMigrationsHistory");

            if (usersExists && !historyExists)
            {
                logger.LogInformation("Mevcut PostgreSQL şeması için __EFMigrationsHistory başlangıç kaydı oluşturuluyor...");

                await using var createCmd = conn.CreateCommand();
                createCmd.CommandText = """
                    CREATE TABLE IF NOT EXISTS "__EFMigrationsHistory" (
                        "MigrationId" character varying(150) NOT NULL,
                        "ProductVersion" character varying(32) NOT NULL,
                        CONSTRAINT "PK___EFMigrationsHistory" PRIMARY KEY ("MigrationId")
                    );
                    """;
                await createCmd.ExecuteNonQueryAsync();

                await using var insertCmd = conn.CreateCommand();
                insertCmd.CommandText = """
                    INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
                    VALUES ('20261120200533_InitialCreate', '9.0.1')
                    ON CONFLICT ("MigrationId") DO NOTHING;
                    """;
                await insertCmd.ExecuteNonQueryAsync();
            }
        }
        finally
        {
            if (wasClosed) await conn.CloseAsync();
        }
    }

    private static async Task<bool> PostgresTableExistsAsync(System.Data.Common.DbConnection conn, string tableName)
    {
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = $"SELECT to_regclass('public.\"{tableName}\"') IS NOT NULL;";
        var result = await cmd.ExecuteScalarAsync();
        return result is bool exists && exists;
    }

    private static void EnsureSqliteColumn(AppDbContext context, string table, string column)
    {
        try
        {
            var conn = context.Database.GetDbConnection();
            bool wasClosed = conn.State != ConnectionState.Open;
            if (wasClosed) conn.Open();

            try
            {
                using var cmd = conn.CreateCommand();
                cmd.CommandText = $"PRAGMA table_info(\"{table}\");";
                using var reader = cmd.ExecuteReader();
                bool exists = false;
                while (reader.Read())
                {
                    if (string.Equals(reader["name"]?.ToString(), column, StringComparison.OrdinalIgnoreCase))
                    {
                        exists = true;
                        break;
                    }
                }
                reader.Close();

                if (!exists)
                {
                    using var alterCmd = conn.CreateCommand();
                    alterCmd.CommandText = $"ALTER TABLE \"{table}\" ADD COLUMN \"{column}\" TEXT;";
                    alterCmd.ExecuteNonQuery();
                }
            }
            finally
            {
                if (wasClosed) conn.Close();
            }
        }
        catch
        {
            // Ignore inspection errors on SQLite
        }
    }

    private static async Task EnsureSqliteStoredImagesTableAsync(AppDbContext context)
    {
        await context.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS "StoredImages" (
                "Id" TEXT NOT NULL PRIMARY KEY,
                "FileName" TEXT NOT NULL,
                "ContentType" TEXT NOT NULL,
                "Data" BLOB NOT NULL,
                "SizeBytes" INTEGER NOT NULL,
                "OriginalSizeBytes" INTEGER NOT NULL,
                "Width" INTEGER NOT NULL,
                "Height" INTEGER NOT NULL,
                "OriginalWidth" INTEGER NOT NULL,
                "OriginalHeight" INTEGER NOT NULL,
                "Sha256Hash" TEXT NOT NULL,
                "UsageCategory" TEXT NULL,
                "IsPublic" INTEGER NOT NULL,
                "CreatedAt" TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS "IX_StoredImages_Sha256Hash" ON "StoredImages" ("Sha256Hash");
            CREATE INDEX IF NOT EXISTS "IX_StoredImages_CreatedAt" ON "StoredImages" ("CreatedAt");
            """);
    }
}
