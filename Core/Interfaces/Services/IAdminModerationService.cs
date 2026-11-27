using Core.Common;
using Core.DTO.Admin;
namespace Core.Interfaces.Services;
public interface IAdminModerationService
{
    Task<PagedResult<AdminRecipeListItemDto>> GetRecipesAsync(AdminListQuery query, CancellationToken cancellationToken = default);
    Task<PagedResult<AdminCommentListItemDto>> GetCommentsAsync(AdminCommentQuery query, CancellationToken cancellationToken = default);
    Task<PagedResult<AdminReviewListItemDto>> GetReviewsAsync(AdminReviewQuery query, CancellationToken cancellationToken = default);
}
