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
import '@fontsource/noto-sans/vietnamese-400';

import '@/app/globals';

export const metadata: Metadata = {
  title: 'Calendo',
  description:
    'Bài thuyết trình tương tác về sản phẩm và thiết kế kỹ thuật của Calendo, ứng dụng đặt phòng họp nội bộ.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { colorScheme: 'light' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
