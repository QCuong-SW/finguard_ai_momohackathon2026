import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'FinGuard AI – Lá chắn tài chính thông minh',
  description:
    'Chủ động nhận diện lừa đảo XAI, giám sát biến động dòng tiền, bóc tách hợp đồng RAG và cố vấn chi tiêu cá nhân hóa.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Source+Serif+4:ital,wght@0,400;0,500;0,600;1,400;1,500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-finguard-canvas text-finguard-ink font-sans antialiased selection:bg-finguard-plumWash selection:text-finguard-plum">
        {children}
      </body>
    </html>
  );
}
