using System.Text.Json;
using Core.Constants;
using Core.Entities;
using Core.Enums;
using Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace Infrastructure.Seed;

public static class RecipeSeeder
{
    private static readonly string[] CuisineSlugs =
        ["moroccan", "italian", "french", "japanese", "indian", "lebanese", "mexican", "turkish"];
    private static readonly HashSet<string> CategoryNames = new(StringComparer.OrdinalIgnoreCase)
        { "Hot Dishes", "Soups", "Breads", "Pastries", "Pasta & Grains", "Salads & Starters", "Desserts" };

    public static async Task SeedAsync(AppDbContext context, IConfiguration configuration, bool isDevelopment,
        Guid systemUserId, CancellationToken cancellationToken = default)
    {
        if (bool.TryParse(configuration["RecipeSeed:ResetRecipes"], out var reset) && reset)
        {
            if (!isDevelopment) throw new InvalidOperationException("Recipe reset is allowed only in Development.");
            throw new InvalidOperationException("Recipe reset is disabled until the replacement catalog, images, target database, and backup have been validated.");
        }

        if (!isDevelopment) return;

        if (bool.TryParse(configuration["RecipeSeed:SeedRealRecipes"], out var enabled) && !enabled) return;

        // Never alter an existing catalog or recreate legacy system-owned recipes on startup.
        if (await context.Recipies.AsNoTracking().AnyAsync(cancellationToken)) return;

        var definitions = LoadDefinitions();
        var recipes = await PrepareRecipesAsync(context, definitions, cancellationToken);
        await context.Recipies.AddRangeAsync(recipes, cancellationToken);
        await context.SaveChangesAsync(cancellationToken);
    }

