'use client';

import { Check, Copy, Terminal } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';

export function CodeBlock({
  code,
  language,
}: {
  code: string;
  language: string;
}) {
  const [message, setMessage] = useState('');

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setMessage('Copied to clipboard');
    } catch {
      setMessage('Clipboard unavailable. Select and copy the code below.');
    }
  }

  return (
    <div className="code-block">
      <div className="code-toolbar">
        <span>
          <Terminal aria-hidden="true" />
          {language === 'bash' ? 'Bash · run in your local terminal' : language}
        </span>
        <Button
          variant="terminal"
          size="sm"
          onClick={copy}
          aria-label="Copy code"
        >
          {message === 'Copied to clipboard' ? <Check /> : <Copy />}
          <span>Copy</span>
        </Button>
      </div>
      <pre tabIndex={0} aria-label={`${language} code`}>
        <code>{code}</code>
      </pre>
      <span className="code-copy-status" role="status">
        {message}
      </span>
    </div>
  );
}
