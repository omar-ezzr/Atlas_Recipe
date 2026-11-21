using Core.Domain.Constants;
using Core.Domain.Entities;
using Core.Domain.Enums;
using Infrastructure.Persistence;
using Infrastructure.Repositories;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace API.IntegrationTests;

public sealed class PersonalizedFeedTests
{
    [Fact]
    public async Task Cold_start_ranks_freshness_and_engagement_and_excludes_drafts()
    {
        await using var h = await Harness.CreateAsync();
        var old = h.Recipe(h.CategoryA, h.CuisineA, 90);
        var popular = h.Recipe(h.CategoryB, h.CuisineB, 90);
        var recent = h.Recipe(h.CategoryA, h.CuisineA, 1);
        var draft = h.Recipe(h.CategoryA, h.CuisineA, 0, RecipeStatus.Draft);
        h.Db.RecipeLikes.Add(new RecipeLike { Id = Guid.NewGuid(), UserId = h.Other, RecipeId = popular.Id });
        await h.Db.SaveChangesAsync();
        var result = await h.Feed.GetPersonalizedFeedAsync(h.User, 1, 10);
        Assert.Equal(new[] { recent.Id, popular.Id, old.Id }, result.Items.Select(x => x.Id));
        Assert.DoesNotContain(result.Items, x => x.Id == draft.Id);
        Assert.All(result.Items, x => Assert.False(x.IsFollowingCuisine));
        Assert.Equal(h.CategoryA, result.Items.First().Category.Id);
    }

    [Fact]
    public async Task Followed_cuisine_boosts_rank_but_other_cuisines_remain_eligible()
    {
        await using var h = await Harness.CreateAsync();
        var followed = h.Recipe(h.CategoryA, h.CuisineA, 90);
        var discovery = h.Recipe(h.CategoryA, h.CuisineB, 90);
        h.Db.UserCuisineFollows.Add(new UserCuisineFollow { UserId = h.User, CuisineId = h.CuisineA });
        await h.Db.SaveChangesAsync();
        var result = await h.Feed.GetPersonalizedFeedAsync(h.User, 1, 10);
        Assert.Equal(new[] { followed.Id, discovery.Id }, result.Items.Select(x => x.Id));
        Assert.True(result.Items.First().IsFollowingCuisine);
        Assert.False(result.Items.ElementAt(1).IsFollowingCuisine);
    }

    [Fact]
    public async Task Saves_and_likes_produce_different_rankings_for_different_users()
    {
        await using var h = await Harness.CreateAsync();
        var pastry = h.Recipe(h.CategoryA, h.CuisineA, 90);
        var hot = h.Recipe(h.CategoryB, h.CuisineB, 90);
        h.Db.FavoriteRecipes.Add(new FavoriteRecipe { Id = Guid.NewGuid(), UserId = h.User, RecipeId = pastry.Id });
        h.Db.RecipeLikes.Add(new RecipeLike { Id = Guid.NewGuid(), UserId = h.Other, RecipeId = hot.Id });
        await h.Db.SaveChangesAsync();
        var first = await h.Feed.GetPersonalizedFeedAsync(h.User, 1, 10);
        var second = await h.Feed.GetPersonalizedFeedAsync(h.Other, 1, 10);
        Assert.Equal(pastry.Id, first.Items.First().Id);
        Assert.Equal(hot.Id, second.Items.First().Id);
        Assert.True(first.Items.First().IsFavoriteByCurrentUser);
        Assert.True(second.Items.First().IsLikedByCurrentUser);
    }

    [Fact]
    public async Task Positive_rating_and_distinct_comments_use_recent_interactions_only()
    {
        await using var h = await Harness.CreateAsync();
        var positive = h.Recipe(h.CategoryA, h.CuisineA, 90);
        var repeated = h.Recipe(h.CategoryB, h.CuisineB, 90);
        h.Db.RecipeReviews.AddRange(
            new RecipeReview { Id = Guid.NewGuid(), UserId = h.User, RecipeId = positive.Id, Rating = 5 },
            new RecipeReview { Id = Guid.NewGuid(), UserId = h.User, RecipeId = repeated.Id, Rating = 2 });
        for (var i = 0; i < 10; i++) h.Db.RecipeComments.Add(new RecipeComment { Id = Guid.NewGuid(), UserId = h.User, RecipeId = repeated.Id, Content = "Comment" });
        h.Db.FavoriteRecipes.Add(new FavoriteRecipe { Id = Guid.NewGuid(), UserId = h.User, RecipeId = repeated.Id, CreatedAt = DateTime.UtcNow.AddDays(-181) });
        await h.Db.SaveChangesAsync();
        var result = await h.Feed.GetPersonalizedFeedAsync(h.User, 1, 10);
        Assert.Equal(positive.Id, result.Items.First().Id);
        Assert.Equal(10, result.Items.Single(x => x.Id == repeated.Id).CommentCount);
    }

