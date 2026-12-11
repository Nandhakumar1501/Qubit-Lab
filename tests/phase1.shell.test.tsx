import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../src/App';

describe('Phase 1 — Foundation and accessible shell', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('renders Qubit Lab initialized to |0⟩ with 100% / 0% probabilities and empty timeline cue', () => {
    render(<App />);
    expect(screen.getByText('Qubit Lab')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Bloch sphere/i })).toBeInTheDocument();
    expect(screen.getByText(/^100\.0%$/)).toBeInTheDocument();
    expect(screen.getByText(/^0\.0%$/)).toBeInTheDocument();
    expect(screen.getByText(/Apply a gate to add the first step\./i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Skip to workspace/i })).toBeInTheDocument();
  });

  it('opens Appearance dialog, switches to Inverted Colors, persists preference, and closes with Escape', () => {
    render(<App />);
    const appearanceBtn = screen.getByRole('button', { name: /Appearance and help settings/i });
    fireEvent.click(appearanceBtn);

    const dialog = screen.getByRole('dialog', { name: /Appearance & Quick Help/i });
    expect(dialog).toBeInTheDocument();

    const invertedRadio = screen.getByRole('radio', { name: /Inverted Colors/i });
    fireEvent.click(invertedRadio);

    expect(document.documentElement.getAttribute('data-theme')).toBe('inverted');
    const stored = JSON.parse(window.localStorage.getItem('qubit-lab:prefs:v1') || '{}');
    expect(stored.theme).toBe('inverted');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
