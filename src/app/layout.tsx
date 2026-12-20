import type { Metadata, Viewport } from "next";
import { Figtree, Lora } from "next/font/google";
import "./globals.css";

const sans = Figtree({ variable: "--font-sans-face", subsets: ["latin", "latin-ext"] });
const display = Lora({ variable: "--font-display-face", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "Sohbet Demo",
  description: "Türkçe karakter sohbeti demosu",
};

export const viewport: Viewport = {
  themeColor: "#1b1815",
};

// Applies the saved light/dark choice before first paint, so the page never flashes.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="light")document.documentElement.dataset.theme="light"}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" suppressHydrationWarning className={`${sans.variable} ${display.variable} h-full`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