    [Fact]
    public async Task Only_the_top_three_categories_receive_their_preference_weights()
    {
        await using var h = await Harness.CreateAsync();
        var categoryC = Guid.NewGuid();
        var categoryD = Guid.NewGuid();
        h.Db.Categories.AddRange(new Category { Id = categoryC, Name = "Breads" }, new Category { Id = categoryD, Name = "Salads" });
        var first = h.Recipe(h.CategoryA, h.CuisineA, 90);
        var second = h.Recipe(h.CategoryB, h.CuisineA, 90);
        var third = h.Recipe(categoryC, h.CuisineA, 90);
        var fourth = h.Recipe(categoryD, h.CuisineA, 90);
        h.Db.FavoriteRecipes.Add(new FavoriteRecipe { Id = Guid.NewGuid(), UserId = h.User, RecipeId = first.Id });
        h.Db.RecipeReviews.Add(new RecipeReview { Id = Guid.NewGuid(), UserId = h.User, RecipeId = second.Id, Rating = 4 });
        h.Db.RecipeLikes.Add(new RecipeLike { Id = Guid.NewGuid(), UserId = h.User, RecipeId = third.Id });
        h.Db.RecipeComments.Add(new RecipeComment { Id = Guid.NewGuid(), UserId = h.User, RecipeId = fourth.Id, Content = "Nice" });
        await h.Db.SaveChangesAsync();
        var result = await h.Feed.GetPersonalizedFeedAsync(h.User, 1, 10);
        Assert.Equal(new[] { first.Id, second.Id, third.Id, fourth.Id }, result.Items.Select(x => x.Id));
    }

    [Fact]
    public async Task Capped_popularity_cannot_overwhelm_category_interest_and_pages_are_stable()
    {
        await using var h = await Harness.CreateAsync();
        var preferred = h.Recipe(h.CategoryA, h.CuisineA, 90);
        var popular = h.Recipe(h.CategoryB, h.CuisineB, 92);
        var capped = h.Recipe(h.CategoryB, h.CuisineB, 91);
        h.Db.RecipeLikes.Add(new RecipeLike { Id = Guid.NewGuid(), UserId = h.User, RecipeId = preferred.Id });
        for (var i = 0; i < 8; i++)
        {
            var id = Guid.NewGuid();
            h.Db.Users.Add(new Users { Id = id, DisplayName = $"person{i}", Email = $"person{i}@test.example", PasswordHash = "hash", Role = AppRoles.User });
            foreach (var recipe in i < 5 ? new[] { popular, capped } : new[] { popular })
            {
                h.Db.RecipeLikes.Add(new RecipeLike { Id = Guid.NewGuid(), UserId = id, RecipeId = recipe.Id });
                h.Db.FavoriteRecipes.Add(new FavoriteRecipe { Id = Guid.NewGuid(), UserId = id, RecipeId = recipe.Id });
                h.Db.RecipeReviews.Add(new RecipeReview { Id = Guid.NewGuid(), UserId = id, RecipeId = recipe.Id, Rating = 5 });
                h.Db.RecipeComments.Add(new RecipeComment { Id = Guid.NewGuid(), UserId = id, RecipeId = recipe.Id, Content = "Nice" });
            }
        }
        await h.Db.SaveChangesAsync();
        var all = await h.Feed.GetPersonalizedFeedAsync(h.User, 1, 10);
        Assert.Equal(new[] { preferred.Id, capped.Id, popular.Id }, all.Items.Select(x => x.Id));
        var first = await h.Feed.GetPersonalizedFeedAsync(h.User, 1, 1);
        var second = await h.Feed.GetPersonalizedFeedAsync(h.User, 2, 1);
        Assert.Equal(3, first.Total);
        Assert.Equal(preferred.Id, Assert.Single(first.Items).Id);
        Assert.Equal(capped.Id, Assert.Single(second.Items).Id);
        Assert.Empty((await h.Feed.GetPersonalizedFeedAsync(h.User, int.MaxValue, 50)).Items);
        Assert.Equal(50, (await h.Feed.GetPersonalizedFeedAsync(h.User, 1, 100)).PageSize);
    }

    private sealed class Harness : IAsyncDisposable
    {
        private readonly SqliteConnection _connection = new("DataSource=:memory:");
        public AppDbContext Db { get; private set; } = null!;
        public FeedRepository Feed { get; private set; } = null!;
        public Guid User { get; } = Guid.NewGuid();
        public Guid Other { get; } = Guid.NewGuid();
        public Guid CategoryA { get; } = Guid.NewGuid();
        public Guid CategoryB { get; } = Guid.NewGuid();
        public Guid CuisineA { get; } = Guid.NewGuid();
        public Guid CuisineB { get; } = Guid.NewGuid();

