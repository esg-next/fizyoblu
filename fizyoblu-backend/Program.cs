using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Threading.RateLimiting;
using FizyoBlu.Backend.Data;
using FizyoBlu.Backend.Extensions;
using FizyoBlu.Backend.Middleware;
using FizyoBlu.Backend.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);

static string? FirstNonEmpty(params string?[] values)
{
    foreach (var value in values)
    {
        var cleaned = value?.Trim().Trim('"', '\'').Trim();
        if (!string.IsNullOrWhiteSpace(cleaned))
        {
            return cleaned;
        }
    }
    return null;
}

// 1. Fail-Fast Required Configuration Check (skipped only for EF Core design-time tooling)
var rawConn = FirstNonEmpty(
    Environment.GetEnvironmentVariable("DATABASE_URL"),
    builder.Configuration["DATABASE_URL"],
    builder.Configuration.GetConnectionString("DefaultConnection"),
    builder.Configuration["ConnectionStrings:DefaultConnection"]
);

var jwtSecret = builder.Configuration["Jwt:Secret"];
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "FizyoBluApi";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "FizyoBluFrontend";

if (!EF.IsDesignTime)
{
    var missingConfigs = new List<string>();

    if (string.IsNullOrWhiteSpace(jwtSecret))
    {
        missingConfigs.Add("Jwt__Secret");
    }
    else if (!builder.Environment.IsDevelopment() && jwtSecret.Length < 32)
    {
        missingConfigs.Add("Jwt__Secret (en az 32 karakter olmalıdır)");
    }

    if (!builder.Environment.IsDevelopment())
    {
        if (string.IsNullOrWhiteSpace(builder.Configuration["AdminUser:Email"]))
            missingConfigs.Add("AdminUser__Email");

        if (string.IsNullOrWhiteSpace(builder.Configuration["AdminUser:Password"]))
            missingConfigs.Add("AdminUser__Password");

        if (string.IsNullOrWhiteSpace(rawConn))
            missingConfigs.Add("DATABASE_URL");

        bool turnstileEnabled = builder.Configuration.GetValue("Turnstile:Enabled", true);
        if (turnstileEnabled && string.IsNullOrWhiteSpace(builder.Configuration["Turnstile:SecretKey"]))
            missingConfigs.Add("Turnstile__SecretKey");
    }

    if (missingConfigs.Count > 0)
    {
        throw new InvalidOperationException(
            $"Uygulama başlatılamadı. Eksik veya geçersiz yapılandırma değerleri: {string.Join(", ", missingConfigs)}");
    }
}

// 2. Database Configuration (PostgreSQL / SQLite auto-detection)
var effectiveConn = rawConn ?? "Host=localhost;Port=5432;Database=fizyoblu_db;Username=postgres;Password=postgres";
string npgsqlConn = effectiveConn;
bool isPostgresUrl = effectiveConn.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) ||
                     effectiveConn.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase);
bool isRemotePostgres = isPostgresUrl ||
                        effectiveConn.Contains("neon.tech", StringComparison.OrdinalIgnoreCase) ||
                        effectiveConn.Contains("railway", StringComparison.OrdinalIgnoreCase);

if (isPostgresUrl)
{
    var uri = new Uri(effectiveConn);
    var userInfo = uri.UserInfo.Split(':', 2);
    var user = Uri.UnescapeDataString(userInfo[0]);
    var pass = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : string.Empty;
    var port = uri.Port > 0 ? uri.Port : 5432;
    var db = Uri.UnescapeDataString(uri.AbsolutePath.TrimStart('/'));

    var query = QueryHelpers.ParseQuery(uri.Query);
    var sslModeStr = query
        .FirstOrDefault(kv =>
            kv.Key.Equals("sslmode", StringComparison.OrdinalIgnoreCase) ||
            kv.Key.Equals("ssl_mode", StringComparison.OrdinalIgnoreCase) ||
            kv.Key.Equals("ssl mode", StringComparison.OrdinalIgnoreCase))
        .Value.FirstOrDefault()?.Trim().ToLowerInvariant();

    SslMode sslMode;
    if (!string.IsNullOrEmpty(sslModeStr))
    {
        sslMode = sslModeStr switch
        {
            "disable" => SslMode.Disable,
            "allow" => SslMode.Allow,
            "prefer" => SslMode.Prefer,
            "require" => SslMode.Require,
            "verify-ca" => SslMode.VerifyCA,
            "verify-full" => SslMode.VerifyFull,
            _ => SslMode.Prefer
        };
    }
    else
    {
        var sslFlag = query
            .FirstOrDefault(kv => kv.Key.Equals("ssl", StringComparison.OrdinalIgnoreCase))
            .Value.FirstOrDefault()?.Trim().ToLowerInvariant();

        sslMode = sslFlag switch
        {
            "false" or "0" => SslMode.Disable,
            "true" or "1" => SslMode.Require,
            _ => SslMode.Prefer
        };
    }

    var csb = new NpgsqlConnectionStringBuilder
    {
        Host = uri.Host,
        Port = port,
        Database = db,
        Username = user,
        Password = pass,
        SslMode = sslMode
    };

    npgsqlConn = csb.ConnectionString;
}

