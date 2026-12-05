using Core.Common;
using Core.DTO.Regions;
using Core.Entities;
using Core.Interfaces.Caching;
using Core.Interfaces.Repositories;
using Core.UseCases.Regions;
using Moq;
using Xunit;

namespace Recep.UnitTests;

public class RegionCacheInvalidationTests
{
    private readonly Mock<ICuisineRepository> _cuisines = new();
    private readonly Mock<IRegionRepository> _regions = new();
    private readonly Mock<ICacheService> _cache = new();

    [Fact]
    public async Task Creating_region_invalidates_cuisine_and_region_lists_after_save()
    {
        var cuisine = NewCuisine();
        _cuisines.Setup(x => x.GetByIdAsync(cuisine.Id, It.IsAny<CancellationToken>())).ReturnsAsync(cuisine);
        var saved = false;
        _regions.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).Callback(() => saved = true).Returns(Task.CompletedTask);
        _cache.Setup(x => x.RemoveAsync(It.IsAny<string>(), It.IsAny<CancellationToken>())).Callback(() => Assert.True(saved)).Returns(Task.CompletedTask);
        var service = new RegionService(_cuisines.Object, _regions.Object, _cache.Object);

        await service.CreateAsync(new CreateRegionDto { Name = "Test", Slug = "test", CuisineId = cuisine.Id });

        _cache.Verify(x => x.RemoveAsync(CacheKeys.Regions(cuisine.Id), It.IsAny<CancellationToken>()), Times.Once);
        _cache.Verify(x => x.RemoveAsync(CacheKeys.Cuisines, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Moving_region_invalidates_both_cuisines_and_cuisine_list()
    {
        var oldCuisine = NewCuisine();
        var newCuisine = NewCuisine();
        var region = new Region { Id = Guid.NewGuid(), Name = "Old", Slug = "old", Cuisine = oldCuisine, CuisineId = oldCuisine.Id };
        _regions.Setup(x => x.GetByIdAsync(region.Id, It.IsAny<CancellationToken>())).ReturnsAsync(region);
        _cuisines.Setup(x => x.GetByIdAsync(newCuisine.Id, It.IsAny<CancellationToken>())).ReturnsAsync(newCuisine);
        var service = new RegionService(_cuisines.Object, _regions.Object, _cache.Object);

        await service.UpdateAsync(region.Id, new UpdateRegionDto { Name = "New", Slug = "new", CuisineId = newCuisine.Id, IsActive = false });

        _cache.Verify(x => x.RemoveAsync(CacheKeys.Regions(oldCuisine.Id), It.IsAny<CancellationToken>()), Times.Once);
        _cache.Verify(x => x.RemoveAsync(CacheKeys.Regions(newCuisine.Id), It.IsAny<CancellationToken>()), Times.Once);
        _cache.Verify(x => x.RemoveAsync(CacheKeys.Cuisines, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Deleting_region_invalidates_both_lists()
    {
        var cuisine = NewCuisine();
        var region = new Region { Id = Guid.NewGuid(), Name = "Test", Slug = "test", Cuisine = cuisine, CuisineId = cuisine.Id };
        _regions.Setup(x => x.GetByIdAsync(region.Id, It.IsAny<CancellationToken>())).ReturnsAsync(region);
        var service = new RegionService(_cuisines.Object, _regions.Object, _cache.Object);

        await service.DeleteAsync(region.Id);

        _cache.Verify(x => x.RemoveAsync(CacheKeys.Regions(cuisine.Id), It.IsAny<CancellationToken>()), Times.Once);
        _cache.Verify(x => x.RemoveAsync(CacheKeys.Cuisines, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Failed_database_write_does_not_invalidate_cache()
    {
        var cuisine = NewCuisine();
        _cuisines.Setup(x => x.GetByIdAsync(cuisine.Id, It.IsAny<CancellationToken>())).ReturnsAsync(cuisine);
        _regions.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ThrowsAsync(new InvalidOperationException());
        var service = new RegionService(_cuisines.Object, _regions.Object, _cache.Object);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CreateAsync(new CreateRegionDto { Name = "Test", Slug = "test", CuisineId = cuisine.Id }));
        _cache.Verify(x => x.RemoveAsync(It.IsAny<string>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Failed_region_update_and_delete_do_not_invalidate_cache()
    {
        var cuisine = NewCuisine();
        var region = new Region { Id = Guid.NewGuid(), Name = "Test", Slug = "test", Cuisine = cuisine, CuisineId = cuisine.Id };
        _regions.Setup(x => x.GetByIdAsync(region.Id, It.IsAny<CancellationToken>())).ReturnsAsync(region);
        _cuisines.Setup(x => x.GetByIdAsync(cuisine.Id, It.IsAny<CancellationToken>())).ReturnsAsync(cuisine);
        _regions.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ThrowsAsync(new InvalidOperationException());
        var service = new RegionService(_cuisines.Object, _regions.Object, _cache.Object);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.UpdateAsync(region.Id, new UpdateRegionDto { Name = "Updated", Slug = "updated", CuisineId = cuisine.Id }));
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.DeleteAsync(region.Id));
        _cache.Verify(x => x.RemoveAsync(It.IsAny<string>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    private static Cuisine NewCuisine() => new() { Id = Guid.NewGuid(), Name = "Cuisine", Slug = "cuisine", CountryCode = "MA" };
}
