import Link from 'next/link';

import { DeliveryPlayground } from '@/components/delivery-playground';
import { NetworkPlayground } from '@/components/network-playground';
import { RecoveryPlayground } from '@/components/recovery-playground';

export const metadata = { title: 'Concept playground' };

export default function PlaygroundPage() {
  return (
    <div>
      <header className="page-heading">
        <h1>
          Change one thing.
          <br />
          Follow what happens.
        </h1>
        <p>
          Small interactive models for the ideas behind your terminal exercises.
          Explore here, then prove what you learned in your local lab.
        </p>
      </header>
      <div className="playground-stack">
        <NetworkPlayground />
        <Link href="/lessons/networking" className="text-link">
          Explore the networking module
        </Link>
        <DeliveryPlayground />
        <Link href="/lessons/delivery" className="text-link">
          Explore the delivery module
        </Link>
        <RecoveryPlayground />
        <Link href="/lessons/recovery" className="text-link">
          Explore the recovery module
        </Link>
      </div>
    </div>
  );
}
