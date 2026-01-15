using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Invo.Migrations
{
    /// <inheritdoc />
    public partial class SeedUsers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Users_Username",
                table: "Users");

            migrationBuilder.AlterColumn<string>(
                name: "Username",
                table: "Users",
                type: "text",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(100)",
                oldMaxLength: 100);

            migrationBuilder.InsertData(
                table: "Users",
                columns: new[] { "Id", "CreatedAt", "PasswordHash", "Role", "Username" },
                values: new object[,]
                {
                    { new Guid("0ab35252-ab9b-4afb-96ca-29920473ffdc"), new DateTime(2026, 1, 14, 13, 23, 39, 118, DateTimeKind.Utc).AddTicks(2438), "$2a$11$CoiNxozlQibgJBhShaxv/.qMbqih2tAfLovE6Bu03eF8WEtNDHRTK", 1, "admin1" },
                    { new Guid("9d3617be-a274-491b-8deb-b094b785e288"), new DateTime(2026, 1, 14, 13, 23, 39, 118, DateTimeKind.Utc).AddTicks(2471), "$2a$11$CoiNxozlQibgJBhShaxv/.qMbqih2tAfLovE6Bu03eF8WEtNDHRTK", 1, "admin2" },
                    { new Guid("a18337a7-9289-4526-b9e4-4946da37d494"), new DateTime(2026, 1, 14, 13, 23, 39, 118, DateTimeKind.Utc).AddTicks(2473), "$2a$11$CoiNxozlQibgJBhShaxv/.qMbqih2tAfLovE6Bu03eF8WEtNDHRTK", 2, "staff1" },
                    { new Guid("e5129f06-4e4a-4a7c-a5ed-f2f8ec131a80"), new DateTime(2026, 1, 14, 13, 23, 39, 118, DateTimeKind.Utc).AddTicks(2474), "$2a$11$CoiNxozlQibgJBhShaxv/.qMbqih2tAfLovE6Bu03eF8WEtNDHRTK", 2, "staff2" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "Users",
                keyColumn: "Id",
                keyValue: new Guid("0ab35252-ab9b-4afb-96ca-29920473ffdc"));

            migrationBuilder.DeleteData(
                table: "Users",
                keyColumn: "Id",
                keyValue: new Guid("9d3617be-a274-491b-8deb-b094b785e288"));

            migrationBuilder.DeleteData(
                table: "Users",
                keyColumn: "Id",
                keyValue: new Guid("a18337a7-9289-4526-b9e4-4946da37d494"));

            migrationBuilder.DeleteData(
                table: "Users",
                keyColumn: "Id",
                keyValue: new Guid("e5129f06-4e4a-4a7c-a5ed-f2f8ec131a80"));

            migrationBuilder.AlterColumn<string>(
                name: "Username",
                table: "Users",
                type: "character varying(100)",
                maxLength: 100,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.CreateIndex(
                name: "IX_Users_Username",
                table: "Users",
                column: "Username",
                unique: true);
        }
    }
}
