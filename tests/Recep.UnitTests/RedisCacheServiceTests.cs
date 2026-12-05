using Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Caching.StackExchangeRedis;
using Core.DTO.Categories;
using Infrastructure.Caching;
using Microsoft.Extensions.Caching.Distributed;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Moq;
using Xunit;

namespace Recep.UnitTests;

public class RedisCacheServiceTests
{
    [Fact]
    public async Task Outage_bypasses_reads_and_allows_only_one_recovery_probe()
    {
        var storage = new Mock<IDistributedCache>();
        var clock = new ManualClock();
        var probe = new TaskCompletionSource<byte[]?>(TaskCreationOptions.RunContinuationsAsynchronously);
        storage.SetupSequence(x => x.GetAsync("key", It.IsAny<CancellationToken>()))
            .ThrowsAsync(new StackExchange.Redis.RedisConnectionException(
                StackExchange.Redis.ConnectionFailureType.UnableToConnect, "Disconnected"))
            .Returns(probe.Task)
            .ReturnsAsync(System.Text.Encoding.UTF8.GetBytes("[\"cached\"]"));
        var cache = new RedisCacheService(NullLogger<RedisCacheService>.Instance, storage.Object, clock);
        Task<List<string>> Load(CancellationToken _) => Task.FromResult(new List<string> { "database" });

        Assert.Equal("database", (await cache.GetOrCreateAsync("key", Load, TimeSpan.FromMinutes(1)))[0]);
        Assert.Equal("database", (await cache.GetOrCreateAsync("key", Load, TimeSpan.FromMinutes(1)))[0]);
        clock.Advance();
        var recovery = cache.GetOrCreateAsync("key", Load, TimeSpan.FromMinutes(1));
        Assert.False(recovery.IsCompleted);
        Assert.Equal("database", (await cache.GetOrCreateAsync("key", Load, TimeSpan.FromMinutes(1)))[0]);
        probe.SetResult(System.Text.Encoding.UTF8.GetBytes("[\"recovered\"]"));
        Assert.Equal("recovered", (await recovery)[0]);
        Assert.Equal("cached", (await cache.GetOrCreateAsync("key", Load, TimeSpan.FromMinutes(1)))[0]);
        storage.Verify(x => x.GetAsync("key", It.IsAny<CancellationToken>()), Times.Exactly(3));
    }

    [Fact]
    public async Task Failed_probe_reopens_circuit_and_database_errors_propagate()
    {
        var storage = new Mock<IDistributedCache>();
        storage.Setup(x => x.GetAsync("key", It.IsAny<CancellationToken>())).ThrowsAsync(new TimeoutException());
        var clock = new ManualClock();
        var cache = new RedisCacheService(NullLogger<RedisCacheService>.Instance, storage.Object, clock);
        Task<List<string>> Fail(CancellationToken _) => throw new InvalidOperationException("Database failure");

        await Assert.ThrowsAsync<InvalidOperationException>(() => cache.GetOrCreateAsync("key", Fail, TimeSpan.FromMinutes(1)));
        clock.Advance();
        await Assert.ThrowsAsync<InvalidOperationException>(() => cache.GetOrCreateAsync("key", Fail, TimeSpan.FromMinutes(1)));
        await Assert.ThrowsAsync<InvalidOperationException>(() => cache.GetOrCreateAsync("key", Fail, TimeSpan.FromMinutes(1)));
        storage.Verify(x => x.GetAsync("key", It.IsAny<CancellationToken>()), Times.Exactly(2));
    }

    [Fact]
    public void Redis_registrations_use_distinct_configured_prefixes_for_the_same_catalog_key()
    {
        string PhysicalKey(string prefix)
        {
            var configuration = new ConfigurationBuilder().AddInMemoryCollection(
                new Dictionary<string, string?>
                {
                    ["Redis:Enabled"] = "true",
                    ["Redis:InstanceName"] = prefix,
                    ["ConnectionStrings:Redis"] = "localhost:6379"
                }).Build();
            using var provider = new ServiceCollection().AddInfrastructure(configuration).BuildServiceProvider();
            return provider.GetRequiredService<IOptions<RedisCacheOptions>>().Value.InstanceName + "categories:all";
        }

        Assert.Equal("recepie:testing:first:v1:categories:all", PhysicalKey("recepie:testing:first:v1:"));
        Assert.Equal("recepie:testing:second:v1:categories:all", PhysicalKey("recepie:testing:second:v1:"));
    }

    [Fact]
    public async Task Redis_registration_disables_abort_on_connect_fail_and_socket_errors_open_circuit()
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(
            new Dictionary<string, string?>
            {
                ["Redis:Enabled"] = "true",
                ["Redis:InstanceName"] = "recepie:production:v1:",
                ["ConnectionStrings:Redis"] = "redis:6379"
            }).Build();
        using var provider = new ServiceCollection().AddInfrastructure(configuration).BuildServiceProvider();
        var options = provider.GetRequiredService<IOptions<RedisCacheOptions>>().Value;
        Assert.NotNull(options.ConfigurationOptions);
        Assert.False(options.ConfigurationOptions!.AbortOnConnectFail);

