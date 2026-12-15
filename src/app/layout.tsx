import "@fontsource-variable/manrope";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/cormorant-garamond/600-italic.css";
import "./globals.css";
import "./materials.css";
import { Worker } from "@/components/ui";
export const metadata = {
  title: "CroMate · Every nutrient counts.",
  description:
    "A private nutrition diary for meals, nutrients and personal trends.",
  icons: { icon: "/mark.svg", apple: "/192.png" },
};
export const viewport = {
  viewportFit: "cover",
  interactiveWidget: "resizes-content" as const,
  themeColor: "#0C0C0E",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Worker />
        {children}
      </body>
    </html>
  );
}
