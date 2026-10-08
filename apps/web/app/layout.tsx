import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/lib/auth-context';
import { ThemeProvider } from '@/lib/theme-context';
import { BookmarksProvider } from '@/components/spaces/lib/BookmarksContext';
import { BookmarksDrawerHost } from '@/components/bookmarks/BookmarksDrawerHost';
import { getCurrentUser } from '@/lib/session';
import { themeInitScript } from '@/lib/theme';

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
        alt: 'Klyro — Plan • Collaborate • Build',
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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let initialUser = null;
  try {
    initialUser = await getCurrentUser();
  } catch {
    initialUser = null;
  }

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={inter.className}>
        <ThemeProvider>
          {/* Starred state is global: both the AppShell sidebar and the
              standalone /workspace sidebar read from it. */}
          <AuthProvider>
            <BookmarksProvider>
              {children}
              <BookmarksDrawerHost />
            </BookmarksProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}