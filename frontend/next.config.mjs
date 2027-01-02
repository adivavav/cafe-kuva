export default {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value:
              "base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; img-src 'self' data:",
          },
        ],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
  devIndicators: false,
  async rewrites() {
    const backend = process.env.KUVA_API_ORIGIN;
    // On Vercel the root service routing forwards /api directly to Laravel.
    if (process.env.VERCEL === "1") return [];
    const url = new URL(backend || "http://127.0.0.1:8321");
    if (
      (backend && url.protocol !== "https:") ||
      url.username || url.password || url.pathname !== "/" || url.search || url.hash
    ) {
      throw new Error("KUVA_API_ORIGIN must be an HTTPS origin without credentials or path.");
    }
    return [
      {
        source: "/api/:path*",
        destination: url.origin + "/api/:path*",
      },
    ];
  },
};
