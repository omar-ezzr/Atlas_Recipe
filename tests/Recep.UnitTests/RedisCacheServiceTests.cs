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
