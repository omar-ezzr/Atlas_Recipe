using Core.Domain.Entities;
using Core.Domain.Enums;
using Infrastructure.Persistence;
using Infrastructure.Seed;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Recep.UnitTests;

public sealed class RecipeResetSafetyTests
{
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Reset_is_blocked_before_deleting_existing_data(bool isDevelopment)
    {
        await using var connection = new SqliteConnection("DataSource=:memory:");
        await connection.OpenAsync();
        await using var context = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(connection).Options);
        await context.Database.EnsureCreatedAsync();
        var userId = Guid.NewGuid();
        var categoryId = Guid.NewGuid();
        var cuisineId = Guid.NewGuid();
        var recipeId = Guid.NewGuid();
        context.Users.Add(new Users { Id = userId, DisplayName = "Cook", Email = "cook@example.test", PasswordHash = "hash" });
        context.Categories.Add(new Category { Id = categoryId, Name = "Soups" });
        context.Cuisines.Add(new Cuisine { Id = cuisineId, Name = "Moroccan", Slug = "moroccan", CountryCode = "MA" });
        context.Recipies.Add(new Recipie { Id = recipeId, Title = "Existing", Description = "Existing recipe", UserId = userId, CategoryId = categoryId, CuisineId = cuisineId, Status = RecipeStatus.Published });
        context.RecipeComments.Add(new RecipeComment { Id = Guid.NewGuid(), RecipeId = recipeId, UserId = userId, Content = "Keep this comment" });
        await context.SaveChangesAsync();
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["RecipeSeed:ResetRecipes"] = "true",
            ["RecipeSeed:SeedRealRecipes"] = "true"
        }).Build();

        var action = () => RecipeSeeder.SeedAsync(context, configuration, isDevelopment, userId);
        await action.Should().ThrowAsync<InvalidOperationException>();
        (await context.Recipies.CountAsync()).Should().Be(1);
        (await context.RecipeComments.CountAsync()).Should().Be(1);
        (await context.Users.CountAsync()).Should().Be(1);
    }
}
