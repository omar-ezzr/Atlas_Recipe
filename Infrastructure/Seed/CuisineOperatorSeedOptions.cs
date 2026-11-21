namespace Infrastructure.Seed;

public sealed class CuisineOperatorSeedOptions
{
    public bool Enabled { get; set; }
    public List<CuisineOperatorAccount> Accounts { get; set; } = [];
}

public sealed class CuisineOperatorAccount
{
    public string CuisineSlug { get; set; } = "";
    public string Email { get; set; } = "";
    public string DisplayName { get; set; } = "";
    public string Password { get; set; } = "";
}
