import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Klyro — Code • Collaborate • Build',
  description: 'The all-in-one platform for developers collaboration, meetings and workspace.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased selection:bg-indigo-500 selection:text-white">
        {children}
      </body>
    </html>
  );
}
