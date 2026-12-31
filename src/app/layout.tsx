import type { Metadata } from "next";
import localFont from "next/font/local";
import { ClerkProvider } from "@clerk/nextjs";
import { Toaster } from "@/components/ui/toaster";
import { appearanceScript } from "@/lib/appearance";
import "@fontsource-variable/manrope";
import "./globals.css";
import "./filestore.css";

const manrope = localFont({
  src: "../../node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
  variable: "--manrope-latin",
  weight: "200 800",
  display: "swap",
  adjustFontFallback: false,
});

const title = "FileStore — Your files, in order";
const description = "A focused file workspace for your PDFs, spreadsheets, and images.";

export const metadata: Metadata = {
  metadataBase: new URL("https://files.rashmiranjanparija.in"),
  title: { default: title, template: "%s · FileStore" },
  description,
  openGraph: { type: "website", siteName: "FileStore", title, description },
  twitter: { card: "summary_large_image", title, description },
  other: { "page-type": "software", "site-kind": "software" },
  icons: { icon: "/filestore.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-type="software" className={manrope.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: appearanceScript }} />
      </head>
      <body>
        <ClerkProvider
          signInFallbackRedirectUrl="/dashboard/files"
          signUpFallbackRedirectUrl="/dashboard/files"
          appearance={{
            elements: { spinner: "auth-spinner" },
            variables: {
              colorPrimary: "var(--primary-fill)",
              colorPrimaryForeground: "var(--on-primary)",
              colorForeground: "var(--ink)",
              colorMuted: "var(--panel-soft)",
              colorMutedForeground: "var(--muted-ink)",
              colorNeutral: "var(--ink)",
              colorBackground: "var(--surface)",
              colorInput: "var(--panel-soft)",
              colorInputForeground: "var(--ink)",
              borderRadius: "0.875rem",
            },
          }}
        >
          {children}
          <Toaster />
        </ClerkProvider>
      </body>
    </html>
  );
}