        public static async Task<Harness> CreateAsync()
        {
            var h = new Harness();
            await h._connection.OpenAsync();
            h.Db = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(h._connection).Options);
            await h.Db.Database.EnsureCreatedAsync();
            h.Db.Users.AddRange(
                new Users { Id = h.User, DisplayName = "User", Email = "user@test.example", PasswordHash = "hash", Role = AppRoles.User },
                new Users { Id = h.Other, DisplayName = "Other", Email = "other@test.example", PasswordHash = "hash", Role = AppRoles.User });
            h.Db.Categories.AddRange(new Category { Id = h.CategoryA, Name = "Pastries" }, new Category { Id = h.CategoryB, Name = "Hot Dishes" });
            h.Db.Cuisines.AddRange(new Cuisine { Id = h.CuisineA, Name = "Moroccan", Slug = "moroccan", CountryCode = "MA" }, new Cuisine { Id = h.CuisineB, Name = "Italian", Slug = "italian", CountryCode = "IT" });
            await h.Db.SaveChangesAsync();
            h.Feed = new FeedRepository(h.Db);
            return h;
        }

        public Recipie Recipe(Guid category, Guid cuisine, int daysOld, RecipeStatus status = RecipeStatus.Published)
        {
            var item = new Recipie { Id = Guid.NewGuid(), Title = Guid.NewGuid().ToString(), Description = "Test", UserId = Other, CategoryId = category, CuisineId = cuisine, Status = status, CreatedAt = DateTime.UtcNow.AddDays(-daysOld) };
            Db.Recipies.Add(item);
            return item;
        }

        public async ValueTask DisposeAsync() { await Db.DisposeAsync(); await _connection.DisposeAsync(); }
    }
}

public sealed class PersonalizedFeedApiTests(RecipeApiFactory factory) : IClassFixture<RecipeApiFactory>
{
    [Fact]
    public async Task Anonymous_requests_are_rejected()
    {
        using var client = factory.CreateClient();
        Assert.Equal(System.Net.HttpStatusCode.Unauthorized, (await client.GetAsync("/api/feed")).StatusCode);
    }
}

public sealed class PersonalizedFeedSqlServerTranslationTests
{
    [Fact]
    public async Task Ranking_query_translates_to_sql_server_before_paging()
    {
        var interceptor = new SqlCaptureInterceptor();
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer("Server=localhost;Database=NotUsed;User Id=test;Password=NotUsed123;TrustServerCertificate=True")
            .AddInterceptors(new NoConnectionInterceptor(), interceptor).Options;
        await using var db = new AppDbContext(options);
        var error = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            new FeedRepository(db).GetPersonalizedFeedAsync(Guid.NewGuid(), 1, 10));
        Assert.Equal("SQL captured", error.Message);
        Assert.Contains("ORDER BY", interceptor.RankingSql, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("OFFSET", interceptor.RankingSql, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("RecipeLikes", interceptor.RankingSql, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("RecipeComments", interceptor.RankingSql, StringComparison.OrdinalIgnoreCase);
    }

    private sealed class NoConnectionInterceptor : Microsoft.EntityFrameworkCore.Diagnostics.DbConnectionInterceptor
    {
        public override ValueTask<Microsoft.EntityFrameworkCore.Diagnostics.InterceptionResult> ConnectionOpeningAsync(
            System.Data.Common.DbConnection connection, Microsoft.EntityFrameworkCore.Diagnostics.ConnectionEventData eventData,
            Microsoft.EntityFrameworkCore.Diagnostics.InterceptionResult result, CancellationToken cancellationToken = default) =>
            ValueTask.FromResult(Microsoft.EntityFrameworkCore.Diagnostics.InterceptionResult.Suppress());
    }

    private sealed class SqlCaptureInterceptor : Microsoft.EntityFrameworkCore.Diagnostics.DbCommandInterceptor
    {
        private int _commandCount;
        public string RankingSql { get; private set; } = "";

        public override ValueTask<Microsoft.EntityFrameworkCore.Diagnostics.InterceptionResult<System.Data.Common.DbDataReader>> ReaderExecutingAsync(
            System.Data.Common.DbCommand command, Microsoft.EntityFrameworkCore.Diagnostics.CommandEventData eventData,
            Microsoft.EntityFrameworkCore.Diagnostics.InterceptionResult<System.Data.Common.DbDataReader> result,
            CancellationToken cancellationToken = default)
        {
            _commandCount++;
            if (_commandCount == 3)
            {
                RankingSql = command.CommandText;
                throw new InvalidOperationException("SQL captured");
            }
            var table = new System.Data.DataTable();
            if (_commandCount == 1) table.Columns.Add("CategoryId", typeof(Guid));
            else { table.Columns.Add("Count", typeof(int)); table.Rows.Add(1); }
            return ValueTask.FromResult(Microsoft.EntityFrameworkCore.Diagnostics.InterceptionResult<System.Data.Common.DbDataReader>.SuppressWithResult(table.CreateDataReader()));
        }
    }
}
