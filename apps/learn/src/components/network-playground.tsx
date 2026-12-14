'use client';

import {
  Database,
  Globe,
  Monitor,
  Server,
  RotateCcw,
  CheckCircle2,
  CircleAlert,
} from 'lucide-react';
import { useState } from 'react';
import { cn } from 'cn';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { requestOutcome } from '@/lib/simulations';
import type { Fault } from '@/lib/simulations';

const nodes = [
  {
    title: 'Your browser',
    detail: 'HTTPS · :443',
    icon: Monitor,
    description:
      'The browser resolves the hostname and opens a TLS connection to Caddy. It never connects to PostgreSQL directly.',
  },
  {
    title: 'Caddy',
    detail: 'Reverse proxy',
    icon: Globe,
    description:
      'Caddy terminates HTTPS. It routes /api/* to the API on port 3001 and other routes to the web application on port 3000.',
  },
  {
    title: 'NestJS API',
    detail: 'Private · :3001',
    icon: Server,
    description:
      'The API enforces permissions and booking rules. Its readiness check runs a database query on the private database network.',
  },
  {
    title: 'PostgreSQL',
    detail: 'Private · :5432',
    icon: Database,
    description:
      'The database persists records and enforces non-overlapping bookings. It has no published host port in production.',
  },
];

function isFault(value: string | undefined): value is Fault {
  return (
    value === 'none' ||
    value === 'dns' ||
    value === 'api' ||
    value === 'database'
  );
}

export function NetworkPlayground({ compact = false }: { compact?: boolean }) {
  const [fault, setFault] = useState<Fault>('none');
  const [selected, setSelected] = useState(1);
  const result = requestOutcome(fault);

  return (
    <section
      className={cn('network-lab', compact && 'compact-network')}
      aria-label="Interactive request journey"
    >
      <div className="network-lab-heading">
        <span>
          <span className="diagram-dot" />A request through Calendo
        </span>
        <Badge variant="outline">Simulation</Badge>
      </div>
      <div className="network-diagram">
        {nodes.map(({ title, detail, icon: Icon }, index) => (
          <div key={title} className="network-node-wrap">
            <button
              type="button"
              className={cn(
                'network-node',
                selected === index && 'selected',
                fault !== 'none' && index >= result.step && 'fault-node',
              )}
              onClick={() => setSelected(index)}
              aria-pressed={selected === index}
            >
              <span className="node-icon">
                <Icon aria-hidden="true" />
              </span>
              <strong>{title}</strong>
              <small>{detail}</small>
            </button>
            {index < nodes.length - 1 ? (
              <div
                className={cn(
                  'network-connector',
                  fault !== 'none' && index >= result.step - 1 && 'broken',
                )}
                aria-hidden="true"
              >
                <span />
              </div>
            ) : null}
          </div>
        ))}
      </div>
      <div className="node-inspector">
        <strong>{nodes[selected]!.title}</strong>
        <p>{nodes[selected]!.description}</p>
      </div>
      {compact ? (
        <p className="diagram-invitation">
          Select a service to see its part in the journey.
        </p>
      ) : (
        <div className="fault-controls">
          <h3>What happens if something breaks?</h3>
          <ToggleGroup
            value={[fault]}
            onValueChange={(values) => {
              if (isFault(values[0])) {
                setFault(values[0]);
              }
            }}
            aria-label="Inject a simulated fault"
            spacing={1}
          >
            <ToggleGroupItem value="none">Healthy</ToggleGroupItem>
            <ToggleGroupItem value="dns">DNS fails</ToggleGroupItem>
            <ToggleGroupItem value="api">API stops</ToggleGroupItem>
            <ToggleGroupItem value="database">Database stops</ToggleGroupItem>
          </ToggleGroup>
          <div
            className={cn('simulation-result', fault !== 'none' && 'failure')}
            role="status"
          >
            {fault === 'none' ? <CheckCircle2 /> : <CircleAlert />}
            <div>
              <strong>
                {result.code}: {result.status}
              </strong>
              <p>{result.explanation}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFault('none');
              setSelected(1);
            }}
          >
            <RotateCcw data-icon="inline-start" />
            Reset simulation
          </Button>
        </div>
      )}
    </section>
  );
}
