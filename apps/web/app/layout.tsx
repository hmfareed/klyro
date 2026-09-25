import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/lib/auth-context';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'Klyro — Where the Work Comes Together',
  description:
    'Klyro connects projects, people, code, and tools into one powerful workspace for modern software teams.',
  icons: {
    icon: '/brand/klyro-icon.svg',
    shortcut: '/brand/klyro-icon.svg',
    apple: '/brand/klyro-icon.png',
  },
  openGraph: {
    title: 'Klyro — Where the Work Comes Together',
    description:
      'Klyro connects projects, people, code, and tools into one powerful workspace for modern software teams.',
    images: [
      {
        url: '/brand/klyro-official-logo.png',
        alt: 'Klyro — Code • Collaborate • Build',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Klyro — Where the Work Comes Together',
    description:
      'Klyro connects projects, people, code, and tools into one powerful workspace for modern software teams.',
    images: ['/brand/klyro-official-logo.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}