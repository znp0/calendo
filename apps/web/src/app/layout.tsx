import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import '@fontsource/be-vietnam-pro/latin-400';
import '@fontsource/be-vietnam-pro/latin-500';
import '@fontsource/be-vietnam-pro/latin-600';
import '@fontsource/be-vietnam-pro/latin-700';
import '@fontsource/be-vietnam-pro/vietnamese-400';
import '@fontsource/be-vietnam-pro/vietnamese-500';
import '@fontsource/be-vietnam-pro/vietnamese-600';
import '@fontsource/be-vietnam-pro/vietnamese-700';
import '@fontsource/noto-sans/latin-400';
import '@fontsource/noto-sans/latin-500';
import '@fontsource/noto-sans/latin-600';
import '@fontsource/noto-sans/latin-700';
import '@fontsource/noto-sans/vietnamese-400';
import '@fontsource/noto-sans/vietnamese-500';
import '@fontsource/noto-sans/vietnamese-600';
import '@fontsource/noto-sans/vietnamese-700';

import '@/app/globals';

export const viewport: Viewport = { colorScheme: 'light' };

export const metadata: Metadata = {
  title: 'Calendo | Meeting room booking',
  description: 'Your shared workspace for meeting rooms and schedules.',
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className="light">
      <body>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
