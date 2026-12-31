package app.stead.living;

import android.content.Context;
import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Zero-dependency WebViewAssetLoader-equivalent serving assets/www/ strictly from
 * https://appassets.androidplatform.net/assets/www/ so ES modules run cleanly offline
 * with zero CORS or file:// origin security risks.
 */
public final class LocalAssetHandler {

    public static final String ASSET_HOST = "appassets.androidplatform.net";
    public static final String ASSET_BASE_PREFIX = "/assets/www/";
    public static final String START_URL = "https://" + ASSET_HOST + ASSET_BASE_PREFIX + "index.html";

    private final AssetManager assetManager;

    public LocalAssetHandler(Context context) {
        this.assetManager = context.getApplicationContext().getAssets();
    }

    public boolean isTrustedOrigin(Uri uri) {
        if (uri == null) return false;
        String scheme = uri.getScheme();
        String host = uri.getHost();
        return "https".equalsIgnoreCase(scheme) && ASSET_HOST.equalsIgnoreCase(host);
    }

    public WebResourceResponse handleRequest(Uri uri) {
        if (!isTrustedOrigin(uri)) {
            return null;
        }
        String rawPath = uri.getPath();
        if (rawPath == null || rawPath.isEmpty()) {
            return null;
        }
        if ("/favicon.ico".equals(rawPath)) {
            return new WebResourceResponse("image/x-icon", null, 204, "No Content", null, new ByteArrayInputStream(new byte[0]));
        }
        if (rawPath.equals("/assets/www") || rawPath.equals(ASSET_BASE_PREFIX)) {
            rawPath = ASSET_BASE_PREFIX + "index.html";
        }
        if (!rawPath.startsWith("/assets/")) {
            return notFound();
        }

        // Strip leading "/assets/" -> AssetManager expects relative path like "www/index.html"
        String relPath = rawPath.substring("/assets/".length());
        String cleanPath = sanitizePath(relPath);
        if (cleanPath == null || !cleanPath.startsWith("www/")) {
            return forbidden();
        }

        try {
            InputStream stream = assetManager.open(cleanPath);
            String mime = guessMimeType(cleanPath);
            String encoding = isTextMime(mime) ? "UTF-8" : null;
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-store");
            headers.put("X-Content-Type-Options", "nosniff");
            return new WebResourceResponse(mime, encoding, 200, "OK", headers, stream);
        } catch (IOException e) {
            // Friendly SPA fallback only when no extension is requested
            if (!cleanPath.contains(".")) {
                try {
                    InputStream index = assetManager.open("www/index.html");
                    Map<String, String> headers = new HashMap<>();
                    headers.put("Cache-Control", "no-store");
                    return new WebResourceResponse("text/html", "UTF-8", 200, "OK", headers, index);
                } catch (IOException ignored) {
                    return notFound();
                }
            }
            return notFound();
        }
    }

    private static String sanitizePath(String path) {
        if (path == null || path.indexOf('\0') >= 0 || path.indexOf('\\') >= 0) {
            return null;
        }
        String[] parts = path.split("/");
        StringBuilder out = new StringBuilder();
        for (String part : parts) {
            if (part.isEmpty() || ".".equals(part)) continue;
            if ("..".equals(part)) return null; // Reject path traversal outright
            if (out.length() > 0) out.append('/');
            out.append(part);
        }
        return out.toString();
    }

    private static String guessMimeType(String path) {
        int dot = path.lastIndexOf('.');
        String ext = dot >= 0 ? path.substring(dot + 1).toLowerCase(Locale.US) : "";
        switch (ext) {
            case "html":
            case "htm":
                return "text/html";
            case "css":
                return "text/css";
            case "js":
            case "mjs":
                return "application/javascript";
            case "json":
                return "application/json";
            case "webmanifest":
                return "application/manifest+json";
            case "svg":
                return "image/svg+xml";
            case "png":
                return "image/png";
            case "jpg":
            case "jpeg":
                return "image/jpeg";
            case "webp":
                return "image/webp";
            case "ico":
                return "image/x-icon";
            case "woff2":
                return "font/woff2";
            case "woff":
                return "font/woff";
            case "txt":
                return "text/plain";
            default:
                return "application/octet-stream";
        }
    }

    private static boolean isTextMime(String mime) {
        return mime.startsWith("text/")
                || "application/javascript".equals(mime)
                || "application/json".equals(mime)
                || "application/manifest+json".equals(mime)
                || "image/svg+xml".equals(mime);
    }

    private static WebResourceResponse notFound() {
        return new WebResourceResponse(
                "text/plain",
                "UTF-8",
                404,
                "Not Found",
                null,
                new ByteArrayInputStream("Not Found".getBytes(StandardCharsets.UTF_8))
        );
    }

    private static WebResourceResponse forbidden() {
        return new WebResourceResponse(
                "text/plain",
                "UTF-8",
                403,
                "Forbidden",
                null,
                new ByteArrayInputStream("Forbidden".getBytes(StandardCharsets.UTF_8))
        );
    }
}
