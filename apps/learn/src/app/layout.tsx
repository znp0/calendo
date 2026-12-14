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

import { CourseHeader, CourseNavigation } from '@/components/course-navigation';
import { ProgressProvider } from '@/components/progress-provider';

import '@/app/globals';

export const metadata: Metadata = {
  title: {
    default: 'Calendo Learn | DevOps, in practice',
    template: '%s | Calendo Learn',
  },
  description:
    'Learn Docker, networking, deployment, CI/CD, and recovery through practical Calendo exercises.',
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { colorScheme: 'light' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <ProgressProvider>
          <div className="app-shell">
            <aside className="course-sidebar">
              <CourseNavigation />
            </aside>
            <div className="workspace">
              <CourseHeader />
              <main id="main-content" className="main-content">
                {children}
              </main>
              <footer className="workspace-footer">
                <span>Learn it. Try it. Explain it.</span>
                <span>
                  Calendo Learn · Your progress stays on this browser.
                </span>
              </footer>
            </div>
          </div>
        </ProgressProvider>
      </body>
    </html>
  );
}
