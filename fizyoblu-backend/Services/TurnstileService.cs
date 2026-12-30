using System.Text.Json;
using System.Text.Json.Serialization;

namespace FizyoBlu.Backend.Services;

public interface ITurnstileService
{
    Task<bool> VerifyTokenAsync(string? token, string? remoteIp, CancellationToken cancellationToken = default);
}

public class TurnstileService : ITurnstileService
{
    private const string SiteVerifyUrl = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _config;
    private readonly ILogger<TurnstileService> _logger;

    public TurnstileService(
        IHttpClientFactory httpClientFactory,
        IConfiguration config,
        ILogger<TurnstileService> logger)
    {
        _httpClientFactory = httpClientFactory;
        _config = config;
        _logger = logger;
    }

    public async Task<bool> VerifyTokenAsync(string? token, string? remoteIp, CancellationToken cancellationToken = default)
    {
        bool enabled = _config.GetValue("Turnstile:Enabled", true);
        if (!enabled)
        {
            return true;
        }

        if (string.IsNullOrWhiteSpace(token))
        {
            return false;
        }

        var secretKey = _config["Turnstile:SecretKey"];
        if (string.IsNullOrWhiteSpace(secretKey))
        {
            _logger.LogError("Turnstile aktif ancak Turnstile:SecretKey yapılandırılmamış.");
            return false;
        }

        try
        {
            var formFields = new List<KeyValuePair<string, string>>
            {
                new("secret", secretKey),
                new("response", token.Trim())
            };

            if (!string.IsNullOrWhiteSpace(remoteIp) &&
                !string.Equals(remoteIp, "unknown", StringComparison.OrdinalIgnoreCase))
            {
                formFields.Add(new("remoteip", remoteIp));
            }

            var client = _httpClientFactory.CreateClient("Turnstile");
            using var content = new FormUrlEncodedContent(formFields);
            using var response = await client.PostAsync(SiteVerifyUrl, content, cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning("Cloudflare Turnstile siteverify HTTP hatası: {StatusCode}", response.StatusCode);
                return false;
            }

            var payload = await response.Content.ReadFromJsonAsync<TurnstileVerifyResponse>(
                cancellationToken: cancellationToken);

            if (payload?.Success == true)
            {
                return true;
            }

            _logger.LogWarning(
                "Cloudflare Turnstile doğrulaması reddedildi. Kodlar: {ErrorCodes}",
                payload?.ErrorCodes != null ? string.Join(", ", payload.ErrorCodes) : "yok");

            return false;
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
        {
            _logger.LogWarning(ex, "Cloudflare Turnstile doğrulaması sırasında bağlantı veya yanıt hatası.");
            return false;
        }
    }

    private sealed class TurnstileVerifyResponse
    {
        [JsonPropertyName("success")]
        public bool Success { get; set; }

        [JsonPropertyName("error-codes")]
        public string[]? ErrorCodes { get; set; }
    }
}
