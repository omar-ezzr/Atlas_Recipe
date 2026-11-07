using Core.Application.Common;
using Core.Application.DTO.Ai;
using Core.Application.Interfaces.Repositories;
using Core.Application.Interfaces.Services;
using Core.Domain.Enums;

namespace Core.Application.UseCases.Ai;

public sealed class AiRecipeGenerationService(ICuisineRepository cuisines, IAiRecipeProvider provider) : IAiRecipeGenerationService
{
    public async Task<ServiceResult<GeneratedRecipeDto>> GenerateAsync(GenerateRecipeRequest request, CancellationToken cancellationToken)
    {
        if (!request.CuisineId.HasValue || request.CuisineId == Guid.Empty || request.Topic?.Length > 200 || request.Preferences?.Length > 1000)
            return ServiceResult<GeneratedRecipeDto>.Failure("A valid cuisine and bounded input are required.", ServiceErrorType.Validation);
        var cuisine = await cuisines.GetByIdAsync(request.CuisineId.Value, cancellationToken);
        if (cuisine is null || !cuisine.IsActive)
            return ServiceResult<GeneratedRecipeDto>.Failure("Active cuisine not found.", ServiceErrorType.NotFound);

        var result = await provider.GenerateAsync(cuisine, request, cancellationToken);
        if (!Valid(result)) throw new AiRecipeException(AiRecipeError.InvalidResponse);
        result.CuisineId = cuisine.Id;
        return ServiceResult<GeneratedRecipeDto>.Success(result);
    }

    private static bool Valid(GeneratedRecipeDto? recipe) => recipe is not null
        && Text(recipe.Title, 200) && Text(recipe.Description, 2000)
        && recipe.PreparationTimeMinutes is > 0 and <= 1440
        && Enum.IsDefined(typeof(DifficultyLevel), recipe.Difficulty)
        && Optional(recipe.TraditionalName, 200) && Optional(recipe.OriginDescription, 2000) && Optional(recipe.ServingOccasion, 200)
        && recipe.Ingredients is { Count: > 0 and <= 50 }
        && recipe.Ingredients.All(i => i is not null && Text(i.Name, 200) && Text(i.Quantity, 200))
        && recipe.Steps is { Count: > 0 and <= 50 }
        && recipe.Steps.Select((step, index) => step is not null && step.StepNumber == index + 1 && Text(step.Instruction, 2000)).All(valid => valid);

    private static bool Text(string? value, int max) => !string.IsNullOrWhiteSpace(value) && value.Length <= max;
    private static bool Optional(string? value, int max) => value is null || value.Length <= max;
}