var dbProvider = builder.Configuration["DatabaseProvider"] ?? "Auto";

// In local environment without running Postgres, use SQLite smoothly. In production or with remote/configured Postgres, use PostgreSQL.
bool usePostgres = dbProvider.Equals("PostgreSQL", StringComparison.OrdinalIgnoreCase) ||
                   isRemotePostgres ||
                   (!builder.Environment.IsDevelopment() && !dbProvider.Equals("SQLite", StringComparison.OrdinalIgnoreCase));

if (builder.Environment.IsDevelopment() && dbProvider.Equals("Auto", StringComparison.OrdinalIgnoreCase) && !isRemotePostgres)
{
    try
    {
        using var testSocket = new System.Net.Sockets.Socket(System.Net.Sockets.AddressFamily.InterNetwork, System.Net.Sockets.SocketType.Stream, System.Net.Sockets.ProtocolType.Tcp);
        var result = testSocket.BeginConnect("127.0.0.1", 5432, null, null);
        var success = result.AsyncWaitHandle.WaitOne(500, true);
        if (success && testSocket.Connected)
        {
            usePostgres = true;
            testSocket.EndConnect(result);
        }
        else
        {
            usePostgres = false;
        }
    }
    catch
    {
        usePostgres = false;
    }
}

builder.Services.AddDbContext<AppDbContext>(options =>
{
    if (usePostgres)
    {
        options.UseNpgsql(npgsqlConn);
    }
    else
    {
        options.UseSqlite("Data Source=fizyoblu.db");
    }
});

// 3. Forwarded Headers for Cloudflare + Railway Proxy Chain
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
    options.ForwardLimit = 2;
});

// 4. Services Registration
builder.Services.AddHttpContextAccessor();
builder.Services.AddHttpClient("Turnstile", client =>
{
    client.Timeout = TimeSpan.FromSeconds(10);
});
builder.Services.AddScoped<ITokenService, TokenService>();
builder.Services.AddScoped<ITurnstileService, TurnstileService>();
builder.Services.AddSingleton<IImageOptimizationService, SkiaImageOptimizationService>();
builder.Services.AddScoped<IFileStorageService, PostgresFileStorageService>();
builder.Services.AddScoped<IMediaReferenceService, MediaReferenceService>();
builder.Services.AddScoped<ILocalImageMigrationService, LocalImageMigrationService>();

// 5. JWT Authentication & HttpOnly Cookie Support
var signingKeyMaterial = !string.IsNullOrWhiteSpace(jwtSecret)
    ? jwtSecret
    : "design-time-ef-placeholder-key-at-least-32-chars";

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.RequireHttpsMetadata = false;
    options.SaveToken = true;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKeyMaterial)),
        ValidateIssuer = true,
        ValidIssuer = jwtIssuer,
        ValidateAudience = true,
        ValidAudience = jwtAudience,
        ValidateLifetime = true,
        ClockSkew = TimeSpan.Zero
    };

    // Extract token from either Authorization header or HttpOnly Cookie "fizyoblu_token"
    options.Events = new JwtBearerEvents
    {
        OnMessageReceived = context =>
        {
            if (string.IsNullOrEmpty(context.Token))
            {
                if (context.Request.Cookies.TryGetValue("fizyoblu_token", out var cookieToken))
                {
                    context.Token = cookieToken;
                }
            }
            return Task.CompletedTask;
        }
    };
});

builder.Services.AddAuthorization();

