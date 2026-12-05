using System.Diagnostics;
using System.Text.Json;
using Core.Common;
using Core.DTO.Categories;
using Core.Interfaces.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Caching.Distributed;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using StackExchange.Redis;
using Xunit.Abstractions;

namespace API.IntegrationTests;

public sealed class PublicCatalogCacheTests(RecipeApiFactory factory, ITestOutputHelper output) : IClassFixture<RecipeApiFactory>
{
    [Fact]
    public async Task Category_writes_refresh_the_cached_public_list()
    {
        using var app = factory.WithWebHostBuilder(builder => builder.ConfigureServices(services =>
        {
            services.RemoveAll<IDistributedCache>();
            services.AddDistributedMemoryCache();
        }));
        using var client = app.CreateClient();
        using var scope = app.Services.CreateScope();
        var categories = scope.ServiceProvider.GetRequiredService<ICategoryService>();

        var initial = await client.GetStringAsync("/api/categories");
        var created = await categories.CreateAsync(new CreateCategoryDto { Name = "Cache test category" });
        Assert.True(created.IsSuccess);
        var id = created.Value!.Id;
        Assert.DoesNotContain("Cache test category", initial);
        Assert.Contains("Cache test category", await client.GetStringAsync("/api/categories"));

        var updated = await categories.UpdateAsync(id, new UpdateCategoryDto { Name = "Cache test updated" });
        Assert.True(updated.IsSuccess);
        var afterUpdate = await client.GetStringAsync("/api/categories");
        Assert.Contains("Cache test updated", afterUpdate);
        Assert.DoesNotContain("Cache test category", afterUpdate);

        Assert.True((await categories.DeleteAsync(id)).IsSuccess);
        Assert.DoesNotContain("Cache test updated", await client.GetStringAsync("/api/categories"));
    }

    [Fact]
    public async Task Unavailable_redis_allows_public_catalog_to_fall_back_to_database()
    {
        using var app = factory.WithWebHostBuilder(builder => builder.ConfigureServices(services =>
        {
            services.RemoveAll<IDistributedCache>();
            services.AddStackExchangeRedisCache(options =>
            {
                options.Configuration = "127.0.0.1:1,abortConnect=false,connectTimeout=1000,asyncTimeout=1000,syncTimeout=1000,connectRetry=0";
                options.InstanceName = "recepie:outage-test:";
            });
        }));
        using var client = app.CreateClient();
        using var listener = new CommandCounter(app.Services.GetRequiredService<SqliteConnection>());
        foreach (var route in new[] { "/api/categories", "/api/cuisines", $"/api/cuisines/{factory.CuisineId}/regions" })
        {
            listener.Count = 0;
            var watch = Stopwatch.StartNew();
            var response = await client.GetAsync(route);
            watch.Stop();
            Assert.True(response.IsSuccessStatusCode, $"{route} returned {response.StatusCode}");
            Assert.True(listener.Count > 0);
            output.WriteLine($"{route}: fallback queries={listener.Count}, elapsed={watch.ElapsedMilliseconds}ms");
        }
    }

    [Fact]
    public async Task Public_catalog_misses_query_database_then_hits_return_same_data()
    {
        var redisAddress = Environment.GetEnvironmentVariable("RECEPIE_TEST_REDIS");
        using var app = factory.WithWebHostBuilder(builder => builder.ConfigureServices(services =>
        {
            services.RemoveAll<IDistributedCache>();
            if (string.IsNullOrEmpty(redisAddress))
                services.AddDistributedMemoryCache();
            else
                services.AddStackExchangeRedisCache(options => { options.Configuration = redisAddress; options.InstanceName = "recepie:v1:"; });
        }));
        using var client = app.CreateClient();
        using var listener = new CommandCounter(app.Services.GetRequiredService<SqliteConnection>());
        var cache = app.Services.GetRequiredService<IDistributedCache>();
        var routes = new[]
        {
            ("/api/categories", CacheKeys.Categories),
            ("/api/cuisines", CacheKeys.Cuisines),
            ($"/api/cuisines/{factory.CuisineId}/regions", CacheKeys.Regions(factory.CuisineId))
        };
        using var redis = string.IsNullOrEmpty(redisAddress) ? null : await ConnectionMultiplexer.ConnectAsync(redisAddress);

        foreach (var (route, key) in routes)
        {
            await cache.RemoveAsync(key);
            listener.Count = 0;
            var first = await client.GetAsync(route);
            first.EnsureSuccessStatusCode();
            var firstJson = await first.Content.ReadAsStringAsync();
            var missQueries = listener.Count;
            listener.Count = 0;
            var second = await client.GetAsync(route);
            second.EnsureSuccessStatusCode();
            var secondJson = await second.Content.ReadAsStringAsync();
            var hitQueries = listener.Count;
            Assert.Equal(JsonSerializer.Deserialize<JsonElement>(firstJson).ToString(), JsonSerializer.Deserialize<JsonElement>(secondJson).ToString());
            Assert.True(missQueries > 0, $"No SQL query observed for {route} on cache miss.");
            Assert.True(hitQueries < missQueries, $"Cache hit did not eliminate the catalog query for {route}.");
            if (key != CacheKeys.Regions(factory.CuisineId)) Assert.Equal(0, hitQueries);
            Assert.NotNull(await cache.GetStringAsync(key));
            if (redis is not null)
            {
                var ttl = await redis.GetDatabase().KeyTimeToLiveAsync("recepie:v1:" + key);
                var expected = key == CacheKeys.Categories ? TimeSpan.FromMinutes(30) : TimeSpan.FromMinutes(5);
                Assert.NotNull(ttl);
                Assert.InRange(ttl.Value, expected - TimeSpan.FromSeconds(30), expected);
                output.WriteLine($"{route}: miss queries={missQueries}, hit queries={hitQueries}, TTL={ttl}");
            }
            await cache.RemoveAsync(key);
        }
    }

    private sealed class CommandCounter : IObserver<DiagnosticListener>, IObserver<KeyValuePair<string, object?>>, IDisposable
    {
        private readonly List<IDisposable> _subscriptions = [];
        private readonly SqliteConnection _connection;
        public int Count;
        public CommandCounter(SqliteConnection connection)
        {
            _connection = connection;
            _subscriptions.Add(DiagnosticListener.AllListeners.Subscribe(this));
        }
        public void OnNext(DiagnosticListener listener)
        {
            if (listener.Name == DbLoggerCategory.Name)
                _subscriptions.Add(listener.Subscribe(this));
        }
        public void OnNext(KeyValuePair<string, object?> value)
        {
            if (value.Key == RelationalEventId.CommandExecuted.Name && value.Value is CommandExecutedEventData data && ReferenceEquals(data.Command.Connection, _connection))
                Interlocked.Increment(ref Count);
        }
        public void OnCompleted() { }
        public void OnError(Exception error) { }
        public void Dispose() { foreach (var subscription in _subscriptions) subscription.Dispose(); }
    }
}
