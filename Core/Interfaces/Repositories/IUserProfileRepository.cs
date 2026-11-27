using Core.Common;
using Core.DTO;
using Core.DTO.Recipe;
using Core.DTO.Users;
using Core.DTO.Cuisines;
using Core.Entities;

namespace Core.Interfaces.Repositories;

public interface IUserProfileRepository
{
    Task<PublicUserProfileDto?> GetPublicProfileAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<Users?> GetActiveUserForUpdateAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<PagedResult<RecipieDto>> GetUserRecipesAsync(Guid userId, RecipeQueryParams parameters, CancellationToken cancellationToken = default);
    Task<PagedResult<ProfileRecipeDto>> GetActivityRecipesAsync(Guid userId, bool liked, int page, int pageSize, CancellationToken cancellationToken = default);
    Task<PagedResult<CuisineDto>> GetFollowingAsync(Guid userId, int page, int pageSize, CancellationToken cancellationToken = default);
    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
