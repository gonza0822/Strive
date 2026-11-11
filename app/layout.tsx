import type { Metadata } from "next";
import { Sora } from "next/font/google";
import { Providers } from "@/components/providers/Providers";
import { brandAssets, homeContent } from "@/lib/content/home";
import "./globals.css";

const sans = Sora({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: homeContent.metaTitle,
  description: homeContent.metaDescription,
  robots: { index: false, follow: false },
  icons: {
    icon: brandAssets.logoSrc,
    apple: brandAssets.logoSrc,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${sans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
