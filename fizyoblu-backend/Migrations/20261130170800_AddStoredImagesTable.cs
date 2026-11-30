using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace fizyoblu_backend.Migrations
{
    /// <inheritdoc />
    public partial class AddStoredImagesTable : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("ALTER TABLE \"Services\" ADD COLUMN IF NOT EXISTS \"ComplianceNotes\" character varying(1000);");

            migrationBuilder.Sql("ALTER TABLE \"BlogPosts\" ADD COLUMN IF NOT EXISTS \"ComplianceNotes\" character varying(1000);");

            migrationBuilder.CreateTable(
                name: "StoredImages",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    FileName = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                    ContentType = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Data = table.Column<byte[]>(type: "bytea", nullable: false),
                    SizeBytes = table.Column<long>(type: "bigint", nullable: false),
                    OriginalSizeBytes = table.Column<long>(type: "bigint", nullable: false),
                    Width = table.Column<int>(type: "integer", nullable: false),
                    Height = table.Column<int>(type: "integer", nullable: false),
                    OriginalWidth = table.Column<int>(type: "integer", nullable: false),
                    OriginalHeight = table.Column<int>(type: "integer", nullable: false),
                    Sha256Hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    UsageCategory = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    IsPublic = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_StoredImages", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_StoredImages_CreatedAt",
                table: "StoredImages",
                column: "CreatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_StoredImages_Sha256Hash",
                table: "StoredImages",
                column: "Sha256Hash");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "StoredImages");

            migrationBuilder.DropColumn(
                name: "ComplianceNotes",
                table: "Services");

            migrationBuilder.DropColumn(
                name: "ComplianceNotes",
                table: "BlogPosts");
        }
    }
}
