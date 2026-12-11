import React, { Component, Suspense, lazy, useState } from 'react';
import { formatSignedNumber } from '../quantum/complex';
import { BlochCoords, GateOp } from '../quantum/engine';
import { ResolvedTheme } from '../types/appearance';
import { BlochSphere2D } from './BlochSphere2D';
import type { CameraPresetId, CameraRequest, GateTransition } from './BlochSphere3D';
import { isWebGLAvailable } from './blochMapping';

const LazyBlochSphere3D = lazy(() => import('./BlochSphere3D'));

interface WebGLErrorBoundaryProps {
  onFallback: (reason: string) => void;
  fallback: React.ReactNode;
  children: React.ReactNode;
}

class WebGLErrorBoundary extends Component<WebGLErrorBoundaryProps, { hasError: boolean }> {
  constructor(props: WebGLErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(): void {
    this.props.onFallback('3D view could not initialize. Showing accessible 2D projections.');
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export interface BlochSpherePanelProps {
  vector: BlochCoords;
  startBloch: BlochCoords;
  trail: BlochCoords[];
  gates: readonly GateOp[];
  selectedStep: number;
  totalSteps: number;
  stateLabel: string;
  transition: GateTransition | null;
  previewArc?: BlochCoords[];
  previewTarget?: BlochCoords | null;
  previewAxis?: BlochCoords | null;
  previewLabel?: string | null;
  reducedMotion: boolean;
  resolvedTheme: ResolvedTheme;
}

export const BlochSpherePanel: React.FC<BlochSpherePanelProps> = ({
  vector,
  startBloch,
  trail,
  gates,
  selectedStep,
  totalSteps,
  stateLabel,
  transition,
  previewArc = [],
  previewTarget = null,
  previewAxis = null,
  previewLabel = null,
  reducedMotion,
  resolvedTheme,
}) => {
  const [webglSupported] = useState<boolean>(() => isWebGLAvailable());
  const [viewMode, setViewMode] = useState<'2d' | '3d'>(() =>
    webglSupported ? '3d' : '2d'
  );
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(() =>
    webglSupported
      ? null
      : 'WebGL is unavailable in this browser; displaying fast 2D Bloch projections.'
  );
  const [cameraRequest, setCameraRequest] = useState<CameraRequest>({
    preset: 'iso',
    nonce: 0,
  });

  const handleWebGLFailure = (reason: string) => {
    setFallbackNotice(reason);
    setViewMode('2d');
  };

  const triggerCamera = (preset: CameraPresetId) => {
    setCameraRequest((prev) => ({ preset, nonce: prev.nonce + 1 }));
  };

  const render2D = (
    <BlochSphere2D
      vector={vector}
      trail={trail}
      previewArc={previewArc}
      previewTarget={previewTarget}
      labelPrefix={`Step ${selectedStep} state ${stateLabel}`}
    />
  );

  return (
    <section className="panel lab-left-col" aria-labelledby="bloch-heading">
      <div className="panel-header">
        <h1 id="bloch-heading" className="panel-title">
          Bloch sphere
        </h1>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }}>
          <div className="segmented" role="group" aria-label="Bloch sphere view mode">
            <button
              type="button"
              aria-pressed={viewMode === '2d'}
              onClick={() => setViewMode('2d')}
            >
              2D
            </button>
            <button
              type="button"
              aria-pressed={viewMode === '3d'}
              disabled={!webglSupported}
              onClick={() => {
                if (webglSupported) {
                  setFallbackNotice(null);
                  setViewMode('3d');
                }
              }}
            >
              3D
            </button>
          </div>

          {viewMode === '3d' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }} role="group" aria-label="3D camera angles">
              <button
                type="button"
                className="btn btn-compact mono"
                onClick={() => triggerCamera('top')}
                aria-label="Top view looking down z-axis"
              >
                Top
              </button>
              <button
                type="button"
                className="btn btn-compact mono"
                onClick={() => triggerCamera('front-x')}
                aria-label="Front view along x-axis"
              >
                Front
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => triggerCamera('iso')}
              >
                Reset Camera
              </button>
            </div>
          )}
        </div>
      </div>

      {fallbackNotice && (
        <div className="alert alert-info" role="status" style={{ marginBottom: '0.75rem' }}>
          {fallbackNotice}
        </div>
      )}

      <div className="sphere-stage">
        {viewMode === '3d' ? (
          <WebGLErrorBoundary onFallback={handleWebGLFailure} fallback={render2D}>
            <Suspense fallback={render2D}>
              <LazyBlochSphere3D
                vector={vector}
                startBloch={startBloch}
                gates={gates}
                selectedStep={selectedStep}
                transition={transition}
                previewArc={previewArc}
                previewTarget={previewTarget}
                previewAxis={previewAxis}
                reducedMotion={reducedMotion}
                resolvedTheme={resolvedTheme}
                cameraRequest={cameraRequest}
                onWebGLUnavailable={handleWebGLFailure}
              />
            </Suspense>
          </WebGLErrorBoundary>
        ) : (
          render2D
        )}

        {previewLabel && (
          <div
            className="mono"
            style={{
              position: 'absolute',
              bottom: 10,
              left: 10,
              padding: '0.25rem 0.6rem',
              borderRadius: 'var(--radius-pill)',
              background: 'var(--bg-panel)',
              border: 'var(--border-width) solid var(--accent-secondary)',
              fontSize: '0.78rem',
              fontWeight: 700,
              pointerEvents: 'none',
            }}
          >
            Preview: {previewLabel}
          </div>
        )}
      </div>

      <div className="sphere-readout-bar" role="region" aria-label="Bloch vector text readout">
        <span className="mono">
          Step {selectedStep} of {totalSteps} &bull; <strong>{stateLabel}</strong>
        </span>
        <span className="mono tabular">
          x: {formatSignedNumber(vector.x)} &nbsp;y: {formatSignedNumber(vector.y)} &nbsp;z:{' '}
          {formatSignedNumber(vector.z)}
        </span>
      </div>
    </section>
  );
};
