using System.Net;
using System.Net.Sockets;

namespace Core.Application.Validators;

public static class VideoUrlValidator
{
    public static bool IsValid(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return true;
        var input = value.Trim();
        if (input.Length > 2048 || !input.StartsWith("https://", StringComparison.OrdinalIgnoreCase) || input.Any(c => char.IsWhiteSpace(c) || char.IsControl(c) || c is '<' or '>' or '\\')) return false;
        var authority = input[8..].Split(['/', '?', '#'], 2)[0];
        if (authority.Contains('@')) return false;
        if (!Uri.TryCreate(input, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps ||
            !string.IsNullOrEmpty(uri.UserInfo) || string.IsNullOrEmpty(uri.Host)) return false;
        var host = uri.IdnHost.TrimEnd('.').ToLowerInvariant();
        if (host == "localhost" || host.EndsWith(".localhost") || host.EndsWith(".local") || host.EndsWith(".internal")) return false;
        if (IPAddress.TryParse(host.Trim('[', ']'), out var address))
        {
            if (address.IsIPv4MappedToIPv6) return false;
            if (IPAddress.IsLoopback(address)) return false;
            var bytes = address.GetAddressBytes();
            if (address.AddressFamily == AddressFamily.InterNetwork)
                return bytes[0] != 0 && bytes[0] != 10 && bytes[0] != 127 && bytes[0] < 224 &&
                       !(bytes[0] == 169 && bytes[1] == 254) && !(bytes[0] == 172 && bytes[1] is >= 16 and <= 31) &&
                       !(bytes[0] == 192 && bytes[1] == 168) && !(bytes[0] == 100 && bytes[1] is >= 64 and <= 127);
            return !bytes.Take(12).All(b => b == 0) && !address.IsIPv6LinkLocal && !address.IsIPv6SiteLocal &&
                   !address.IsIPv6Multicast && (bytes[0] & 0xfe) != 0xfc;
        }
        return host.Contains('.') && Uri.CheckHostName(host) == UriHostNameType.Dns;
    }
}
