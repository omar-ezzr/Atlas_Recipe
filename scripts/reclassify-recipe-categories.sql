-- Run manually against the intended SQL Server database after reviewing the results.
-- Only recipes owned by the seed system account and matching a known title are changed.
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @Categories TABLE (Name nvarchar(100) PRIMARY KEY, Description nvarchar(500));
    INSERT INTO @Categories (Name, Description) VALUES
        (N'Hot Dishes', N'Cooked main dishes'),
        (N'Soups', N'Soups, stews and broths'),
        (N'Breads', N'Traditional and modern breads'),
        (N'Pastries', N'Sweet and savory pastries'),
        (N'Pasta & Grains', N'Pasta, couscous, rice and grains'),
        (N'Salads & Starters', N'Salads, appetizers and starters'),
        (N'Desserts', N'Sweet dishes and desserts');

    -- Ambiguous existing names require manual resolution; never pick an arbitrary ID.
    IF EXISTS (
        SELECT 1 FROM dbo.Categories c
        JOIN @Categories wanted ON c.Name COLLATE Latin1_General_100_CI_AS = wanted.Name COLLATE Latin1_General_100_CI_AS
        GROUP BY wanted.Name HAVING COUNT(*) > 1
    )
        THROW 50001, 'Duplicate dish-type category names found; resolve them before running this script.', 1;

    INSERT INTO dbo.Categories (Id, Name, Description, CreatedAt)
    SELECT NEWID(), wanted.Name, wanted.Description, SYSUTCDATETIME()
    FROM @Categories wanted
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.Categories c WITH (UPDLOCK, HOLDLOCK)
        WHERE c.Name COLLATE Latin1_General_100_CI_AS = wanted.Name COLLATE Latin1_General_100_CI_AS
    );

    DECLARE @Recipes TABLE (Title nvarchar(200) PRIMARY KEY, CategoryName nvarchar(100));
    INSERT INTO @Recipes (Title, CategoryName) VALUES
        (N'Moroccan Chicken Tagine with Preserved Lemon', N'Hot Dishes'),
        (N'Moroccan Seven-Vegetable Couscous', N'Pasta & Grains'),
        (N'Tuscan Panzanella with Burrata', N'Salads & Starters'),
        (N'Italian Minestrone Soup', N'Soups'),
        (N'Italian Fried Artichokes', N'Salads & Starters'),
        (N'Italian Summer Spaghetti', N'Pasta & Grains'),
        (N'French Pain Perdu with Berries', N'Desserts'),
        (N'New York Bagel with Lox', N'Breads'),
        (N'American Buttermilk Pancakes', N'Desserts'),
        (N'Memphis-Style Fried Chicken', N'Hot Dishes');

    UPDATE r SET CategoryId = c.Id
    FROM dbo.Recipes r
    JOIN @Recipes seed ON r.Title COLLATE Latin1_General_100_CI_AS = seed.Title COLLATE Latin1_General_100_CI_AS
    JOIN dbo.Categories c ON c.Name COLLATE Latin1_General_100_CI_AS = seed.CategoryName COLLATE Latin1_General_100_CI_AS
    WHERE r.UserId = '11111111-1111-1111-1111-111111111111'
      AND r.CategoryId <> c.Id;

    -- A foreign-key constraint also prevents deletion if another relationship uses a category.
    DELETE c FROM dbo.Categories c
    WHERE c.Name COLLATE Latin1_General_100_CI_AS IN (N'Breakfast', N'Lunch', N'Dinner')
      AND NOT EXISTS (SELECT 1 FROM dbo.Recipes r WHERE r.CategoryId = c.Id);

    -- Remaining meal-time assignments require a person to choose their dish type.
    SELECT r.Id, r.Title, r.UserId, c.Name AS LegacyCategory
    FROM dbo.Recipes r JOIN dbo.Categories c ON c.Id = r.CategoryId
    WHERE c.Name COLLATE Latin1_General_100_CI_AS IN (N'Breakfast', N'Lunch', N'Dinner')
    ORDER BY c.Name, r.Title, r.Id;

    -- Missing or renamed seed recipes are reported for manual review.
    SELECT seed.Title AS MissingSeedTitle
    FROM @Recipes seed
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.Recipes r
        WHERE r.UserId = '11111111-1111-1111-1111-111111111111'
          AND r.Title COLLATE Latin1_General_100_CI_AS = seed.Title COLLATE Latin1_General_100_CI_AS
    )
    ORDER BY seed.Title;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
