/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Prisma needs to be treated as external in server components / RSC
  serverExternalPackages: ["@prisma/client", "prisma"],
};

export default nextConfig;
