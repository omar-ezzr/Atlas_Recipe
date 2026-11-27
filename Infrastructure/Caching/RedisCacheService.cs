using System.Text.Json;
using Core.Interfaces.Caching;
using Microsoft.Extensions.Caching.Distributed;
using Microsoft.Extensions.Logging;
using StackExchange.Redis;

namespace Infrastructure.Caching;

public sealed class RedisCacheService : ICacheService
{
    private readonly IDistributedCache? _cache;
    private readonly ILogger<RedisCacheService> _logger;

    public RedisCacheService(
        ILogger<RedisCacheService> logger,
        IDistributedCache? cache = null)
    {
        _cache = cache;
        _logger = logger;
    }

    public async Task<T> GetOrCreateAsync<T>(
        string key,
        Func<CancellationToken, Task<T>> factory,
        TimeSpan expiration,
        CancellationToken cancellationToken = default)
        where T : class
    {
        if (_cache is null)
            return await factory(cancellationToken);

        try
        {
            var cached = await _cache.GetStringAsync(
                key, cancellationToken);

            if (cached is not null)
            {
                var value = JsonSerializer.Deserialize<T>(cached);

                if (value is not null)
                {
                    _logger.LogDebug("Cache HIT: {Key}", key);
                    return value;
                }
            }
        }
        catch (Exception ex) when (
            ex is RedisException or TimeoutException)
        {
            _logger.LogWarning(
                ex, "Redis unavailable for {Key}", key);

            return await factory(cancellationToken);
        }
        catch (JsonException ex)
        {
            _logger.LogWarning(
                ex, "Invalid cached data for {Key}", key);
        }

        _logger.LogDebug("Cache MISS: {Key}", key);

        var result = await factory(cancellationToken);

        try
        {
            await _cache.SetStringAsync(
                key,
                JsonSerializer.Serialize(result),
                new DistributedCacheEntryOptions
                {
                    AbsoluteExpirationRelativeToNow = expiration
                },
                cancellationToken);
        }
        catch (Exception ex) when (
            ex is RedisException or TimeoutException or JsonException)
        {
            _logger.LogWarning(
                ex, "Cache write failed for {Key}", key);
        }

        return result;
    }

    public async Task RemoveAsync(
        string key,
        CancellationToken cancellationToken = default)
    {
        if (_cache is null)
            return;

        try
        {
            await _cache.RemoveAsync(key, cancellationToken);

            _logger.LogDebug("Cache removed: {Key}", key);
        }
        catch (Exception ex) when (
            ex is RedisException or TimeoutException)
        {
            _logger.LogWarning(
                ex, "Cache invalidation failed for {Key}", key);
        }
    }
}