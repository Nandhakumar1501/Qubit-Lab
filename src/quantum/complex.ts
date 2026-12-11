export interface Complex {
  readonly re: number;
  readonly im: number;
}

export const C_ZERO: Complex = { re: 0, im: 0 };
export const C_ONE: Complex = { re: 1, im: 0 };
export const C_I: Complex = { re: 0, im: 1 };
export const C_NEG_I: Complex = { re: 0, im: -1 };

export function complex(re: number, im = 0): Complex {
  return { re, im };
}

export function cAdd(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

export function cMul(a: Complex, b: Complex): Complex {
  return {
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  };
}

export function cConj(a: Complex): Complex {
  return { re: a.re, im: -a.im };
}

export function cAbsSq(a: Complex): number {
  return a.re * a.re + a.im * a.im;
}

export function cExpI(theta: number): Complex {
  return { re: Math.cos(theta), im: Math.sin(theta) };
}

export function cScale(a: Complex, scalar: number): Complex {
  return { re: a.re * scalar, im: a.im * scalar };
}

export function isFiniteComplex(a: Complex): boolean {
  return Number.isFinite(a.re) && Number.isFinite(a.im);
}

/**
 * Clean floating-point negative-zero artifacts (-0.000) for display only.
 */
export function cleanSignedZero(value: number, epsilon = 1e-12): number {
  return Math.abs(value) < epsilon ? 0 : value;
}

export function formatNumber(value: number, decimals = 3): string {
  const cleaned = cleanSignedZero(value, 0.5 * Math.pow(10, -decimals));
  const fixed = cleaned.toFixed(decimals);
  return fixed === `-0.${'0'.repeat(decimals)}` ? `0.${'0'.repeat(decimals)}` : fixed;
}

export function formatSignedNumber(value: number, decimals = 3): string {
  const cleaned = cleanSignedZero(value, 0.5 * Math.pow(10, -decimals));
  if (cleaned === 0) return `0.${'0'.repeat(decimals)}`;
  return (cleaned > 0 ? '+' : '') + cleaned.toFixed(decimals);
}

export function formatComplex(c: Complex, decimals = 3): string {
  const re = cleanSignedZero(c.re, 0.5 * Math.pow(10, -decimals));
  const im = cleanSignedZero(c.im, 0.5 * Math.pow(10, -decimals));
  if (im === 0) return formatNumber(re, decimals);
  if (re === 0) {
    if (Math.abs(im - 1) < 1e-3) return 'i';
    if (Math.abs(im + 1) < 1e-3) return '−i';
    return `${formatNumber(im, decimals)}i`;
  }
  const sign = im >= 0 ? '+' : '−';
  const absIm = Math.abs(im);
  return `${formatNumber(re, decimals)} ${sign} ${formatNumber(absIm, decimals)}i`;
}
