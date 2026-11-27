using Core.Entities;

namespace Core.Interfaces.Services;

public interface ITokenService
{
    string CreateAccessToken(Users user);
    string CreateRefreshToken();
    int GetRefreshTokenDays();
}
