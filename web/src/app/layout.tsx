import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const paperlogy = localFont({
  src: [
    { path: '../fonts/Paperlogy-400.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/Paperlogy-500.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/Paperlogy-600.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/Paperlogy-700.woff2', weight: '700', style: 'normal' },
    { path: '../fonts/Paperlogy-800.woff2', weight: '800', style: 'normal' },
    { path: '../fonts/Paperlogy-900.woff2', weight: '900', style: 'normal' },
  ],
  variable: '--font-paperlogy',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Dropin',
  description: '사람들이 남긴 곡으로 공간의 분위기가 바뀌는 음악 지도',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0b0b0d',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" className={paperlogy.variable}>
      <body>{children}</body>
    </html>
  );
}
