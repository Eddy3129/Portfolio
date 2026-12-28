/** @type {import('next').NextConfig} */
const nextConfig = {
  // what the rooms are made of: kept by the browser for a day, and used for a week more while it looks for a newer one
  async headers() {
    if (process.env.NODE_ENV !== "production") return [];
    return [{ source: "/:kind(textures|light|scans|hud|icons|narration|music|voices|lift)/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] }];
  },
  images: {
    qualities: [75, 90], // Next 16 only serves listed qualities; 90 for the avatar
    remotePatterns: [
      new URL('https://**.graphassets.com/**')
    ],
  },
};

export default nextConfig;
