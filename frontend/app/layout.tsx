import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo/standard.css"; // self-hosted, so the app has its fonts offline
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-sans-devanagari/600.css";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { Providers } from "./providers";
import { SocketProvider } from "./SocketProvider";

export const metadata: Metadata = {
  title: {
    default: "AutoFair — Auto-Rickshaw Fare Verification, Mumbai",
    template: "%s | AutoFair",
  },
  description:
    "AutoFair helps Mumbai passengers verify auto-rickshaw fares, report misconduct, and stay safe. Scan your meter, compare fares, file complaints, and send SOS alerts.",
  keywords: [
    "auto rickshaw",
    "fare calculator",
    "Mumbai",
    "passenger safety",
    "meter verification",
    "complaint",
    "SOS",
    "civic tech",
  ],
  authors: [{ name: "AutoFair Team" }],
  creator: "AutoFair",
  openGraph: {
    type: "website",
    locale: "en_IN",
    title: "AutoFair — Auto-Rickshaw Fare Verification",
    description: "Verify auto-rickshaw fares, report misconduct, and stay safe in Mumbai.",
    siteName: "AutoFair",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // draw under the notch; the layout pads itself with safe-area insets
  themeColor: "#F2F2F0",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className="bg-background text-foreground antialiased">
        <Providers>
          <SocketProvider>
            {children}
          </SocketProvider>
        </Providers>
      </body>
    </html>
  );
}
