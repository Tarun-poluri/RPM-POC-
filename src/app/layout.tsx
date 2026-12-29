import type { Metadata } from "next";
import { Hanken_Grotesk } from "next/font/google";
import NextTopLoader from "nextjs-toploader";
import Layout from "@/components/hoc/main-layout";
import "./globals.css";
import type { ChildrenProps } from "@/types/components/common-type";

const hanken = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-hanken",
});

export const metadata: Metadata = {
  title: "RPM",
  description: "COPD remote patient monitoring",
};

export default function RootLayout({ children }: ChildrenProps) {
  return (
    <html lang="en" className={hanken.variable}>
      <body className="font-sans antialiased">
        <NextTopLoader />
        <Layout>{children}</Layout>
      </body>
    </html>
  );
}