    // Explicitly invoked; validates the entire target set before changing any content.
    public static async Task RefreshDevelopmentContentAsync(AppDbContext context, bool isDevelopment,
        CancellationToken cancellationToken = default)
    {
        if (!isDevelopment) throw new InvalidOperationException("Content refresh is allowed only in Development.");
        if (!context.Database.IsSqlServer()) throw new InvalidOperationException("Content refresh requires SQL Server.");
        var connection = new SqlConnectionStringBuilder(context.Database.GetConnectionString());
        if (!connection.DataSource.Equals("localhost,1433", StringComparison.OrdinalIgnoreCase) ||
            !connection.InitialCatalog.Equals("FoodRecipeDb", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Content refresh is restricted to FoodRecipeDb on localhost,1433.");
        await RefreshContentAsync(context, cancellationToken);
    }

    internal static async Task RefreshContentAsync(AppDbContext context, CancellationToken cancellationToken = default)
    {
        var definitions = LoadDefinitions();
        var strategy = context.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            context.ChangeTracker.Clear();
            await using var transaction = await context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, cancellationToken);
            var candidates = await context.Recipies.Include(r => r.Cuisine).Include(r => r.User).Include(r => r.Steps)
                .Where(r => r.User.IsCuisineOperatorSeed).ToListAsync(cancellationToken);
            var matches = new List<(Recipie Recipe, RecipeDefinition Definition)>();
            foreach (var definition in definitions)
            {
                var found = candidates.Where(r => r.Title.Equals(definition.Title, StringComparison.OrdinalIgnoreCase)
                    && r.Cuisine.Slug.Equals(definition.Cuisine, StringComparison.OrdinalIgnoreCase)
                    && r.User.AssignedCuisineId == r.CuisineId && r.User.Role == AppRoles.Operator
                    && r.User.Email.Equals($"{definition.Cuisine}@atlascuisine.example", StringComparison.OrdinalIgnoreCase)).ToList();
                if (found.Count != 1)
                    throw new InvalidOperationException($"Expected one seeded operator recipe for '{definition.Cuisine}/{definition.Title}', found {found.Count}; no content was changed.");
                matches.Add((found[0], definition));
            }
            foreach (var (recipe, definition) in matches)
            {
                recipe.Description = definition.Description;
                recipe.OriginDescription = definition.Origin;
                recipe.VideoUrl = definition.VideoUrl;
                var existing = recipe.Steps.OrderBy(s => s.StepNumber).ToList();
                for (var i = 0; i < definition.Steps.Count; i++)
                {
                    if (i < existing.Count) { existing[i].StepNumber = i + 1; existing[i].Instruction = definition.Steps[i]; }
                    else recipe.Steps.Add(new RecipieStep { Id = Guid.NewGuid(), RecipeId = recipe.Id, StepNumber = i + 1, Instruction = definition.Steps[i], CreatedAt = DateTime.UtcNow });
                }
                foreach (var extra in existing.Skip(definition.Steps.Count)) context.RecipeSteps.Remove(extra);
            }
            await context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        });
    }

    private static List<RecipeDefinition> LoadDefinitions()
    {
        var assembly = typeof(RecipeSeeder).Assembly;
        var definitions = new List<RecipeDefinition>();
        var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
        foreach (var slug in CuisineSlugs)
        {
            var resource = $"Infrastructure.Seed.Catalog.{slug}.json";
            using var stream = assembly.GetManifestResourceStream(resource)
                ?? throw new InvalidOperationException($"Missing recipe catalog {slug}.");
            var entries = JsonSerializer.Deserialize<List<RecipeDefinition>>(stream, options)
                ?? throw new InvalidOperationException($"Invalid recipe catalog {slug}.");
            if (entries.Count != 10 || entries.Any(entry => !string.Equals(entry.Cuisine, slug, StringComparison.OrdinalIgnoreCase)))
                throw new InvalidOperationException($"Recipe catalog {slug} must contain ten recipes for that cuisine.");
            definitions.AddRange(entries);
        }
        if (definitions.Count != 80 || definitions.Select(d => $"{d.Cuisine.Trim()}:{d.Title.Trim()}")
            .Distinct(StringComparer.OrdinalIgnoreCase).Count() != 80)
            throw new InvalidOperationException("Recipe catalog must contain eighty distinct cuisine and title pairs.");
        foreach (var definition in definitions)
        {
            if (string.IsNullOrWhiteSpace(definition.Title) || string.IsNullOrWhiteSpace(definition.Description) ||
                string.IsNullOrWhiteSpace(definition.Origin) || string.IsNullOrWhiteSpace(definition.TraditionalName) ||
                string.IsNullOrWhiteSpace(definition.Occasion) || !CategoryNames.Contains(definition.Category) ||
                definition.Minutes <= 0 || !Enum.TryParse<DifficultyLevel>(definition.Difficulty, true, out var difficulty) ||
                !Enum.IsDefined(difficulty) || definition.Ingredients.Count < 6 || definition.Steps.Count < 4 ||
                definition.Ingredients.Any(i => i.Count != 2 || i.Any(string.IsNullOrWhiteSpace)) ||
                definition.Steps.Any(string.IsNullOrWhiteSpace))
                throw new InvalidOperationException($"Invalid recipe definition '{definition.Title}'.");
            ValidateImage(definition.Image);
        }
        return definitions;
    }

    private static void ValidateImage(string filename)
    {
        var path = FindImage(filename);
        using var image = File.OpenRead(path);
        if (image.Length < 4 || image.ReadByte() != 0xff || image.ReadByte() != 0xd8)
            throw new InvalidOperationException($"Catalog image '{filename}' is not a JPEG.");
    }

    private static string FindImage(string filename)
    {
        if (string.IsNullOrWhiteSpace(filename) || Path.GetFileName(filename) != filename || !filename.EndsWith(".jpg", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Invalid catalog image filename.");
        string? path = null;
        foreach (var root in new[] { Directory.GetCurrentDirectory(), AppContext.BaseDirectory })
        {
            var directory = new DirectoryInfo(root);
            while (directory != null && path == null)
            {
                var paths = new[] { Path.Combine(directory.FullName, "wwwroot", "images", "recipes", filename),
                    Path.Combine(directory.FullName, "API", "wwwroot", "images", "recipes", filename) };
                path = paths.FirstOrDefault(File.Exists);
                directory = directory.Parent;
            }
            if (path != null) break;
        }
        return path ?? throw new InvalidOperationException($"Catalog image '{filename}' is missing.");
    }

    private static async Task<List<Recipie>> PrepareRecipesAsync(AppDbContext context, List<RecipeDefinition> definitions, CancellationToken cancellationToken)
    {
        var cuisines = await context.Cuisines.AsNoTracking().Where(c => c.IsActive).ToListAsync(cancellationToken);
        var categories = await context.Categories.AsNoTracking().ToListAsync(cancellationToken);
        var operators = await context.Users.AsNoTracking().Where(u => u.IsCuisineOperatorSeed).ToListAsync(cancellationToken);
        var regions = await context.Regions.AsNoTracking().Where(r => r.IsActive).ToListAsync(cancellationToken);
        var now = DateTime.UtcNow;
        var recipes = new List<Recipie>();
        foreach (var definition in definitions)
        {
            var cuisine = cuisines.SingleOrDefault(c => c.Slug.Equals(definition.Cuisine, StringComparison.OrdinalIgnoreCase))
                ?? throw new InvalidOperationException($"Missing active cuisine '{definition.Cuisine}'.");
            var owner = operators.SingleOrDefault(u => u.AssignedCuisineId == cuisine.Id && u.IsActive &&
                u.Role == AppRoles.Operator && u.Email.Equals($"{definition.Cuisine}@atlascuisine.example", StringComparison.OrdinalIgnoreCase))
                ?? throw new InvalidOperationException($"Missing or invalid seeded Operator for '{definition.Cuisine}'.");
            var category = categories.SingleOrDefault(c => c.Name.Equals(definition.Category, StringComparison.OrdinalIgnoreCase))
                ?? throw new InvalidOperationException($"Missing category '{definition.Category}'.");
            var regionId = definition.Region == null ? (Guid?)null :
                (regions.SingleOrDefault(r => r.CuisineId == cuisine.Id && r.Slug.Equals(definition.Region, StringComparison.OrdinalIgnoreCase))
                ?? throw new InvalidOperationException($"Missing active region '{definition.Region}' for '{definition.Cuisine}'.")).Id;
            recipes.Add(new Recipie
            {
                Id = Guid.NewGuid(), Title = definition.Title, Description = definition.Description,
                CuisineId = cuisine.Id, RegionId = regionId, CategoryId = category.Id, UserId = owner.Id, Status = RecipeStatus.Published,
                PreparationTimeMinutes = definition.Minutes, Difficulty = Enum.Parse<DifficultyLevel>(definition.Difficulty, true),
                TraditionalName = definition.TraditionalName, OriginDescription = definition.Origin,
                IsTraditional = definition.Traditional, ServingOccasion = definition.Occasion,
                ImageUrl = "/images/recipes/" + definition.Image, VideoUrl = definition.VideoUrl, CreatedAt = now,
                Ingredients = definition.Ingredients.Select(i => new Ingredient { Id = Guid.NewGuid(), Name = i[0], Quantity = i[1], CreatedAt = now }).ToList(),
                Steps = definition.Steps.Select((s, i) => new RecipieStep { Id = Guid.NewGuid(), StepNumber = i + 1, Instruction = s, CreatedAt = now }).ToList()
            });
        }
        return recipes;
    }

    private sealed class RecipeDefinition
    {
        public string Title { get; set; } = "";
        public string Description { get; set; } = "";
        public string Cuisine { get; set; } = "";
        public string Category { get; set; } = "";
        public string? Region { get; set; }
        public string Image { get; set; } = "";
        public string? VideoUrl { get; set; }
        public int Minutes { get; set; }
        public string Difficulty { get; set; } = "";
        public string TraditionalName { get; set; } = "";
        public string Origin { get; set; } = "";
        public bool Traditional { get; set; }
        public string Occasion { get; set; } = "";
        public List<List<string>> Ingredients { get; set; } = [];
        public List<string> Steps { get; set; } = [];
    }
}
