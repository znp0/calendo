'use client';

import { CheckCheck, Package, Rocket, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { cn } from 'cn';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { releaseMessage } from '@/lib/simulations';
import type { ReleaseStep } from '@/lib/simulations';

export function DeliveryPlayground() {
  const [step, setStep] = useState<ReleaseStep>('tested');

  return (
    <section className="playground-section" aria-label="Release simulation">
      <Badge variant="outline">Simulation</Badge>
      <h2>Ship the artifact you tested.</h2>
      <p>
        A release starts with passing checks. Follow it through a registry and
        into a deployment, then try a compatible rollback.
      </p>
      <div className="release-track">
        <div className={cn('release-stage', step === 'tested' && 'current')}>
          <CheckCheck />
          Tested v2
        </div>
        <div className={cn('release-stage', step === 'published' && 'current')}>
          <Package />
          Published v2
        </div>
        <div
          className={cn(
            'release-stage',
            (step === 'deployed' || step === 'rolled-back') && 'current',
          )}
        >
          <Rocket />
          Serving {step === 'deployed' ? 'v2' : 'v1'}
        </div>
      </div>
      <div className="simulation-result" role="status">
        <Package />
        <div>
          <strong>
            {step === 'rolled-back'
              ? 'Previous release restored'
              : 'A deliberate promotion'}
          </strong>
          <p>{releaseMessage(step)}</p>
        </div>
      </div>
      <div className="release-actions">
        <Button
          variant="outline"
          disabled={step !== 'tested'}
          onClick={() => setStep('published')}
        >
          Publish v2
        </Button>
        <Button
          disabled={step !== 'published'}
          onClick={() => setStep('deployed')}
        >
          Deploy v2
        </Button>
        <Button
          variant="outline"
          disabled={step !== 'deployed'}
          onClick={() => setStep('rolled-back')}
        >
          Roll back to v1
        </Button>
        <Button variant="ghost" onClick={() => setStep('tested')}>
          <RotateCcw data-icon="inline-start" />
          Start over
        </Button>
      </div>
      <p className="save-status">
        This model assumes compatible database changes. It does not run
        migrations or deploy anything.
      </p>
    </section>
  );
}
