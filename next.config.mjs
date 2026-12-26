/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg", "cheerio"],
  poweredByHeader: false,
};

export default nextConfig;
