import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "Founda — where founders build together", template: "%s · Founda" },
  description:
    "Founda is the community for founders in Canada and the US. Work alongside other founders, learn from people a few steps ahead, and find mentors, funding and your next hire.",
  applicationName: "Founda",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f4f2" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1110" },
  ],
};

// Runs before first paint so the page never flashes the wrong theme.
// Stored choice wins; otherwise follow the operating system.
const themeScript = `(function(){try{var t=localStorage.getItem("founda-theme");var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className="h-full">
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
