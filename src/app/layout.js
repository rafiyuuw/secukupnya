import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { SecukupnyaProvider } from "@/context/SecukupnyaContext";
import AppShell from "@/components/layout/AppShell";

const jakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata = {
  title: "Secukupnya | Manajemen Operasional UMKM Kuliner",
  description:
    "Masak secukupnya, bukan sebanyak-banyaknya. Platform manajemen stok, resep, penjualan, dan asisten operasional untuk warung makan dan usaha kuliner rumahan.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="id"
      className={`${jakartaSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#F8F8F3] text-[#26352A] antialiased">
        <SecukupnyaProvider>
          <AppShell>{children}</AppShell>
        </SecukupnyaProvider>
      </body>
    </html>
  );
}
