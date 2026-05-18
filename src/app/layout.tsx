import type { Metadata, Viewport } from 'next';
import './globals.css';
import UserGate from '@/components/UserGate';

export const metadata: Metadata = {
  title: 'تمريني',
  description: 'تتبع تمارينك وأوزانك',
  manifest: (process.env.NEXT_PUBLIC_BASE_PATH || '') + '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'تمريني',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#000000',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
      </head>
      <body className="bg-black text-white min-h-dvh">
        <UserGate>{children}</UserGate>
      </body>
    </html>
  );
}
