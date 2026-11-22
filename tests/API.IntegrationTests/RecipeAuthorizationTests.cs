using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using Core.Application.DTO.Auth;
using Core.Application.DTO.Recipe;
using Core.Application.DTO.Users;
using Core.Application.Security;
using Core.Domain.Constants;
using Core.Domain.Entities;
using Core.Domain.Enums;
using Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;

namespace API.IntegrationTests;

public sealed class RecipeAuthorizationTests : IClassFixture<RecipeApiFactory>
{
    private readonly RecipeApiFactory _factory;

    public RecipeAuthorizationTests(RecipeApiFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Anonymous_user_cannot_create_update_or_delete_recipes()
    {
        var client = _factory.CreateClient();
        var recipeId = await _factory.CreateRecipeAsync(_factory.UserId);

        var create = await client.PostAsJsonAsync("/api/Recipes", _factory.CreateRecipeRequest());
        var update = await client.PutAsJsonAsync($"/api/Recipes/{recipeId}", _factory.CreateRecipeRequest());
        var delete = await client.DeleteAsync($"/api/Recipes/{recipeId}");

        Assert.Equal(HttpStatusCode.Unauthorized, create.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, update.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, delete.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/Recipes")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync($"/api/Recipes/{recipeId}/media", new MultipartFormDataContent())).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.DeleteAsync($"/api/Recipes/{recipeId}/media/{Guid.NewGuid()}")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PutAsync($"/api/Recipes/{recipeId}/media/{Guid.NewGuid()}/main", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PutAsJsonAsync($"/api/Recipes/{recipeId}/media/order", new { mediaIds = Array.Empty<Guid>() })).StatusCode);
    }

    [Theory]
    [InlineData(AppRoles.User)]
    [InlineData(AppRoles.Operator)]
    public async Task Non_admin_cannot_write_recipes_or_manage_media(string role)
    {
        var client = _factory.CreateClientForRole(role);
        var ownerId = role == AppRoles.User ? _factory.UserId : _factory.OperatorId;
        var id = await _factory.CreateRecipeAsync(ownerId);
        var mediaId = Guid.NewGuid();
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsJsonAsync("/api/Recipes", _factory.CreateRecipeRequest())).StatusCode);
        if (role == AppRoles.User)
        {
            Assert.Equal(HttpStatusCode.Forbidden, (await client.PutAsJsonAsync($"/api/Recipes/{id}", _factory.CreateRecipeRequest())).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await client.DeleteAsync($"/api/Recipes/{id}")).StatusCode);
        }
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsync($"/api/Recipes/{id}/media", new MultipartFormDataContent())).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.DeleteAsync($"/api/Recipes/{id}/media/{mediaId}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PutAsync($"/api/Recipes/{id}/media/{mediaId}/main", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PutAsJsonAsync($"/api/Recipes/{id}/media/order", new { mediaIds = new[] { mediaId } })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/Recipes/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/Recipes/paged")).StatusCode);
    }

    [Fact]
    public async Task Operator_can_manage_only_own_recipes_and_access_only_own_drafts()
    {
        var own = await _factory.CreateRecipeAsync(_factory.OperatorId);
        var other = await _factory.CreateRecipeAsync(_factory.UserId);
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        (await db.Recipies.SingleAsync(r => r.Id == own)).Status = RecipeStatus.Draft;
        (await db.Recipies.SingleAsync(r => r.Id == other)).Status = RecipeStatus.Draft;
        await db.SaveChangesAsync();
        using var op = _factory.CreateClientForRole(AppRoles.Operator);
        using var user = _factory.CreateClientForRole(AppRoles.User);
        using var guest = _factory.CreateClient();
        Assert.Equal(HttpStatusCode.OK, (await op.GetAsync($"/api/recipes/{own}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await op.GetAsync($"/api/recipes/{other}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await user.GetAsync($"/api/recipes/{other}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await guest.GetAsync($"/api/recipes/{own}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await op.PutAsJsonAsync($"/api/recipes/{other}", _factory.CreateRecipeRequest())).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await op.DeleteAsync($"/api/recipes/{other}")).StatusCode);
        var outside = _factory.CreateRecipeRequest();
        outside.CuisineId = Guid.NewGuid();
        Assert.Equal(HttpStatusCode.Forbidden, (await op.PutAsJsonAsync($"/api/recipes/{own}", outside)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await op.PutAsJsonAsync($"/api/recipes/{own}", _factory.CreateRecipeRequest())).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await op.DeleteAsync($"/api/recipes/{own}")).StatusCode);
    }

    [Fact]
    public async Task Admin_can_create_recipe_assigned_to_self()
    {
        var client = _factory.CreateClientForRole(AppRoles.Admin);
        var response = await client.PostAsJsonAsync("/api/Recipes", _factory.CreateRecipeRequest());
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await response.Content.ReadFromJsonAsync<RecipieDto>();
        Assert.Equal(_factory.AdminId, created!.Author.Id);
    }

    [Fact]
    public async Task Other_user_cannot_update_or_delete_owner_recipe()
    {
        var otherId = await _factory.CreateUserAsync($"other-{Guid.NewGuid():N}@example.com", AppRoles.User);
        var client = _factory.CreateClientForUser(otherId, AppRoles.User);
        var recipeId = await _factory.CreateRecipeAsync(_factory.UserId);

        var update = await client.PutAsJsonAsync($"/api/Recipes/{recipeId}", _factory.CreateRecipeRequest(DifficultyLevel.Hard));
        var delete = await client.DeleteAsync($"/api/Recipes/{recipeId}");

        Assert.Equal(HttpStatusCode.Forbidden, update.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, delete.StatusCode);
    }

    [Fact]
    public async Task Admin_can_update_and_delete_any_recipe()
    {
        var client = _factory.CreateClientForRole(AppRoles.Admin);
        var recipeId = await _factory.CreateRecipeAsync(_factory.UserId);

        var update = await client.PutAsJsonAsync($"/api/Recipes/{recipeId}", _factory.CreateRecipeRequest(DifficultyLevel.Hard));
        var delete = await client.DeleteAsync($"/api/Recipes/{recipeId}");

        Assert.True(update.IsSuccessStatusCode);
        Assert.True(delete.IsSuccessStatusCode);
    }

    [Fact]
    public async Task Admin_video_endpoint_changes_only_video_url()
    {
        var id = await _factory.CreateRecipeAsync(_factory.UserId);
        var path = $"/api/recipes/{id}/video";
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.Ingredients.Add(new Ingredient { Id = Guid.NewGuid(), RecipeId = id, Name = "Salt", Quantity = "1 tsp" });
            db.RecipeSteps.Add(new RecipieStep { Id = Guid.NewGuid(), RecipeId = id, StepNumber = 1, Instruction = "Simmer" });
            await db.SaveChangesAsync();
        }
        using var anonymous = _factory.CreateClient();
        using var user = _factory.CreateClientForRole(AppRoles.User);
        using var admin = _factory.CreateClientForRole(AppRoles.Admin);
        var payload = new { videoUrl = "https://www.youtube.com/watch?v=abcdefghijk" };
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.PutAsJsonAsync(path, payload)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await user.PutAsJsonAsync(path, payload)).StatusCode);
        var before = await admin.GetFromJsonAsync<System.Text.Json.Nodes.JsonObject>($"/api/recipes/{id}");
        foreach (var url in new[] { payload.videoUrl, "https://www.dailymotion.com/video/x123abc", "https://vimeo.com/123456", "https://video.example.org/demo" })
        {
            var response = await admin.PutAsJsonAsync(path, new { videoUrl = url });
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var updated = await response.Content.ReadFromJsonAsync<System.Text.Json.Nodes.JsonObject>();
            Assert.Equal(url, (string?)updated!["videoUrl"]);
            updated.Remove("videoUrl");
            before!.Remove("videoUrl");
            Assert.True(System.Text.Json.Nodes.JsonNode.DeepEquals(before, updated));
        }
        foreach (var invalid in new[] { "http://example.com/video", "https://user:pass@example.com", "https://localhost/video", "https://10.0.0.1/video", "<iframe></iframe>" })
            Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync(path, new { videoUrl = invalid })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.PutAsJsonAsync($"/api/recipes/{Guid.NewGuid()}/video", payload)).StatusCode);
        var removed = await admin.PutAsJsonAsync(path, new { videoUrl = (string?)null });
        Assert.Equal(HttpStatusCode.OK, removed.StatusCode);
        Assert.Null((await removed.Content.ReadFromJsonAsync<RecipieDto>())!.VideoUrl);
        Assert.Null((await admin.GetFromJsonAsync<RecipieDto>($"/api/recipes/{id}"))!.VideoUrl);
    }

    [Fact]
    public async Task Operator_can_manage_only_videos_in_their_active_assigned_cuisine()
    {
        var turkishId = Guid.NewGuid();
        var operatorId = await _factory.CreateUserAsync($"video-operator-{Guid.NewGuid():N}@example.com", AppRoles.Operator);
        var unassignedId = await _factory.CreateUserAsync($"video-unassigned-{Guid.NewGuid():N}@example.com", AppRoles.Operator);
        var turkishRecipe = await _factory.CreateRecipeAsync(_factory.UserId);
        var moroccanRecipe = await _factory.CreateRecipeAsync(_factory.UserId);
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.Cuisines.Add(new Cuisine { Id = turkishId, Name = "Turkish", Slug = $"turkish-{turkishId:N}", CountryCode = "TR" });
            (await db.Users.SingleAsync(u => u.Id == operatorId)).AssignedCuisineId = turkishId;
            (await db.Users.SingleAsync(u => u.Id == unassignedId)).AssignedCuisineId = null;
            (await db.Recipies.SingleAsync(r => r.Id == turkishRecipe)).CuisineId = turkishId;
            await db.SaveChangesAsync();
        }
        using var operatorClient = _factory.CreateClientForUser(operatorId, AppRoles.Operator);
        using var unassigned = _factory.CreateClientForUser(unassignedId, AppRoles.Operator);
        using var admin = _factory.CreateClientForRole(AppRoles.Admin);
        var before = await admin.GetFromJsonAsync<System.Text.Json.Nodes.JsonObject>($"/api/recipes/{turkishRecipe}");
        foreach (var url in new[] { "https://youtu.be/abcdefghijk", "https://vimeo.com/123456" })
        {
            var response = await operatorClient.PutAsJsonAsync($"/api/recipes/{turkishRecipe}/video", new { videoUrl = url, cuisineId = _factory.CuisineId, description = "Changed", status = 0 });
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var updated = await response.Content.ReadFromJsonAsync<System.Text.Json.Nodes.JsonObject>();
            Assert.Equal(url, (string?)updated!["videoUrl"]);
            updated.Remove("videoUrl");
            before!.Remove("videoUrl");
            Assert.True(System.Text.Json.Nodes.JsonNode.DeepEquals(before, updated));
        }
        Assert.Equal(HttpStatusCode.Forbidden, (await operatorClient.PutAsJsonAsync($"/api/recipes/{moroccanRecipe}/video", new { videoUrl = "not a url", cuisineId = turkishId })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await unassigned.PutAsJsonAsync($"/api/recipes/{turkishRecipe}/video", new { videoUrl = "https://vimeo.com/123456" })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await operatorClient.PutAsJsonAsync($"/api/recipes/{Guid.NewGuid()}/video", new { videoUrl = "https://vimeo.com/123456" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await operatorClient.PutAsJsonAsync($"/api/recipes/{turkishRecipe}/video", new { videoUrl = "http://example.com" })).StatusCode);
        var removed = await operatorClient.PutAsJsonAsync($"/api/recipes/{turkishRecipe}/video", new { videoUrl = (string?)null });
        Assert.Equal(HttpStatusCode.OK, removed.StatusCode);
        Assert.Null((await removed.Content.ReadFromJsonAsync<RecipieDto>())!.VideoUrl);
        Assert.Null((await admin.GetFromJsonAsync<RecipieDto>($"/api/recipes/{moroccanRecipe}"))!.VideoUrl);
        using var scope2 = _factory.Services.CreateScope();
        var context = scope2.ServiceProvider.GetRequiredService<AppDbContext>();
        (await context.Cuisines.SingleAsync(c => c.Id == turkishId)).IsActive = false;
        await context.SaveChangesAsync();
        Assert.Equal(HttpStatusCode.Forbidden, (await operatorClient.PutAsJsonAsync($"/api/recipes/{turkishRecipe}/video", new { videoUrl = "https://vimeo.com/123456" })).StatusCode);
    }

    [Fact]
    public async Task Missing_recipe_returns_404_for_admin()
    {
        var client = _factory.CreateClientForRole(AppRoles.Admin);
        var missingId = Guid.NewGuid();

        var update = await client.PutAsJsonAsync($"/api/Recipes/{missingId}", _factory.CreateRecipeRequest());
        var delete = await client.DeleteAsync($"/api/Recipes/{missingId}");

        Assert.Equal(HttpStatusCode.NotFound, update.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, delete.StatusCode);
    }

    [Fact]
    public async Task Recipe_list_and_details_expose_safe_author_information()
    {
        var client = _factory.CreateClientForRole(AppRoles.User);
        var recipeId = await _factory.CreateRecipeAsync(_factory.UserId);

        var list = await client.GetFromJsonAsync<PagedRecipeResponse>("/api/Recipes/paged");
        var detail = await client.GetFromJsonAsync<RecipieDto>($"/api/Recipes/{recipeId}");
        var rawList = await client.GetStringAsync("/api/Recipes/paged");

        Assert.Contains(list!.Items, recipe => recipe.Author.Id == _factory.UserId && recipe.Author.DisplayName == "user");
        Assert.Equal(_factory.UserId, detail!.Author.Id);
        Assert.Equal("user", detail.Author.DisplayName);
        Assert.DoesNotContain("passwordHash", rawList, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("refreshToken", rawList, StringComparison.OrdinalIgnoreCase);
    }
}

public sealed class AccountManagementTests : IClassFixture<RecipeApiFactory>
{
    private readonly RecipeApiFactory _factory;

    public AccountManagementTests(RecipeApiFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Public_registration_always_creates_user_role()
    {
        var email = $"register-{Guid.NewGuid():N}@example.com";
        var client = _factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/Auth/register", new RegisterDto
        {
            DisplayName = "Registered User",
            Email = email,
            Password = "StrongPass123"
        });

        response.EnsureSuccessStatusCode();
        var user = await _factory.FindUserByEmailAsync(email);
        Assert.NotNull(user);
        Assert.Equal(AppRoles.User, user!.Role);
        Assert.False(user.IsActive);
    }

    [Theory]
    [InlineData(AppRoles.User)]
    [InlineData(AppRoles.Operator)]
    public async Task Non_admin_roles_receive_403_from_account_list(string role)
    {
        var client = _factory.CreateClientForRole(role);

        var response = await client.GetAsync("/api/admin/users");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Admin_can_list_accounts()
    {
        var client = _factory.CreateClientForRole(AppRoles.Admin);

        var response = await client.GetAsync("/api/admin/users");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("refreshToken", body, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("refreshTokenHash", body, StringComparison.OrdinalIgnoreCase);
    }

    [Theory]
    [InlineData(AppRoles.User)]
    [InlineData(AppRoles.Operator)]
    public async Task Admin_can_create_accounts(string role)
    {
        var client = _factory.CreateClientForRole(AppRoles.Admin);
        var email = $"create-{role.ToLowerInvariant()}-{Guid.NewGuid():N}@example.com";

        var response = await client.PostAsJsonAsync("/api/admin/users", new CreateUserAccountDto
        {
            Email = email,
            Password = "StrongPass123",
            Role = role
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var account = await response.Content.ReadFromJsonAsync<UserAccountDto>();
        Assert.Equal(role, account!.Role);
        Assert.Equal(email, account.Email);
    }

    [Fact]
    public async Task Duplicate_emails_return_409()
    {
        var client = _factory.CreateClientForRole(AppRoles.Admin);
        var email = $"duplicate-{Guid.NewGuid():N}@example.com";
        await _factory.CreateUserAsync(email, AppRoles.User);

        var response = await client.PostAsJsonAsync("/api/admin/users", new CreateUserAccountDto
        {
            Email = email.ToUpperInvariant(),
            Password = "StrongPass123",
            Role = AppRoles.User
        });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task Unsupported_roles_are_rejected()
    {
        var client = _factory.CreateClientForRole(AppRoles.Admin);

        var response = await client.PostAsJsonAsync("/api/admin/users", new CreateUserAccountDto
        {
            Email = $"invalid-role-{Guid.NewGuid():N}@example.com",
            Password = "StrongPass123",
            Role = "Owner"
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Inactive_accounts_cannot_login_or_refresh()
    {
        var email = $"inactive-{Guid.NewGuid():N}@example.com";
        var refresh = $"refresh-{Guid.NewGuid():N}";
        await _factory.CreateUserAsync(email, AppRoles.User, isActive: false, refreshToken: refresh);
        var client = _factory.CreateClient();

        var login = await client.PostAsJsonAsync("/api/Auth/login", new LoginDto
        {
            Email = email,
            Password = RecipeApiFactory.KnownPassword
        });
        var refreshResponse = await client.PostAsJsonAsync("/api/Auth/refresh", new TokenRequestDto
        {
            RefreshToken = refresh
        });

        Assert.Equal(HttpStatusCode.Unauthorized, login.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, refreshResponse.StatusCode);
    }

    [Fact]
    public async Task Admin_cannot_modify_or_delete_self()
    {
        var client = _factory.CreateClientForRole(AppRoles.Admin);

        var role = await client.PutAsJsonAsync($"/api/admin/users/{_factory.AdminId}/role", new UpdateUserRoleDto { Role = AppRoles.User });
        var status = await client.PutAsJsonAsync($"/api/admin/users/{_factory.AdminId}/status", new UpdateUserStatusDto { IsActive = false });
        var delete = await client.DeleteAsync($"/api/admin/users/{_factory.AdminId}");

        Assert.Equal(HttpStatusCode.BadRequest, role.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, status.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, delete.StatusCode);
    }

    [Fact]
    public async Task Final_active_admin_self_modification_is_rejected_by_self_protection()
    {
        var onlyAdminId = await _factory.CreateUserAsync($"only-admin-{Guid.NewGuid():N}@example.com", AppRoles.Admin);
        var client = _factory.CreateClientForUser(onlyAdminId, AppRoles.Admin);
        await _factory.DeactivateUserAsync(_factory.AdminId);

        var demote = await client.PutAsJsonAsync($"/api/admin/users/{onlyAdminId}/role", new UpdateUserRoleDto { Role = AppRoles.Operator });
        var deactivate = await client.PutAsJsonAsync($"/api/admin/users/{onlyAdminId}/status", new UpdateUserStatusDto { IsActive = false });
        var delete = await client.DeleteAsync($"/api/admin/users/{onlyAdminId}");

        await _factory.ActivateUserAsync(_factory.AdminId);

        Assert.Equal(HttpStatusCode.BadRequest, demote.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, deactivate.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, delete.StatusCode);
    }

    [Fact]
    public async Task Real_logins_and_refresh_enforce_staff_roles_and_role_changes()
    {
        using var admin = _factory.CreateClientForRole(AppRoles.Admin);
        foreach (var role in new[] { AppRoles.User, AppRoles.Operator, AppRoles.Admin })
        {
            var email = $"staff-login-{Guid.NewGuid():N}@example.com";
            var id = await _factory.CreateUserAsync(email, role);
            using var client = _factory.CreateClient();
            var login = await client.PostAsJsonAsync("/api/auth/login", new LoginDto { Email = email, Password = RecipeApiFactory.KnownPassword });
            Assert.Equal(HttpStatusCode.OK, login.StatusCode);
            var tokens = (await login.Content.ReadFromJsonAsync<Core.Application.DTO.Auth.TokenResponseDto>())!;
            client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", tokens.AccessToken);
            Assert.Equal(role == AppRoles.User ? HttpStatusCode.Forbidden : HttpStatusCode.OK, (await client.GetAsync("/api/admin/comments")).StatusCode);
            var refresh = await client.PostAsJsonAsync("/api/auth/refresh", new { refreshToken = tokens.RefreshToken });
            Assert.Equal(HttpStatusCode.OK, refresh.StatusCode);
            var refreshed = (await refresh.Content.ReadFromJsonAsync<Core.Application.DTO.Auth.TokenResponseDto>())!;
            client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", refreshed.AccessToken);
            Assert.Equal(role == AppRoles.User ? HttpStatusCode.Forbidden : HttpStatusCode.OK, (await client.GetAsync("/api/admin/reviews")).StatusCode);
            if (role == AppRoles.Operator)
            {
                Assert.Equal(HttpStatusCode.OK, (await admin.PutAsJsonAsync($"/api/admin/users/{id}/role", new UpdateUserRoleDto { Role = AppRoles.User })).StatusCode);
                Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/admin/comments")).StatusCode);
                Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/api/auth/refresh", new { refreshToken = refreshed.RefreshToken })).StatusCode);
            }
        }
    }

    [Fact]
    public async Task Seeded_cuisine_operator_cannot_be_deleted_or_demoted()
    {
        var id = await _factory.CreateUserAsync($"protected-{Guid.NewGuid():N}@example.com", AppRoles.Operator);
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            (await db.Users.SingleAsync(u => u.Id == id)).IsCuisineOperatorSeed = true;
            await db.SaveChangesAsync();
        }
        using var admin = _factory.CreateClientForRole(AppRoles.Admin);
        Assert.Equal(HttpStatusCode.Conflict, (await admin.DeleteAsync($"/api/admin/users/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PutAsJsonAsync($"/api/admin/users/{id}/role", new UpdateUserRoleDto { Role = AppRoles.User })).StatusCode);
    }

    [Fact]
    public async Task Role_change_invalidates_previous_jwt()
    {
        var operatorId = await _factory.CreateUserAsync($"invalidate-role-{Guid.NewGuid():N}@example.com", AppRoles.Operator);
        var operatorClient = _factory.CreateClientForUser(operatorId, AppRoles.Operator);
        var adminClient = _factory.CreateClientForRole(AppRoles.Admin);

        var before = await operatorClient.GetAsync("/api/Recipes/paged");
        var change = await adminClient.PutAsJsonAsync($"/api/admin/users/{operatorId}/role", new UpdateUserRoleDto { Role = AppRoles.User });
        var after = await operatorClient.PostAsJsonAsync("/api/Recipes", _factory.CreateRecipeRequest());

        Assert.True(before.IsSuccessStatusCode);
        Assert.True(change.IsSuccessStatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, after.StatusCode);
    }

    [Fact]
    public async Task Deactivation_invalidates_previous_jwt()
    {
        var userId = await _factory.CreateUserAsync($"invalidate-status-{Guid.NewGuid():N}@example.com", AppRoles.User);
        var userClient = _factory.CreateClientForUser(userId, AppRoles.User);
        var adminClient = _factory.CreateClientForRole(AppRoles.Admin);

        var before = await userClient.GetAsync("/api/favorites/me");
        var change = await adminClient.PutAsJsonAsync($"/api/admin/users/{userId}/status", new UpdateUserStatusDto { IsActive = false });
        var after = await userClient.GetAsync("/api/favorites/me");

        Assert.True(before.IsSuccessStatusCode);
        Assert.True(change.IsSuccessStatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, after.StatusCode);
    }
}

public sealed class RecipeApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    public const string KnownPassword = "StrongPass123";
    private const string JwtKey = "TEST_SIGNING_KEY_FOR_RECIPE_AUTHORIZATION_1234567890";
    private readonly SqliteConnection _connection = new("DataSource=:memory:");

    public Guid CategoryId { get; private set; }
    public Guid AdminId { get; private set; }
    public Guid OperatorId { get; private set; }
    public Guid UserId { get; private set; }
    public Guid CuisineId { get; private set; }

    public RecipeApiFactory()
    {
        Environment.SetEnvironmentVariable("ConnectionStrings__DefaultConnection", "Server=(localdb)\\mssqllocaldb;Database=Unused;Trusted_Connection=True;");
        Environment.SetEnvironmentVariable("Jwt__Key", JwtKey);
        Environment.SetEnvironmentVariable("Jwt__AccessTokenMinutes", "5");
        Environment.SetEnvironmentVariable("Jwt__RefreshTokenDays", "7");
    }

    public HttpClient CreateClientForRole(string role)
    {
        var userId = role switch
        {
            AppRoles.Admin => AdminId,
            AppRoles.Operator => OperatorId,
            _ => UserId
        };

        return CreateClientForUser(userId, role);
    }

    public HttpClient CreateClientForUser(Guid userId, string role)
    {
        var client = CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", CreateToken(userId, role));
        return client;
    }

    public CreateRecipeDto CreateRecipeRequest(DifficultyLevel difficulty = DifficultyLevel.Easy)
    {
        return new CreateRecipeDto
        {
            Title = $"Integration Soup {Guid.NewGuid():N}",
            Description = "Warm",
            PreparationTimeMinutes = 20,
            CategoryId = CategoryId,
            CuisineId = CuisineId,
            Difficulty = difficulty,
            Ingredients = [new CreateIngredientDto { Name = "Salt", Quantity = "1 tsp" }],
            Steps = [new CreateRecipeStepDto { StepNumber = 1, Instruction = "Cook" }]
        };
    }

    public async Task<Guid> CreateRecipeAsync(Guid ownerId)
    {
        using var scope = Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var id = Guid.NewGuid();

        context.Recipies.Add(new Recipie
        {
            Status = Core.Domain.Enums.RecipeStatus.Published,
            Id = id,
            Title = $"Existing Soup {Guid.NewGuid():N}",
            Description = "Warm",
            PreparationTimeMinutes = 20,
            Difficulty = DifficultyLevel.Medium,
            CategoryId = CategoryId,
            CuisineId = CuisineId,
            UserId = ownerId
        });

        await context.SaveChangesAsync();
        return id;
    }

    public async Task<Recipie?> GetNewestRecipeAsync()
    {
        using var scope = Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        return await context.Recipies
            .AsNoTracking()
            .OrderByDescending(recipe => recipe.CreatedAt)
            .FirstOrDefaultAsync();
    }

    public async Task<Guid> CreateUserAsync(
        string email,
        string role,
        bool isActive = true,
        string? refreshToken = null)
    {
        using var scope = Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var id = Guid.NewGuid();

        context.Users.Add(new Users
        {
            Id = id,
            DisplayName = email.Split('@')[0],
            Email = email.Trim().ToLowerInvariant(),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(KnownPassword),
            Role = role,
            AssignedCuisineId = role == AppRoles.Operator ? CuisineId : null,
            IsActive = isActive,
            RefreshTokenHash = refreshToken is null ? null : RefreshTokenHasher.Hash(refreshToken),
            RefreshTokenExpiryTime = refreshToken is null ? null : DateTime.UtcNow.AddDays(7)
        });

        await context.SaveChangesAsync();
        return id;
    }

    public async Task<Users?> FindUserByEmailAsync(string email)
    {
        using var scope = Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        return await context.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(user => user.Email == email.Trim().ToLowerInvariant());
    }

    public async Task DeactivateUserAsync(Guid id)
    {
        await SetActiveAsync(id, false);
    }

    public async Task ActivateUserAsync(Guid id)
    {
        await SetActiveAsync(id, true);
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        builder.ConfigureAppConfiguration((_, configuration) =>
        {
            configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = "Server=(localdb)\\mssqllocaldb;Database=Unused;Trusted_Connection=True;",
                ["Jwt:Key"] = JwtKey,
                ["PublicAppOrigin"] = "https://recepie.example",
                ["Jwt:AccessTokenMinutes"] = "5",
                ["Jwt:RefreshTokenDays"] = "7"
            });
        });

        builder.ConfigureServices(services =>
        {
            var dbContextDescriptor = services.SingleOrDefault(
                descriptor => descriptor.ServiceType == typeof(DbContextOptions<AppDbContext>));

            if (dbContextDescriptor is not null)
            {
                services.Remove(dbContextDescriptor);
            }
            var configurationDescriptor = services.SingleOrDefault(
                descriptor => descriptor.ServiceType == typeof(IDbContextOptionsConfiguration<AppDbContext>));
            if (configurationDescriptor is not null)
            {
                services.Remove(configurationDescriptor);
            }

            services.AddSingleton(_connection);
            services.AddDbContext<AppDbContext>(options => options.UseSqlite(_connection));
        });
    }

    public async Task InitializeAsync()
    {
        await _connection.OpenAsync();

        using var scope = Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await context.Database.EnsureDeletedAsync();
        await context.Database.EnsureCreatedAsync();

        CategoryId = Guid.NewGuid();
        CuisineId = Guid.NewGuid();
        AdminId = Guid.NewGuid();
        OperatorId = Guid.NewGuid();
        UserId = Guid.NewGuid();

        context.Categories.Add(new Category
        {
            Id = CategoryId,
            Name = "Dinner"
        });

        context.Cuisines.Add(new Cuisine
        {
            Id = CuisineId,
            Name = "Moroccan",
            Slug = "moroccan",
            CountryCode = "MA"
        });

        context.Users.AddRange(
            NewUser(AdminId, "admin@example.com", AppRoles.Admin),
            NewUser(OperatorId, "operator@example.com", AppRoles.Operator),
            NewUser(UserId, "user@example.com", AppRoles.User));

        await context.SaveChangesAsync();
        (await context.Users.SingleAsync(user => user.Id == OperatorId)).AssignedCuisineId = CuisineId;
        await context.SaveChangesAsync();
    }

    async Task IAsyncLifetime.DisposeAsync()
    {
        await _connection.DisposeAsync();
        Environment.SetEnvironmentVariable("ConnectionStrings__DefaultConnection", null);
        Environment.SetEnvironmentVariable("Jwt__Key", null);
        Environment.SetEnvironmentVariable("Jwt__AccessTokenMinutes", null);
        Environment.SetEnvironmentVariable("Jwt__RefreshTokenDays", null);
    }

    private async Task SetActiveAsync(Guid id, bool isActive)
    {
        using var scope = Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var user = await context.Users.FirstAsync(account => account.Id == id);
        user.IsActive = isActive;
        await context.SaveChangesAsync();
    }

    private static Users NewUser(Guid id, string email, string role)
    {
        return new Users
        {
            Id = id,
            DisplayName = email.Split('@')[0],
            Email = email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(KnownPassword),
            Role = role,
            IsActive = true
        };
    }

    private static string CreateToken(Guid userId, string role)
    {
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, userId.ToString()),
            new Claim(ClaimTypes.Name, $"{role.ToLowerInvariant()}@example.com"),
            new Claim(ClaimTypes.Role, role)
        };

        var credentials = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(JwtKey)),
            SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: "Recepie.Api",
            audience: "Recepie.Web",
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(5),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}

public sealed class PagedRecipeResponse
{
    public List<RecipieDto> Items { get; set; } = [];
    public int Total { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
    public int TotalPages { get; set; }
}
