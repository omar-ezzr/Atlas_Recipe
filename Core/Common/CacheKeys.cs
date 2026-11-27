namespace Core.Common;

public static class CacheKeys
{
    public const string Categories = "categories:all";

    public const string Cuisines = "cuisines:active";

    public static string Regions(Guid cuisineId)
        => $"regions:cuisine:{cuisineId}:active";
}