// 6. CORS (Configurable via Cors:AllowedOrigins env Cors__AllowedOrigins + optional *.pages.dev)
var allowedOrigins = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
var rawAllowedOrigins = builder.Configuration["Cors:AllowedOrigins"];
if (!string.IsNullOrWhiteSpace(rawAllowedOrigins))
{
    foreach (var origin in rawAllowedOrigins.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
    {
        allowedOrigins.Add(origin.TrimEnd('/'));
    }
}

var arrayAllowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>();
if (arrayAllowedOrigins != null)
{
    foreach (var origin in arrayAllowedOrigins)
    {
        if (!string.IsNullOrWhiteSpace(origin))
        {
            allowedOrigins.Add(origin.Trim().TrimEnd('/'));
        }
    }
}

bool allowCloudflarePagesPreview = builder.Configuration.GetValue("Cors:AllowCloudflarePagesPreview", true);
bool isDevelopment = builder.Environment.IsDevelopment();

builder.Services.AddCors(options =>
{
    options.AddPolicy("FizyoBluCors", policy =>
    {
        policy.SetIsOriginAllowed(origin =>
            {
                if (string.IsNullOrWhiteSpace(origin)) return false;

                var normalized = origin.Trim().TrimEnd('/');
                if (allowedOrigins.Contains(normalized))
                {
                    return true;
                }

                if (!Uri.TryCreate(normalized, UriKind.Absolute, out var uri))
                {
                    return false;
                }

                if (allowCloudflarePagesPreview &&
                    uri.Scheme == Uri.UriSchemeHttps &&
                    uri.Host.EndsWith(".pages.dev", StringComparison.OrdinalIgnoreCase))
                {
                    return true;
                }

                if (isDevelopment &&
                    (uri.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase) || uri.Host == "127.0.0.1"))
                {
                    return true;
                }

                return false;
            })
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

builder.Services.AddControllers();

// 6.5 Rate Limiting (partitioned by real client IP behind Cloudflare + Railway)
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.OnRejected = async (context, cancellationToken) =>
    {
        int retryAfterSeconds = 60;
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
        {
            retryAfterSeconds = Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds));
        }

        context.HttpContext.Response.Headers.RetryAfter = retryAfterSeconds.ToString(CultureInfo.InvariantCulture);
        context.HttpContext.Response.ContentType = "application/json; charset=utf-8";

        var body = JsonSerializer.Serialize(new
        {
            success = false,
            statusCode = StatusCodes.Status429TooManyRequests,
            message = $"Çok fazla istek gönderdiniz. Lütfen {retryAfterSeconds} saniye sonra tekrar deneyin.",
            retryAfterSeconds
        });

        await context.HttpContext.Response.WriteAsync(body, cancellationToken);
    };

    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(httpContext =>
    {
        if (HttpMethods.IsOptions(httpContext.Request.Method) ||
            httpContext.Request.Path.StartsWithSegments("/health"))
        {
            return RateLimitPartition.GetNoLimiter("exempt");
        }

        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: $"general:{httpContext.GetRealClientIp()}",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 100,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            });
    });

    options.AddPolicy("general-api", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: $"general:{httpContext.GetRealClientIp()}",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 100,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            }));

    options.AddPolicy("auth-login", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: $"auth-login:{httpContext.GetRealClientIp()}",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            }));

    options.AddPolicy("contact-form", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: $"contact-form:{httpContext.GetRealClientIp()}",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 3,
                Window = TimeSpan.FromMinutes(10),
                QueueLimit = 0,
                AutoReplenishment = true
            }));
});

var app = builder.Build();

// 7. Middleware Pipeline (ForwardedHeaders first behind Cloudflare + Railway)
app.UseForwardedHeaders();
app.UseMiddleware<ExceptionHandlingMiddleware>();

app.UseRouting();
app.UseCors("FizyoBluCors");
app.UseRateLimiter();

// Serve static assets only if webroot exists (new uploads are stored in PostgreSQL)
var webRoot = app.Environment.WebRootPath ?? Path.Combine(app.Environment.ContentRootPath, "wwwroot");
if (Directory.Exists(webRoot))
{
    app.UseStaticFiles();
}

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// Health check endpoint
app.MapGet("/health", () => Results.Ok(new { status = "healthy", timestamp = DateTime.UtcNow, service = "FizyoBlu Backend API", database = usePostgres ? "PostgreSQL" : "SQLite" }));

// 6. Database Migration & Seeding (skipped during EF Core design-time tooling)
if (!EF.IsDesignTime)
{
    using var scope = app.Services.CreateScope();
    var services = scope.ServiceProvider;
    var logger = services.GetRequiredService<ILogger<Program>>();
    var context = services.GetRequiredService<AppDbContext>();

    try
    {
        if (usePostgres)
        {
            var logCsb = new NpgsqlConnectionStringBuilder(npgsqlConn);
            logger.LogInformation(
                "Veritabanı kontrol ediliyor (PostgreSQL: Host={Host}, Port={Port}, Database={Database}, SslMode={SslMode})...",
                logCsb.Host, logCsb.Port, logCsb.Database, logCsb.SslMode);
        }
        else
        {
            logger.LogInformation("Veritabanı kontrol ediliyor (SQLite)...");
        }
        await DatabaseSchemaMigrator.EnsureSchemaReadyAsync(context, usePostgres, logger);

        await DbInitializer.SeedAsync(context, app.Configuration);
        logger.LogInformation("Veritabanı hazır ve seed verileri tamamlandı.");

        var localMigration = services.GetRequiredService<ILocalImageMigrationService>();
        var migrationReport = await localMigration.MigrateLocalImagesAsync(dryRun: false);
        if (migrationReport.TotalLocalReferencesFound > 0)
        {
            logger.LogInformation(
                "Yerel görsel geçiş özeti: Toplam={Total}, Taşınan={Migrated}, Eksik={Missing}",
                migrationReport.TotalLocalReferencesFound,
                migrationReport.MigratedCount,
                migrationReport.MissingCount);
        }
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "Veritabanı başlatma hatası.");
    }
}

app.Run();
