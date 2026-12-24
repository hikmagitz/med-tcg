import type { Metadata, Viewport } from "next";
import "@fontsource/alegreya/700.css";
import "@fontsource/alegreya/800.css";
import "@fontsource/alegreya/500-italic.css";
import "@fontsource/alegreya-sans/400.css";
import "@fontsource/alegreya-sans/500.css";
import "@fontsource/alegreya-sans/700.css";
import "./globals.css";
import "./intro.css";
import { Intro } from "@/components/Intro";
import { Nav } from "@/components/Nav";
import { INTRO_SCRIPT } from "@/components/intro-script";

export const metadata: Metadata = {
  title: { default: "Grand Rounds, a medical trading card game", template: "%s | Grand Rounds" },
  description: "Collect 1,000 medical cards, build a deck and win duels by knowing your medicine.",
};
export const viewport: Viewport = { themeColor: "#12383c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
        <Intro />
        <Nav />
        <main>{children}</main>
      </body>
    </html>
  );
}
