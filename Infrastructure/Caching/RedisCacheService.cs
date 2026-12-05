using System.Net.Sockets;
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

    private readonly TimeProvider _clock;
    private readonly TimeSpan _breakDuration;
    private readonly object _gate = new();
    private long _generation;
    private long? _openedAt;
    private bool _probeRunning;

    public RedisCacheService(
        ILogger<RedisCacheService> logger,
        IDistributedCache? cache = null,
        TimeProvider? clock = null,
        TimeSpan? breakDuration = null)
    {
        _cache = cache;
        _logger = logger;
        _clock = clock ?? TimeProvider.System;
        _breakDuration = breakDuration ?? TimeSpan.FromSeconds(10);
    }

    public async Task<T> GetOrCreateAsync<T>(
        string key,
        Func<CancellationToken, Task<T>> factory,
        TimeSpan expiration,
        CancellationToken cancellationToken = default)
        where T : class
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (_cache is null || !TryEnter(out var generation, out var probe))
            return await factory(cancellationToken);

        var unavailable = false;
        try
        {
            var cached = await _cache.GetStringAsync(key, cancellationToken);
            if (probe)
                generation = CompleteProbe(generation);

            if (cached is not null && JsonSerializer.Deserialize<T>(cached) is { } value)
            {
                _logger.LogDebug("Cache HIT: {Key}", key);
                return value;
            }
        }
        catch (Exception ex) when (ex is RedisConnectionException or RedisTimeoutException or TimeoutException or SocketException)
        {
            cancellationToken.ThrowIfCancellationRequested();
            Open(generation, ex);
            unavailable = true;
        }
        catch (RedisException ex)
        {
            _logger.LogWarning(ex, "Redis read failed for {Key}", key);
            unavailable = true;
        }
        catch (JsonException ex)
        {
            _logger.LogWarning(
                ex, "Invalid cached data for {Key}", key);
        }

        finally
        {
            if (probe)
                lock (_gate)
                    if (_generation == generation)
                        _probeRunning = false;
        }

        if (unavailable)
            return await factory(cancellationToken);

        _logger.LogDebug("Cache MISS: {Key}", key);

        var result = await factory(cancellationToken);

        lock (_gate)
            if (_openedAt.HasValue || _generation != generation)
                return result;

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
        catch (Exception ex) when (ex is RedisConnectionException or RedisTimeoutException or TimeoutException or SocketException)
        {
            cancellationToken.ThrowIfCancellationRequested();
            Open(generation, ex);
        }
        catch (Exception ex) when (ex is RedisException or JsonException)
        {
            _logger.LogWarning(
                ex, "Cache write failed for {Key}", key);
        }

        return result;
    }

    private bool TryEnter(out long generation, out bool probe)
    {
        lock (_gate)
        {
            generation = _generation;
            probe = false;
            if (_openedAt is not long openedAt)
                return true;
            if (_probeRunning || _clock.GetElapsedTime(openedAt) < _breakDuration)
                return false;

            probe = _probeRunning = true;
            _logger.LogDebug("Redis circuit half-open");
            return true;
        }
    }

    private long CompleteProbe(long generation)
    {
        lock (_gate)
        {
            if (_generation != generation)
                return generation;
            _openedAt = null;
            _probeRunning = false;
            _logger.LogInformation("Redis circuit closed");
            return ++_generation;
        }
    }

    private void Open(long generation, Exception exception)
    {
        if (_breakDuration <= TimeSpan.Zero)
        {
            _logger.LogWarning(exception, "Redis unavailable");
            return;
        }

        lock (_gate)
        {
            if (_generation != generation || (_openedAt.HasValue && !_probeRunning))
                return;
            _generation++;
            _openedAt = _clock.GetTimestamp();
            _probeRunning = false;
            _logger.LogWarning(exception, "Redis circuit opened for {Duration}", _breakDuration);
        }
    }

    public async Task RemoveAsync(
        string key,
        CancellationToken cancellationToken = default)
    {
        if (_cache is null)
            return;

        // Attempt invalidation even when reads are bypassed. A failed deletion can
        // leave the existing entry visible until its original absolute expiration.
        long generation;
        lock (_gate)
            generation = _generation;

        try
        {
            await _cache.RemoveAsync(key, cancellationToken);

            _logger.LogDebug("Cache removed: {Key}", key);
        }
        catch (Exception ex) when (
            ex is RedisException or TimeoutException or SocketException)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (ex is RedisConnectionException or RedisTimeoutException or TimeoutException or SocketException)
                Open(generation, ex);
            _logger.LogWarning(ex, "Cache invalidation failed for {Key}", key);
        }
    }
}