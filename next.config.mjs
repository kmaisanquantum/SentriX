const headers = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];
export default {
  output: "standalone",
  poweredByHeader: false,
  experimental: {
    serverActions: {
      // Logo uploads are validated up to 2 MB; Next's default 1 MB action limit would reject them first.
      bodySizeLimit: "3mb",
    },
  },
  async headers() { return [{ source: "/:path*", headers }]; },
};