        var storage = new Mock<IDistributedCache>();
        storage.Setup(x => x.GetAsync("key", It.IsAny<CancellationToken>()))
            .ThrowsAsync(new System.Net.Sockets.SocketException((int)System.Net.Sockets.SocketError.HostNotFound));
        var cache = new RedisCacheService(NullLogger<RedisCacheService>.Instance, storage.Object, new ManualClock());

        Assert.Equal("db", (await cache.GetOrCreateAsync("key", _ => Task.FromResult(new List<string> { "db" }), TimeSpan.FromMinutes(1)))[0]);
        Assert.Equal("db", (await cache.GetOrCreateAsync("key", _ => Task.FromResult(new List<string> { "db" }), TimeSpan.FromMinutes(1)))[0]);
        storage.Verify(x => x.GetAsync("key", It.IsAny<CancellationToken>()), Times.Once);
    }

    private sealed class ManualClock : TimeProvider
    {
        private long _timestamp;
        public override long TimestampFrequency => TimeSpan.TicksPerSecond;
        public override long GetTimestamp() => _timestamp;
        public void Advance() => _timestamp += TimeSpan.FromSeconds(10).Ticks;
    }

    [Fact]
    public async Task Miss_serializes_and_hit_deserializes_without_calling_factory_again()
    {
        var storage = new MemoryDistributedCache(Options.Create(new MemoryDistributedCacheOptions()));
        var cache = new RedisCacheService(NullLogger<RedisCacheService>.Instance, storage);
        var expected = new List<CategoryDto> { new() { Id = Guid.NewGuid(), Name = "Dinner" } };
        var calls = 0;
        Task<IReadOnlyCollection<CategoryDto>> Load(CancellationToken _) { calls++; return Task.FromResult<IReadOnlyCollection<CategoryDto>>(expected); }

        var first = await cache.GetOrCreateAsync("categories", Load, TimeSpan.FromMinutes(30));
        var second = await cache.GetOrCreateAsync("categories", Load, TimeSpan.FromMinutes(30));

        Assert.Equal(1, calls);
        Assert.Equal(first.Single().Id, second.Single().Id);
        Assert.Equal("Dinner", second.Single().Name);
        Assert.Contains("Dinner", (await storage.GetStringAsync("categories"))!);
    }

    [Fact]
    public async Task Expired_and_corrupt_entries_are_recreated()
    {
        var storage = new MemoryDistributedCache(Options.Create(new MemoryDistributedCacheOptions()));
        var cache = new RedisCacheService(NullLogger<RedisCacheService>.Instance, storage);
        await storage.SetStringAsync("key", "invalid json");
        var calls = 0;
        Task<List<string>> Load(CancellationToken _) => Task.FromResult(new List<string> { (++calls).ToString() });

        Assert.Equal("1", (await cache.GetOrCreateAsync("key", Load, TimeSpan.FromMilliseconds(50)))[0]);
        await Task.Delay(150);
        Assert.Equal("2", (await cache.GetOrCreateAsync("key", Load, TimeSpan.FromMinutes(1)))[0]);
    }

    [Fact]
    public async Task Timeout_falls_back_to_factory_and_failed_invalidation_is_nonfatal()
    {
        var storage = new Mock<IDistributedCache>();
        storage.Setup(x => x.GetAsync(It.IsAny<string>(), It.IsAny<CancellationToken>())).ThrowsAsync(new TimeoutException());
        storage.Setup(x => x.RemoveAsync(It.IsAny<string>(), It.IsAny<CancellationToken>())).ThrowsAsync(new TimeoutException());
        var cache = new RedisCacheService(NullLogger<RedisCacheService>.Instance, storage.Object);

        var value = await cache.GetOrCreateAsync("key", _ => Task.FromResult(new List<string> { "database" }), TimeSpan.FromMinutes(1));
        await cache.RemoveAsync("key");
        Assert.Equal("database", value[0]);
    }

    [Fact]
    public async Task Disabled_cache_uses_factory_and_propagates_cancellation()
    {
        var cache = new RedisCacheService(NullLogger<RedisCacheService>.Instance);
        using var source = new CancellationTokenSource();
        source.Cancel();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => cache.GetOrCreateAsync(
            "key", ct => Task.FromCanceled<List<string>>(ct), TimeSpan.FromMinutes(1), source.Token));
    }

    [Fact]
    public async Task Cancellation_from_cache_is_not_treated_as_an_outage()
    {
        var storage = new Mock<IDistributedCache>();
        storage.Setup(x => x.GetAsync(It.IsAny<string>(), It.IsAny<CancellationToken>())).ThrowsAsync(new OperationCanceledException());
        var cache = new RedisCacheService(NullLogger<RedisCacheService>.Instance, storage.Object);
        var called = false;
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => cache.GetOrCreateAsync(
            "key", _ => { called = true; return Task.FromResult(new List<string>()); }, TimeSpan.FromMinutes(1)));
        Assert.False(called);
    }
}
