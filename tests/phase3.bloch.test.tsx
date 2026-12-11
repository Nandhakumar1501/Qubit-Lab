import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../src/App';
import { BlochSpherePanel } from '../src/components/BlochSpherePanel';
import { buildBlochTrajectoryArc, quantumToThree } from '../src/components/blochMapping';
import { PRESETS, stateToBloch } from '../src/quantum/engine';

describe('Phase 3 — Interactive Bloch Sphere & Axis Mapping', () => {
  it('maps all six cardinal Bloch states to right-handed Three.js coordinates with +z vertical', () => {
    const expectVecClose = (actual: [number, number, number], expected: [number, number, number]) => {
      expect(actual[0]).toBeCloseTo(expected[0], 10);
      expect(actual[1]).toBeCloseTo(expected[1], 10);
      expect(actual[2]).toBeCloseTo(expected[2], 10);
    };

    // +z |0⟩ maps to Three.js +Y (vertical north)
    expectVecClose(quantumToThree(stateToBloch(PRESETS['0'].state)), [0, 1, 0]);
    // -z |1⟩ maps to Three.js -Y (vertical south)
    expectVecClose(quantumToThree(stateToBloch(PRESETS['1'].state)), [0, -1, 0]);
    // +x |+⟩ maps to Three.js +Z (forward)
    expectVecClose(quantumToThree(stateToBloch(PRESETS['+'].state)), [0, 0, 1]);
    // -x |-⟩ maps to Three.js -Z
    expectVecClose(quantumToThree(stateToBloch(PRESETS['-'].state)), [0, 0, -1]);
    // +y |+i⟩ maps to Three.js +X (right)
    expectVecClose(quantumToThree(stateToBloch(PRESETS['+i'].state)), [1, 0, 0]);
    // -y |-i⟩ maps to Three.js -X
    expectVecClose(quantumToThree(stateToBloch(PRESETS['-i'].state)), [-1, 0, 0]);
  });

  it('builds surface rotational arcs on the unit sphere for Hadamard trajectory', () => {
    const arc = buildBlochTrajectoryArc(
      { x: 0, y: 0, z: 1 },
      [{ id: '1', name: 'H' }],
      1,
      20
    );
    expect(arc.length).toBe(21);
    for (const pt of arc) {
      const norm = Math.hypot(pt.x, pt.y, pt.z);
      expect(Math.abs(norm - 1)).toBeLessThan(1e-10);
    }
    const end = arc[arc.length - 1];
    expect(Math.abs(end.x - 1)).toBeLessThan(1e-10);
    expect(Math.abs(end.z)).toBeLessThan(1e-10);
  });

  it('falls back gracefully to 2D projections when WebGL is unavailable without losing state', () => {
    render(
      <BlochSpherePanel
        vector={{ x: 0, y: 1, z: 0 }}
        startBloch={{ x: 0, y: 0, z: 1 }}
        trail={[
          { x: 0, y: 0, z: 1 },
          { x: 0, y: 1, z: 0 },
        ]}
        gates={[
          { id: 'g1', name: 'H' },
          { id: 'g2', name: 'S' },
        ]}
        selectedStep={2}
        totalSteps={2}
        stateLabel="|+i⟩"
        transition={null}
        reducedMotion={false}
        resolvedTheme="light"
      />
    );

    expect(screen.getByText(/WebGL is unavailable/i)).toBeInTheDocument();
    expect(screen.getByText(/Step 2 of 2/i)).toBeInTheDocument();
    expect(screen.getByText(/y: \+1\.000/i)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Step 2 state \|\+i⟩ 2D projections/i })).toBeInTheDocument();
  });

  it('shows non-mutating gate rotation preview when hovering or focusing a gate', () => {
    window.localStorage.clear();
    render(<App />);
    const hBtn = screen.getByRole('button', { name: /Apply Hadamard gate/i });

    fireEvent.mouseEnter(hBtn);
    expect(screen.getByText('Preview: H')).toBeInTheDocument();
    // Authoritative state remains |0⟩ until clicked
    expect(screen.getByText(/z: \+1\.000/i)).toBeInTheDocument();

    fireEvent.mouseLeave(hBtn);
    expect(screen.queryByText('Preview: H')).not.toBeInTheDocument();
  });
});
