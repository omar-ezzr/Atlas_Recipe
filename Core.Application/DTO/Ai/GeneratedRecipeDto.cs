using Core.Application.DTO.Recipe;
using Core.Domain.Enums;

namespace Core.Application.DTO.Ai;

public sealed class GeneratedRecipeDto
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public Guid CuisineId { get; set; }
    public int PreparationTimeMinutes { get; set; }
    public DifficultyLevel Difficulty { get; set; }
    public string? TraditionalName { get; set; }
    public string? OriginDescription { get; set; }
    public bool IsTraditional { get; set; }
    public string? ServingOccasion { get; set; }
    public List<CreateIngredientDto> Ingredients { get; set; } = [];
    public List<CreateRecipeStepDto> Steps { get; set; } = [];
}
