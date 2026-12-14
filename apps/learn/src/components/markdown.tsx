import type { ReactNode } from 'react';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { CodeBlock } from '@/components/code-block';
import { NetworkPlayground } from '@/components/network-playground';
import { documentHref, headingId } from '@/lib/curriculum';

function textContent(children: ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children.map(textContent).join('');
  }
  return '';
}

export function Markdown({ content }: { content: string }) {
  return (
    <div className="prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a({ href = '', children }) {
            const target = documentHref(href);
            return target.startsWith('http') ? (
              <a href={target} target="_blank" rel="noreferrer">
                {children}
              </a>
            ) : (
              <Link href={target}>{children}</Link>
            );
          },
          h2({ children }) {
            return <h2 id={headingId(textContent(children))}>{children}</h2>;
          },
          h3({ children }) {
            return <h3 id={headingId(textContent(children))}>{children}</h3>;
          },
          pre({ children }) {
            return <>{children}</>;
          },
          code({ className, children }) {
            const language = /language-(\w+)/.exec(className ?? '')?.[1];
            const code = String(children).replace(/\n$/, '');
            if (language === 'mermaid') {
              return code.includes('dependencies') ? (
                <div className="build-stages" aria-label="Docker build stages">
                  <strong>One build, three purposes</strong>
                  <p>base → dependencies → build</p>
                  <div>
                    <span>
                      migrate<small>Prisma tooling</small>
                    </span>
                    <span>
                      api<small>Compiled backend</small>
                    </span>
                    <span>
                      web<small>Next.js standalone</small>
                    </span>
                  </div>
                  <p>
                    The migration stage branches from dependencies. The API and
                    web stages copy the build output.
                  </p>
                </div>
              ) : (
                <NetworkPlayground compact />
              );
            }
            return language ? (
              <CodeBlock code={code} language={language} />
            ) : (
              <code>{children}</code>
            );
          },
          table({ children }) {
            return (
              <div
                className="table-scroll"
                tabIndex={0}
                role="region"
                aria-label="Scrollable learning table"
              >
                <table>{children}</table>
              </div>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
