import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { SpatialBackground } from '@/components/SpatialBackground';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'G-33 Ke Dhurandhar — Shared Study Space',
  description:
    'Shared notes library, study tutor, and group chat for G-33 Ke Dhurandhar.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full text-slate-900 selection:bg-slate-900/15 dark:text-slate-100 dark:selection:bg-white/20">
        <SpatialBackground />
        {children}
      </body>
    </html>
  );
}
