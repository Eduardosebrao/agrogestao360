import type { NextConfig } from "next";

// cacheComponents desativado: aplicação 100% autenticada e dinâmica (dados por usuário/RLS).
const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
