import type { NextConfig } from "next";

// BUILD_TARGET=mobile produces a static export in out/ that Capacitor bundles into the Android/iOS app.
// The normal web build (no BUILD_TARGET) is unchanged.
const isMobile = process.env.BUILD_TARGET === "mobile";

if (isMobile && !process.env.NEXT_PUBLIC_API_URL) {
  throw new Error("Mobile builds need NEXT_PUBLIC_API_URL (an absolute URL, HTTPS for release builds).");
}

const nextConfig: NextConfig = {
  devIndicators: false, // no Next.js badge over the command center
  turbopack: {
    root: __dirname,
  },
  env: {
    NEXT_PUBLIC_BUILD_TARGET: isMobile ? "mobile" : "web",
  },
  ...(isMobile && {
    output: "export",
    trailingSlash: true, // /fare → /fare/index.html, which the app's WebView serves directly
    images: { unoptimized: true },
  }),
};

export default nextConfig;
