import React from 'react';
import { formatNumber } from '../quantum/complex';

export interface ProbabilityBarsProps {
  prob0: number;
  prob1: number;
  compact?: boolean;
  labelPrefix?: string;
}

export const ProbabilityBars: React.FC<ProbabilityBarsProps> = ({
  prob0,
  prob1,
  compact = false,
  labelPrefix = 'Z-Basis Measurement Probabilities',
}) => {
  const pct0 = prob0 * 100;
  const pct1 = prob1 * 100;

  return (
    <div>
      {!compact && <p className="section-label">{labelPrefix}</p>}
      <div className="prob-list" role="group" aria-label={labelPrefix}>
        <div className="prob-row">
          <span className="mono" style={{ fontWeight: 700 }}>
            0 <span className="sr-only">outcome</span>
          </span>
          <div className="prob-track" aria-hidden="true">
            <div className="prob-fill prob-fill-0" style={{ width: `${pct0.toFixed(2)}%` }} />
          </div>
          <span className="mono tabular" style={{ textAlign: 'right', fontWeight: 700 }}>
            {formatNumber(pct0, 1)}%
          </span>
        </div>

        <div className="prob-row">
          <span className="mono" style={{ fontWeight: 700 }}>
            1 <span className="sr-only">outcome</span>
          </span>
          <div className="prob-track" aria-hidden="true">
            <div className="prob-fill prob-fill-1" style={{ width: `${pct1.toFixed(2)}%` }} />
          </div>
          <span className="mono tabular" style={{ textAlign: 'right', fontWeight: 700 }}>
            {formatNumber(pct1, 1)}%
          </span>
        </div>
      </div>
    </div>
  );
};
