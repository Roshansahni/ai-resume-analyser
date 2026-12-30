import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev logs otherwise include password arguments and callback credentials.
  logging: {
    serverFunctions: false,
    incomingRequests: { ignore: [/^\/auth\/confirm(?:[/?]|$)/] },
  },
};

export default nextConfig;
