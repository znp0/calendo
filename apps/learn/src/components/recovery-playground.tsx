'use client';

import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { recoveryEstimate } from '@/lib/simulations';

export function RecoveryPlayground() {
  const [backupHours, setBackupHours] = useState(12);
  const [restoreMinutes, setRestoreMinutes] = useState(10);
  const [detectionMinutes, setDetectionMinutes] = useState(5);
  const estimate = recoveryEstimate(
    backupHours,
    restoreMinutes,
    detectionMinutes,
  );
  const controls = [
    {
      id: 'backup-hours',
      label: 'Time between successful backups',
      value: backupHours,
      unit: 'hours',
      max: 48,
      set: setBackupHours,
    },
    {
      id: 'restore-minutes',
      label: 'Restore and verify the service',
      value: restoreMinutes,
      unit: 'minutes',
      max: 60,
      set: setRestoreMinutes,
    },
    {
      id: 'detection-minutes',
      label: 'Detect the incident and begin recovery',
      value: detectionMinutes,
      unit: 'minutes',
      max: 60,
      set: setDetectionMinutes,
    },
  ];

  return (
    <section
      className="playground-section"
      aria-label="Recovery estimate simulation"
    >
      <Badge variant="outline">Simulation</Badge>
      <h2>A backup is a point in time.</h2>
      <p>
        Explore practice objectives of at most 24 hours of lost data and 30
        minutes to recover. Assume every scheduled backup is successful and
        usable.
      </p>
      {controls.map((control) => (
        <div className="slider-field" key={control.id}>
          <label htmlFor={control.id}>
            <span>{control.label}</span>
            <strong>
              {control.value} {control.unit}
            </strong>
          </label>
          <input
            id={control.id}
            type="range"
            min={1}
            max={control.max}
            value={control.value}
            onChange={(event) => control.set(Number(event.target.value))}
          />
        </div>
      ))}
      <div className="recovery-estimate" role="status">
        <div>
          <span>Possible lost writes</span>
          <strong>Up to {estimate.worstCaseLostHours} hours</strong>
          <p className={estimate.meetsRpo ? undefined : 'missed'}>
            {estimate.meetsRpo
              ? 'Within the 24-hour practice RPO'
              : 'Exceeds the 24-hour practice RPO'}
          </p>
        </div>
        <div>
          <span>Detection + recovery</span>
          <strong>{estimate.recoveryMinutes} minutes</strong>
          <p className={estimate.meetsRto ? undefined : 'missed'}>
            {estimate.meetsRto
              ? 'Within the 30-minute practice RTO'
              : 'Exceeds the 30-minute practice RTO'}
          </p>
        </div>
      </div>
      <p className="save-status">
        Illustrative estimate only. Host provisioning, missing backups, and
        unexpected failures can increase real data loss and downtime.
      </p>
    </section>
  );
}
