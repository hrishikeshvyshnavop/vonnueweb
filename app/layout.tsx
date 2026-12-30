import type { Metadata, Viewport } from "next";
import { Figtree, Geist_Mono, Inter_Tight } from "next/font/google";
import { contactEmail } from "./glow-forest/story";
import { siteDescription, siteTitle, siteUrl } from "./site";
import "./globals.css";

// The typeface of the whole site, except the preloader and the large titles.
const site = Figtree({
  variable: "--font-site",
  subsets: ["latin"],
  display: "swap",
});

// Those are set thin, close to the Helvetica Neue Thin of naya-studio-dubai.webflow.io.
const thin = Inter_Tight({
  variable: "--font-thin",
  subsets: ["latin"],
  display: "swap",
});

// The menu and the buttons.
const mono = Geist_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: siteTitle,
  description: siteDescription,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: "Vonnue", locale: "en_GB", url: "/", title: siteTitle, description: siteDescription },
  twitter: { card: "summary_large_image", title: siteTitle, description: siteDescription },
};

export const viewport: Viewport = { themeColor: "#000000", colorScheme: "dark" };

// For search engines: who this is.
const organisation = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Vonnue",
  url: siteUrl,
  logo: new URL("/vonnue-logo.svg", siteUrl).href,
  description: siteDescription,
  email: contactEmail,
});

// The preloader's sentence is for the first load of a visit (see preloader.tsx). Known before anything is painted, so that it never flashes up.
const returning = "try{if(sessionStorage.getItem('vonnue-opened'))document.body.dataset.returning=''}catch{}";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${site.variable} ${thin.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: organisation }} />
        <script dangerouslySetInnerHTML={{ __html: returning }} />
        {children}
      </body>
    </html>
  );
}
