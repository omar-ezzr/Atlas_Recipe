using Core.Common;
using Core.Enums;

namespace Core.Entities;

public sealed class RecipeMedia : BaseEntity
{
    public Guid RecipeId { get; set; }
    public Recipie Recipe { get; set; } = default!;
    public string Url { get; set; } = default!;
    public RecipeMediaType MediaType { get; set; }
    public string ContentType { get; set; } = default!;
    public bool IsMain { get; set; }
    public int SortOrder { get; set; }
}
