using System.Net;

namespace FizyoBlu.Backend.Extensions;

public static class HttpContextExtensions
{
    /// <summary>
    /// Resolves the real client IP behind Cloudflare and Railway proxies
    /// using CF-Connecting-IP -> X-Forwarded-For -> RemoteIpAddress precedence.
    /// </summary>
    public static string GetRealClientIp(this HttpContext context)
    {
        if (context.Request.Headers.TryGetValue("CF-Connecting-IP", out var cfIpValues))
        {
            var cfIp = cfIpValues.FirstOrDefault()?.Trim();
            if (!string.IsNullOrEmpty(cfIp) && IPAddress.TryParse(cfIp, out var parsedCfIp))
            {
                return parsedCfIp.ToString();
            }
        }

        if (context.Request.Headers.TryGetValue("X-Forwarded-For", out var xffValues))
        {
            var raw = xffValues.FirstOrDefault();
            if (!string.IsNullOrWhiteSpace(raw))
            {
                foreach (var entry in raw.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
                {
                    if (IPAddress.TryParse(entry, out var parsedXffIp))
                    {
                        return parsedXffIp.ToString();
                    }
                }
            }
        }

        return context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    }
}
