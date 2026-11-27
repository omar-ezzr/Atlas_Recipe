using Core.Common;
using Core.DTO;
using Core.DTO.Recipe;

namespace Core.Interfaces.Services;

public interface IRecipeService
{
Task<ServiceResult<RecipieDto>> CreateDraftAsync(CreateRecipeDto dto, Guid userId, CancellationToken cancellationToken = default);
Task<ServiceResult> ChangeStatusAsync(Guid id, Core.Enums.RecipeStatus status, CancellationToken cancellationToken = default);
Task<PagedResult<RecipieDto>> GetAdminPagedAsync(Core.Enums.RecipeStatus status, int page, int pageSize, CancellationToken cancellationToken = default);
Task<RecipieDto?> GetByIdAsync(Guid id, Guid? currentUserId = null, CancellationToken cancellationToken = default);
Task<ServiceResult<RecipieDto>> CreateAsync(CreateRecipeDto dto, Guid currentUserId, CancellationToken cancellationToken = default);
Task<ServiceResult<RecipieDto>> UpdateAsync(Guid id, CreateRecipeDto dto, Guid currentUserId, bool isAdmin, CancellationToken cancellationToken = default, bool isOperator = false);
Task<ServiceResult<RecipieDto>> UpdateVideoAsync(Guid id, string? videoUrl, Guid currentUserId, CancellationToken cancellationToken = default);
Task<ServiceResult> DeleteAsync(Guid id, Guid currentUserId, bool isAdmin, CancellationToken cancellationToken = default, bool isOperator = false);
Task<ServiceResult<RecipeMediaDto>> AddMediaAsync(Guid id, Stream content, string fileName, string contentType, long length, Guid currentUserId, bool isAdmin, CancellationToken cancellationToken = default);
Task<ServiceResult> RemoveMediaAsync(Guid id, Guid mediaId, Guid currentUserId, bool isAdmin, CancellationToken cancellationToken = default);
Task<ServiceResult> SetMainMediaAsync(Guid id, Guid mediaId, Guid currentUserId, bool isAdmin, CancellationToken cancellationToken = default);
Task<ServiceResult> ReorderMediaAsync(Guid id, IReadOnlyList<Guid> mediaIds, Guid currentUserId, bool isAdmin, CancellationToken cancellationToken = default);
Task<PagedResult<RecipieDto>> GetPagedAsync(RecipeQueryParams parameters, Guid? currentUserId = null, CancellationToken cancellationToken = default);
Task<PagedResult<RecipieDto>> GetMineAsync(RecipeQueryParams parameters, Guid currentUserId, CancellationToken cancellationToken = default);
}
