using Core.Common;
using Core.DTO.Categories;
using Core.DTO.Cuisines;
using Core.Entities;
using Core.Interfaces.Caching;
using Core.Interfaces.Repositories;
using Core.UseCases.Categories;
using Core.UseCases.Cuisines;
using Moq;
using Xunit;

namespace Recep.UnitTests;

public class CatalogCacheInvalidationTests
{
    [Fact]
    public async Task Category_writes_invalidate_after_success_and_leave_cache_alone_after_failure()
    {
        var repository = new Mock<ICategoryRepository>();
        var cache = new Mock<ICacheService>();
        var category = new Category { Id = Guid.NewGuid(), Name = "Old" };
        repository.Setup(x => x.GetByIdAsync(category.Id, It.IsAny<CancellationToken>())).ReturnsAsync(category);
        var saved = false;
        repository.Setup(x => x.AddAsync(It.IsAny<Category>(), It.IsAny<CancellationToken>())).Callback(() => saved = true).Returns(Task.CompletedTask);
        repository.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).Callback(() => saved = true).Returns(Task.CompletedTask);
        repository.Setup(x => x.DeleteAsync(category, It.IsAny<CancellationToken>())).Callback(() => saved = true).Returns(Task.CompletedTask);
        cache.Setup(x => x.RemoveAsync(CacheKeys.Categories, It.IsAny<CancellationToken>())).Callback(() => { Assert.True(saved); saved = false; }).Returns(Task.CompletedTask);
        var service = new CategoryService(repository.Object, cache.Object);

        await service.CreateAsync(new CreateCategoryDto { Name = "New" });
        await service.UpdateAsync(category.Id, new UpdateCategoryDto { Name = "Updated" });
        await service.DeleteAsync(category.Id);
        cache.Verify(x => x.RemoveAsync(CacheKeys.Categories, It.IsAny<CancellationToken>()), Times.Exactly(3));

        repository.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ThrowsAsync(new InvalidOperationException());
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.UpdateAsync(category.Id, new UpdateCategoryDto { Name = "Failed" }));
        cache.Verify(x => x.RemoveAsync(CacheKeys.Categories, It.IsAny<CancellationToken>()), Times.Exactly(3));
    }

    [Fact]
    public async Task Cuisine_writes_and_deactivation_invalidate_after_success()
    {
        var repository = new Mock<ICuisineRepository>();
        var regions = new Mock<IRegionRepository>();
        var cache = new Mock<ICacheService>();
        var cuisine = new Cuisine { Id = Guid.NewGuid(), Name = "Old", Slug = "old", CountryCode = "MA" };
        repository.Setup(x => x.GetByIdAsync(cuisine.Id, It.IsAny<CancellationToken>())).ReturnsAsync(cuisine);
        var saved = false;
        repository.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).Callback(() => saved = true).Returns(Task.CompletedTask);
        cache.Setup(x => x.RemoveAsync(It.IsAny<string>(), It.IsAny<CancellationToken>())).Callback(() => Assert.True(saved)).Returns(Task.CompletedTask);
        var service = new CuisineService(repository.Object, regions.Object, cache.Object);

        await service.CreateAsync(new CreateCuisineDto { Name = "New", Slug = "new", CountryCode = "MA" });
        saved = false;
        await service.UpdateAsync(cuisine.Id, new UpdateCuisineDto { Name = "Updated", Slug = "updated", CountryCode = "MA", IsActive = false });
        Assert.False(cuisine.IsActive);
        saved = false;
        await service.DeleteAsync(cuisine.Id);
        cache.Verify(x => x.RemoveAsync(CacheKeys.Cuisines, It.IsAny<CancellationToken>()), Times.Exactly(3));
        cache.Verify(x => x.RemoveAsync(CacheKeys.Regions(cuisine.Id), It.IsAny<CancellationToken>()), Times.Exactly(2));

        repository.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ThrowsAsync(new InvalidOperationException());
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.DeleteAsync(cuisine.Id));
        cache.Verify(x => x.RemoveAsync(CacheKeys.Cuisines, It.IsAny<CancellationToken>()), Times.Exactly(3));
    }
}
