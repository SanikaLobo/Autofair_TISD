import type { Metadata, Viewport } from "next";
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
  themeColor: "#FFFFFF",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,700;1,9..40,400&family=JetBrains+Mono:wght@400;500;700;800&family=Noto+Sans+Devanagari:wght@400;600;700;900&display=swap" rel="stylesheet" />
      </head>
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
