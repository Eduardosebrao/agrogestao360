import type { NextConfig } from "next";

// cacheComponents desativado: aplicação 100% autenticada e dinâmica (dados por usuário/RLS).
const nextConfig: NextConfig = {
  poweredByHeader: false,
};

export default nextConfig;
