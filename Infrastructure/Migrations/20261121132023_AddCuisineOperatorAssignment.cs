using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddCuisineOperatorAssignment : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "AssignedCuisineId",
                table: "Users",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsCuisineOperatorSeed",
                table: "Users",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateIndex(
                name: "IX_Users_AssignedCuisineId",
                table: "Users",
                column: "AssignedCuisineId",
                unique: true,
                filter: "[IsCuisineOperatorSeed] = 1 AND [AssignedCuisineId] IS NOT NULL");

            migrationBuilder.AddForeignKey(
                name: "FK_Users_Cuisines_AssignedCuisineId",
                table: "Users",
                column: "AssignedCuisineId",
                principalTable: "Cuisines",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Users_Cuisines_AssignedCuisineId",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_Users_AssignedCuisineId",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "AssignedCuisineId",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "IsCuisineOperatorSeed",
                table: "Users");
        }
    }
}
