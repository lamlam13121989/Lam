import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TikTok AI Video – Tạo video từ 1 tấm ảnh",
  description: "Tự động tạo video TikTok Affiliate & đời sống chỉ từ 1 tấm ảnh",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="antialiased">{children}</body>
    </html>
  );
}
