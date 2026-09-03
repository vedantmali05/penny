import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { detectPerformance, initPerformanceMode } from '../performance';

describe('detectPerformance & initPerformanceMode', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('low-end', 'no-gpu');
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('low-end', 'no-gpu');
  });

  it('detects low-end mode when forced in localStorage', () => {
    localStorage.setItem('penny_force_low_end', 'true');
    const result = detectPerformance();
    expect(result.isLowEnd).toBe(true);
    expect(result.hasGpuAcceleration).toBe(false);
    expect(result.reasons).toContain('Forced low-end mode via localStorage');
  });

  it('adds low-end and no-gpu classes to documentElement when initialized in low-end mode', () => {
    localStorage.setItem('penny_force_low_end', 'true');
    initPerformanceMode();
    expect(document.documentElement.classList.contains('low-end')).toBe(true);
    expect(document.documentElement.classList.contains('no-gpu')).toBe(true);
  });
});
