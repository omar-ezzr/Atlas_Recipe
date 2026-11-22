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
    [Fact]
    public async Task Replacement_rolls_back_recipe_and_comment_deletions_if_verification_fails()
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

        var action = () => RecipeSeeder.ReplaceRowsAsync(context, 1, () => Task.FromResult(new List<Recipie>()), CancellationToken.None);
        await action.Should().ThrowAsync<InvalidOperationException>().WithMessage("*verification failed*");
        context.ChangeTracker.Clear();
        (await context.Recipies.CountAsync()).Should().Be(1);
        (await context.RecipeComments.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task Replacement_rejects_non_development_before_touching_the_database()
    {
        await using var context = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer("Server=localhost,1433;Database=FoodRecipeDb;User Id=unused;Password=unused;TrustServerCertificate=True")
            .Options);
        var action = () => RecipeSeeder.ReplaceDevelopmentCatalogAsync(context, false);
        await action.Should().ThrowAsync<InvalidOperationException>().WithMessage("*only in Development*");
    }

    [Fact]
    public async Task Replacement_rejects_a_different_sql_server_before_connecting()
    {
        await using var context = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer("Server=localhost,1434;Database=FoodRecipeDb;User Id=unused;Password=unused;TrustServerCertificate=True")
            .Options);
        var action = () => RecipeSeeder.ReplaceDevelopmentCatalogAsync(context, true);
        await action.Should().ThrowAsync<InvalidOperationException>().WithMessage("*localhost,1433*");
    }

    [Fact]
    public async Task Replacement_rejects_non_sql_server_without_connecting()
    {
        await using var context = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite("DataSource=:memory:")
            .Options);
        var action = () => RecipeSeeder.ReplaceDevelopmentCatalogAsync(context, true);
        await action.Should().ThrowAsync<InvalidOperationException>().WithMessage("*requires SQL Server*");
        context.Database.GetDbConnection().State.Should().Be(System.Data.ConnectionState.Closed);
    }

    [Fact]
    public async Task Missing_operator_prevents_any_recipe_insertion()
    {
        await using var connection = new SqliteConnection("DataSource=:memory:");
        await connection.OpenAsync();
        await using var context = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(connection).Options);
        await context.Database.EnsureCreatedAsync();
        context.Cuisines.Add(new Cuisine { Id = Guid.NewGuid(), Name = "Moroccan", Slug = "moroccan", CountryCode = "MA", IsActive = true });
        await context.SaveChangesAsync();
        var action = () => RecipeSeeder.SeedAsync(context, new ConfigurationBuilder().Build(), true, Guid.Empty);
        await action.Should().ThrowAsync<InvalidOperationException>().WithMessage("*Operator*");
        (await context.Recipies.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task Empty_catalog_seeds_eighty_operator_owned_recipes_and_restart_preserves_them()
    {
        await using var connection = new SqliteConnection("DataSource=:memory:");
        await connection.OpenAsync();
        await using var context = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(connection).Options);
        await context.Database.EnsureCreatedAsync();
        string[] slugs = ["moroccan", "italian", "french", "japanese", "indian", "lebanese", "mexican", "turkish"];
        foreach (var slug in slugs)
        {
            var cuisine = new Cuisine { Id = Guid.NewGuid(), Name = slug, Slug = slug, CountryCode = "XX", IsActive = true };
            context.Cuisines.Add(cuisine);
            foreach (var region in slug == "italian" ? new[] { "campania", "lombardy", "tuscany" } :
                slug == "japanese" ? new[] { "kansai" } : Array.Empty<string>())
                context.Regions.Add(new Region { Id = Guid.NewGuid(), Name = region, Slug = region, CuisineId = cuisine.Id, Cuisine = cuisine, IsActive = true });
            context.Users.Add(new Users { Id = Guid.NewGuid(), DisplayName = slug, Email = $"{slug}@atlascuisine.example",
                PasswordHash = "hash", Role = "Operator", IsActive = true, IsCuisineOperatorSeed = true, AssignedCuisineId = cuisine.Id });
        }
        foreach (var name in new[] { "Hot Dishes", "Soups", "Breads", "Pastries", "Pasta & Grains", "Salads & Starters", "Desserts" })
            context.Categories.Add(new Category { Id = Guid.NewGuid(), Name = name });
        await context.SaveChangesAsync();
        var configuration = new ConfigurationBuilder().Build();

        await RecipeSeeder.SeedAsync(context, configuration, true, Guid.Empty);
        var initial = await context.Recipies.AsNoTracking().Include(r => r.User).Include(r => r.Ingredients).Include(r => r.Steps).ToListAsync();
        initial.Should().HaveCount(80);
        initial.Should().OnlyContain(r => r.Status == RecipeStatus.Published && r.User.Role == "Operator" &&
            r.User.AssignedCuisineId == r.CuisineId && r.Ingredients.Count >= 6 && r.Steps.Count >= 4 && r.ImageUrl != null);
        initial.GroupBy(r => r.CuisineId).Should().HaveCount(8).And.OnlyContain(group => group.Count() == 10);
        var ids = initial.Select(r => r.Id).ToHashSet();
        var ownership = initial.ToDictionary(r => r.Id, r => r.UserId);
        context.RecipeComments.Add(new RecipeComment { Id = Guid.NewGuid(), RecipeId = initial[0].Id, UserId = initial[0].UserId, Content = "Keep this comment" });
        await context.SaveChangesAsync();
        await RecipeSeeder.RefreshContentAsync(context);
        await RecipeSeeder.RefreshContentAsync(context);
        var refreshed = await context.Recipies.AsNoTracking().ToListAsync();
        refreshed.Should().OnlyContain(r => ownership[r.Id] == r.UserId && r.Status == RecipeStatus.Published);
        (await context.RecipeComments.CountAsync()).Should().Be(1);
        await RecipeSeeder.SeedAsync(context, configuration, true, Guid.Empty);
        (await context.Recipies.Select(r => r.Id).ToListAsync()).Should().BeEquivalentTo(ids);
        (await context.RecipeComments.CountAsync()).Should().Be(1);
    }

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
