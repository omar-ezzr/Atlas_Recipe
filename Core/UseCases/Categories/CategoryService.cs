using Core.Common;
using Core.DTO.Categories;
using Core.Entities;
using Core.Interfaces.Caching;
using Core.Interfaces.Repositories;
using Core.Interfaces.Services;

namespace Core.UseCases.Categories;

public sealed class CategoryService : ICategoryService
{
    private readonly ICategoryRepository _repository;
    private readonly ICacheService _cache;

    public CategoryService(
        ICategoryRepository repository,
        ICacheService cache)
    {
        _repository = repository;
        _cache = cache;
    }

    public Task<IReadOnlyCollection<CategoryDto>> GetAllAsync(
        CancellationToken cancellationToken = default)
    {
        return _cache.GetOrCreateAsync(
            CacheKeys.Categories,
            ct => _repository.GetAllAsync(ct),
            TimeSpan.FromMinutes(30),
            cancellationToken);
    }

    public async Task<ServiceResult<CategoryDto>> CreateAsync(
        CreateCategoryDto dto,
        CancellationToken cancellationToken = default)
    {
        var category = new Category
        {
            Id = Guid.NewGuid(),
            Name = dto.Name.Trim()
        };

        await _repository.AddAsync(
            category, cancellationToken);

        await _cache.RemoveAsync(
            CacheKeys.Categories, CancellationToken.None);

        return ServiceResult<CategoryDto>.Success(
            new CategoryDto
            {
                Id = category.Id,
                Name = category.Name
            });
    }

    public async Task<ServiceResult<CategoryDto>> UpdateAsync(
        Guid id,
        UpdateCategoryDto dto,
        CancellationToken cancellationToken = default)
    {
        var category = await _repository.GetByIdAsync(
            id, cancellationToken);

        if (category is null)
        {
            return ServiceResult<CategoryDto>.Failure(
                "Category was not found.",
                ServiceErrorType.NotFound);
        }

        category.Name = dto.Name.Trim();

        await _repository.SaveChangesAsync(cancellationToken);

        await _cache.RemoveAsync(
            CacheKeys.Categories, CancellationToken.None);

        return ServiceResult<CategoryDto>.Success(
            new CategoryDto
            {
                Id = category.Id,
                Name = category.Name
            });
    }

    public async Task<ServiceResult> DeleteAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var category = await _repository.GetByIdAsync(
            id, cancellationToken);

        if (category is null)
        {
            return ServiceResult.Failure(
                "Category was not found.",
                ServiceErrorType.NotFound);
        }

        if (await _repository.IsUsedAsync(id, cancellationToken))
        {
            return ServiceResult.Failure(
                "Categories used by recipes cannot be deleted.",
                ServiceErrorType.Conflict);
        }

        await _repository.DeleteAsync(
            category, cancellationToken);

        await _cache.RemoveAsync(
            CacheKeys.Categories, CancellationToken.None);

        return ServiceResult.Success();
    }
}