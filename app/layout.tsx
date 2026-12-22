import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import { DataProvider } from "@/lib/store";
import AuthGate from "@/components/AuthGate";
import Shell from "@/components/Shell";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
const SITE_NAME = "درمانگاه پاکدار";
const DESCRIPTION =
  "سیستم مدیریت درمانگاه پاکدار: پذیرش، نوبت‌دهی، ویزیت، تزریقات و خدمات، داروخانه، صندوق، گزارش‌ها و استعلام بیمه.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "درمانگاه پاکدار | سیستم مدیریت درمانگاه",
    template: "%s | درمانگاه پاکدار",
  },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ["درمانگاه پاکدار", "مدیریت درمانگاه", "پذیرش بیمار", "ویزیت", "تزریقات", "استعلام بیمه"],
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    url: "/",
    siteName: SITE_NAME,
    title: "درمانگاه پاکدار | سیستم مدیریت درمانگاه",
    description: DESCRIPTION,
    images: [{ url: "/icon.svg", width: 512, height: 512, alt: "نشان درمانگاه پاکدار" }],
  },
  twitter: {
    card: "summary",
    title: "درمانگاه پاکدار | سیستم مدیریت درمانگاه",
    description: DESCRIPTION,
    images: ["/icon.svg"],
  },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f766e",
};

/** اطلاعات ساخت‌یافته برای موتورهای جست‌وجو (کلینیک پزشکی). */
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "MedicalClinic",
  name: SITE_NAME,
  description: DESCRIPTION,
  url: SITE_URL,
  inLanguage: "fa-IR",
  medicalSpecialty: "PrimaryCare",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body>
        <AuthProvider>
          <AuthGate>
            <DataProvider>
              <Shell>{children}</Shell>
            </DataProvider>
          </AuthGate>
        </AuthProvider>
      </body>
    </html>
  );
}
