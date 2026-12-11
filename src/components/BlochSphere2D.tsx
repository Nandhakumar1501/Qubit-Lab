import React, { useId } from 'react';

export interface BlochPoint3D {
  x: number;
  y: number;
  z: number;
}

export interface BlochSphere2DProps {
  vector: BlochPoint3D;
  trail?: BlochPoint3D[];
  previewArc?: BlochPoint3D[];
  previewTarget?: BlochPoint3D | null;
  compact?: boolean;
  accentColorVar?: string;
  labelPrefix?: string;
  onSelectCardinal?: (presetId: string) => void;
}

/**
 * Dual-plane (x–z and x–y) 2D SVG projection of the Bloch sphere.
 * Ensures states pointing along +y and -y are always visually distinguishable
 * and remains crisp, accessible, and fast with or without WebGL.
 */
export const BlochSphere2D: React.FC<BlochSphere2DProps> = ({
  vector,
  trail = [],
  previewArc = [],
  previewTarget = null,
  compact = false,
  accentColorVar = 'var(--bloch-vector)',
  labelPrefix = 'Bloch state',
}) => {
  const uid = useId().replace(/:/g, '');
  const arrowIdXz = `arrow-xz-${uid}`;
  const arrowIdXy = `arrow-xy-${uid}`;
  const titleId = `bloch2d-title-${uid}`;
  const descId = `bloch2d-desc-${uid}`;

  const size = compact ? 156 : 210;
  const cx = size / 2;
  const cy = size / 2;
  const r = compact ? 54 : 74;

  // x-z plane: horizontal = +x (right), vertical = +z (up, so SVG y = cy - z * r)
  const xzTipX = cx + vector.x * r;
  const xzTipY = cy - vector.z * r;

  // x-y plane: horizontal = +x (right), vertical = +y (up, so SVG y = cy - y * r)
  const xyTipX = cx + vector.x * r;
  const xyTipY = cy - vector.y * r;

  const xzTrailPoints =
    trail.length > 1
      ? trail.map((p) => `${(cx + p.x * r).toFixed(2)},${(cy - p.z * r).toFixed(2)}`).join(' ')
      : '';
  const xyTrailPoints =
    trail.length > 1
      ? trail.map((p) => `${(cx + p.x * r).toFixed(2)},${(cy - p.y * r).toFixed(2)}`).join(' ')
      : '';

  const xzPreviewPoints =
    previewArc.length > 1
      ? previewArc.map((p) => `${(cx + p.x * r).toFixed(2)},${(cy - p.z * r).toFixed(2)}`).join(' ')
      : '';
  const xyPreviewPoints =
    previewArc.length > 1
      ? previewArc.map((p) => `${(cx + p.x * r).toFixed(2)},${(cy - p.y * r).toFixed(2)}`).join(' ')
      : '';

  const fmt = (n: number) => (Math.abs(n) < 0.0005 ? '0.000' : n.toFixed(3));

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(148px, 1fr))',
        gap: '0.75rem',
        width: '100%',
        padding: compact ? '0.25rem' : '0.5rem',
        alignItems: 'center',
        justifyItems: 'center',
      }}
      role="img"
      aria-labelledby={titleId}
      aria-describedby={descId}
    >
      <span id={titleId} className="sr-only">
        {labelPrefix} 2D projections
      </span>
      <span id={descId} className="sr-only">
        {`${labelPrefix}: x equals ${fmt(vector.x)}, y equals ${fmt(vector.y)}, z equals ${fmt(
          vector.z
        )}.`}
      </span>

      {/* x–z Plane */}
      <figure style={{ margin: 0, textAlign: 'center' }}>
        <figcaption
          className="mono"
          style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}
        >
          x–z plane (polar)
        </figcaption>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          aria-hidden="true"
          style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
        >
          <defs>
            <marker
              id={arrowIdXz}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={accentColorVar} />
            </marker>
          </defs>

          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="var(--bloch-sphere-surface)"
            stroke="var(--bloch-sphere-stroke)"
            strokeWidth="1.5"
          />
          {/* Crosshair axes */}
          <line
            x1={cx - r}
            y1={cy}
            x2={cx + r}
            y2={cy}
            stroke="var(--bloch-axis-x)"
            strokeWidth="1"
            strokeDasharray="4 3"
          />
          <line
            x1={cx}
            y1={cy - r}
            x2={cx}
            y2={cy + r}
            stroke="var(--bloch-axis-z)"
            strokeWidth="1"
            strokeDasharray="4 3"
          />

          {/* Trail */}
          {xzTrailPoints && (
            <polyline
              points={xzTrailPoints}
              fill="none"
              stroke="var(--bloch-trail)"
              strokeWidth="2"
              strokeDasharray="3 3"
              opacity="0.85"
            />
          )}

          {/* Hover/focus gate preview arc */}
          {xzPreviewPoints && (
            <polyline
              points={xzPreviewPoints}
              fill="none"
              stroke="var(--accent-secondary)"
              strokeWidth="2.2"
              strokeDasharray="4 3"
              opacity="0.9"
            />
          )}
          {previewTarget && (
            <circle
              cx={cx + previewTarget.x * r}
              cy={cy - previewTarget.z * r}
              r="5.5"
              fill="none"
              stroke="var(--accent-secondary)"
              strokeWidth="2"
              strokeDasharray="2 2"
            />
          )}

          {/* Axis labels */}
          <text
            x={cx}
            y={cy - r - 8}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fontFamily="var(--font-mono)"
            fill="var(--text-primary)"
          >
            +z |0⟩
          </text>
          <text
            x={cx}
            y={cy + r + 15}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fontFamily="var(--font-mono)"
            fill="var(--text-primary)"
          >
            −z |1⟩
          </text>
          <text
            x={cx + r + 5}
            y={cy + 4}
            textAnchor="start"
            fontSize="11"
            fontWeight="700"
            fontFamily="var(--font-mono)"
            fill="var(--text-primary)"
          >
            |+⟩
          </text>
          <text
            x={cx - r - 5}
            y={cy + 4}
            textAnchor="end"
            fontSize="11"
            fontWeight="700"
            fontFamily="var(--font-mono)"
            fill="var(--text-primary)"
          >
            |−⟩
          </text>

          {/* State vector */}
          <line
            className="svg-smooth-line"
            x1={cx}
            y1={cy}
            x2={xzTipX}
            y2={xzTipY}
            stroke={accentColorVar}
            strokeWidth="3"
            strokeLinecap="round"
            markerEnd={
              Math.hypot(xzTipX - cx, xzTipY - cy) > 8 ? `url(#${arrowIdXz})` : undefined
            }
          />
          <circle
            className="svg-smooth-dot"
            cx={xzTipX}
            cy={xzTipY}
            r="4.5"
            fill={accentColorVar}
            stroke="var(--bg-panel)"
            strokeWidth="1.5"
          />
          <circle cx={cx} cy={cy} r="2.5" fill="var(--text-muted)" />
        </svg>
      </figure>

      {/* x–y Plane */}
      <figure style={{ margin: 0, textAlign: 'center' }}>
        <figcaption
          className="mono"
          style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}
        >
          x–y plane (equator)
        </figcaption>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          aria-hidden="true"
          style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
        >
          <defs>
            <marker
              id={arrowIdXy}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={accentColorVar} />
            </marker>
          </defs>

          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="var(--bloch-sphere-surface)"
            stroke="var(--bloch-sphere-stroke)"
            strokeWidth="1.5"
          />
          <line
            x1={cx - r}
            y1={cy}
            x2={cx + r}
            y2={cy}
            stroke="var(--bloch-axis-x)"
            strokeWidth="1"
            strokeDasharray="4 3"
          />
          <line
            x1={cx}
            y1={cy - r}
            x2={cx}
            y2={cy + r}
            stroke="var(--bloch-axis-y)"
            strokeWidth="1"
            strokeDasharray="4 3"
          />

          {xyTrailPoints && (
            <polyline
              points={xyTrailPoints}
              fill="none"
              stroke="var(--bloch-trail)"
              strokeWidth="2"
              strokeDasharray="3 3"
              opacity="0.85"
            />
          )}

          {xyPreviewPoints && (
            <polyline
              points={xyPreviewPoints}
              fill="none"
              stroke="var(--accent-secondary)"
              strokeWidth="2.2"
              strokeDasharray="4 3"
              opacity="0.9"
            />
          )}
          {previewTarget && (
            <circle
              cx={cx + previewTarget.x * r}
              cy={cy - previewTarget.y * r}
              r="5.5"
              fill="none"
              stroke="var(--accent-secondary)"
              strokeWidth="2"
              strokeDasharray="2 2"
            />
          )}

          <text
            x={cx}
            y={cy - r - 8}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fontFamily="var(--font-mono)"
            fill="var(--text-primary)"
          >
            +y |+i⟩
          </text>
          <text
            x={cx}
            y={cy + r + 15}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fontFamily="var(--font-mono)"
            fill="var(--text-primary)"
          >
            −y |−i⟩
          </text>
          <text
            x={cx + r + 5}
            y={cy + 4}
            textAnchor="start"
            fontSize="11"
            fontWeight="700"
            fontFamily="var(--font-mono)"
            fill="var(--text-primary)"
          >
            |+⟩
          </text>
          <text
            x={cx - r - 5}
            y={cy + 4}
            textAnchor="end"
            fontSize="11"
            fontWeight="700"
            fontFamily="var(--font-mono)"
            fill="var(--text-primary)"
          >
            |−⟩
          </text>

          <line
            className="svg-smooth-line"
            x1={cx}
            y1={cy}
            x2={xyTipX}
            y2={xyTipY}
            stroke={accentColorVar}
            strokeWidth="3"
            strokeLinecap="round"
            markerEnd={
              Math.hypot(xyTipX - cx, xyTipY - cy) > 8 ? `url(#${arrowIdXy})` : undefined
            }
          />
          <circle
            className="svg-smooth-dot"
            cx={xyTipX}
            cy={xyTipY}
            r="4.5"
            fill={accentColorVar}
            stroke="var(--bg-panel)"
            strokeWidth="1.5"
          />
          <circle cx={cx} cy={cy} r="2.5" fill="var(--text-muted)" />
        </svg>
      </figure>
    </div>
  );
};
