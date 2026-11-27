using Core.Common;
using Core.DTO;
using Core.DTO.Recipe;
using Core.DTO.Users;
using Core.DTO.Cuisines;

namespace Core.Interfaces.Services;

public interface IUserProfileService
{
    Task<ServiceResult<PublicUserProfileDto>> GetPublicProfileAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<ServiceResult<PagedResult<RecipieDto>>> GetUserRecipesAsync(Guid userId, RecipeQueryParams parameters, CancellationToken cancellationToken = default);
    Task<PagedResult<ProfileRecipeDto>> GetActivityRecipesAsync(Guid userId, bool liked, int page, int pageSize, CancellationToken cancellationToken = default);
    Task<PagedResult<CuisineDto>> GetFollowingAsync(Guid userId, int page, int pageSize, CancellationToken cancellationToken = default);
    Task<ServiceResult<PublicUserProfileDto>> UpdateCurrentProfileAsync(Guid currentUserId, UpdatePublicUserProfileDto dto, CancellationToken cancellationToken = default);
}
