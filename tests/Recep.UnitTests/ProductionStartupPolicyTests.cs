namespace Recep.UnitTests;

public sealed class ProductionStartupPolicyTests
{
    [Fact]
    public void Program_keeps_database_migration_inside_explicit_development_gate()
    {
        var program = File.ReadAllText(Path.Combine(GetRepositoryRoot(), "API", "Program.cs"));

        program.Should().Contain("app.Environment.IsDevelopment()");
        program.Should().Contain("Database:AutoMigrate");
        program.Should().Contain("await db.Database.MigrateAsync();");
        program.Should().NotContain("SeedCuisineOperatorsAsync");
        program.Should().NotContain("EnsureCreated");
        program.Should().NotContain("EnsureDeleted");
    }

    [Fact]
    public void Program_configures_forwarded_headers_before_https_redirection_rate_limiting_and_authentication()
    {
        var program = File.ReadAllText(Path.Combine(GetRepositoryRoot(), "API", "Program.cs"));

        program.Should().Contain("ReverseProxy:KnownProxies");
        program.Should().Contain("ReverseProxy:KnownNetworks");

        var forwardedIndex = program.IndexOf("app.UseForwardedHeaders();", StringComparison.Ordinal);
        var httpsIndex = program.IndexOf("app.UseHttpsRedirection();", StringComparison.Ordinal);
        var rateLimiterIndex = program.IndexOf("app.UseRateLimiter();", StringComparison.Ordinal);
        var authIndex = program.IndexOf("app.UseAuthentication();", StringComparison.Ordinal);

        forwardedIndex.Should().BeGreaterThanOrEqualTo(0);
        forwardedIndex.Should().BeLessThan(httpsIndex);
        forwardedIndex.Should().BeLessThan(rateLimiterIndex);
        forwardedIndex.Should().BeLessThan(authIndex);
    }

    private static string GetRepositoryRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null)
        {
            if (Directory.Exists(Path.Combine(directory.FullName, "API")) &&
                File.Exists(Path.Combine(directory.FullName, "Recep.sln")))
            {
                return directory.FullName;
            }

            directory = directory.Parent;
        }

        throw new InvalidOperationException("Repository root could not be located.");
    }
}
