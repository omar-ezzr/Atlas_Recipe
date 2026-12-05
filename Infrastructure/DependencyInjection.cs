using Core.Interfaces;
using Core.Interfaces.Services;
using Core.Interfaces.Repositories;
using Core.Interfaces.Caching;
using Infrastructure.Caching;
using Infrastructure.Persistence;
using Infrastructure.Repositories;
using Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddDbContext<AppDbContext>(options =>
            options.UseSqlServer(
                configuration.GetConnectionString("DefaultConnection"),
                sqlServerOptions =>
                    sqlServerOptions.EnableRetryOnFailure()));

        // Repositories
        services.AddScoped<IRecipeRepository, RecipeRepository>();
        services.AddScoped<IFavoriteRepository, FavoriteRepository>();
        services.AddScoped<IReviewRepository, ReviewRepository>();
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<ICategoryRepository, CategoryRepository>();
        services.AddScoped<ICuisineRepository, CuisineRepository>();
        services.AddScoped<IRegionRepository, RegionRepository>();
        services.AddScoped<IUserProfileRepository, UserProfileRepository>();
        services.AddScoped<ICuisineFollowRepository, CuisineFollowRepository>();
        services.AddScoped<IRecipeLikeRepository, RecipeLikeRepository>();
        services.AddScoped<IRecipeCommentRepository, RecipeCommentRepository>();
        services.AddScoped<IFeedRepository, FeedRepository>();
        services.AddScoped<INotificationRepository, NotificationRepository>();

        // Services
        services.AddScoped<IPasswordService, PasswordService>();
        services.AddScoped<ITokenService, JwtTokenService>();
        services.AddScoped<IRecipeMediaStorage, LocalRecipeMediaStorage>();
        services.AddScoped<IAdminModerationService, AdminModerationService>();

        services.AddHttpClient<IAiRecipeProvider, OpenAiRecipeProvider>(
            client => client.Timeout = Timeout.InfiniteTimeSpan);

        // Redis
        if (configuration.GetValue<bool>("Redis:Enabled"))
        {
            var redisConnection = configuration.GetConnectionString("Redis")
                ?? throw new InvalidOperationException(
                    "Redis connection string is missing.");
            var redisInstanceName = configuration["Redis:InstanceName"]
                ?? throw new InvalidOperationException("Redis instance name is missing.");
            var redisOptions = StackExchange.Redis.ConfigurationOptions.Parse(redisConnection);
            redisOptions.AbortOnConnectFail = false;

            services.AddStackExchangeRedisCache(options =>
            {
                options.Configuration = redisConnection;
                options.ConfigurationOptions = redisOptions;
                options.InstanceName = redisInstanceName;
            });
        }

        services.AddSingleton<ICacheService>(provider => new RedisCacheService(
            provider.GetRequiredService<Microsoft.Extensions.Logging.ILogger<RedisCacheService>>(),
            provider.GetService<Microsoft.Extensions.Caching.Distributed.IDistributedCache>(),
            provider.GetService<TimeProvider>(),
            configuration.GetValue("Redis:CircuitBreaker:Enabled", true)
                ? TimeSpan.FromSeconds(Math.Max(1, configuration.GetValue("Redis:CircuitBreaker:BreakDurationSeconds", 10)))
                : TimeSpan.Zero));

        return services;
    }
}