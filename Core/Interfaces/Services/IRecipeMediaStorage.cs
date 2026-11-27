using Core.DTO.Recipe;
namespace Core.Interfaces.Services;
public interface IRecipeMediaStorage { Task<string> SaveAsync(RecipeMediaUpload upload, CancellationToken cancellationToken = default); Task DeleteAsync(string url, CancellationToken cancellationToken = default); }
