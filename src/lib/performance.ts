/**
 * Utility to detect low-end devices, disabled GPU acceleration, or reduced motion preferences.
 */

export interface PerformanceInfo {
  isLowEnd: boolean;
  hasGpuAcceleration: boolean;
  hardwareConcurrency: number;
  deviceMemory?: number;
  prefersReducedMotion: boolean;
  reasons: string[];
}

export function detectPerformance(): PerformanceInfo {
  const reasons: string[] = [];
  let isLowEnd = false;
  let hasGpuAcceleration = true;

  if (typeof window === 'undefined') {
    return {
      isLowEnd: false,
      hasGpuAcceleration: true,
      hardwareConcurrency: 8,
      prefersReducedMotion: false,
      reasons: [],
    };
  }

  // Check manual override in localStorage
  try {
    const forceSetting = localStorage.getItem('penny_force_low_end');
    if (forceSetting === 'true') {
      return {
        isLowEnd: true,
        hasGpuAcceleration: false,
        hardwareConcurrency: navigator.hardwareConcurrency || 4,
        prefersReducedMotion: false,
        reasons: ['Forced low-end mode via localStorage'],
      };
    }
  } catch {
    // Ignore localStorage errors
  }

  // 1. Check prefers-reduced-motion
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = reducedMotionQuery.matches;
  if (prefersReducedMotion) {
    isLowEnd = true;
    reasons.push('prefers-reduced-motion setting enabled');
  }

  // 2. Check CPU Cores
  const hardwareConcurrency = navigator.hardwareConcurrency || 4;
  if (hardwareConcurrency <= 4) {
    isLowEnd = true;
    reasons.push(`Low CPU logical cores (${hardwareConcurrency})`);
  }

  // 3. Check Device RAM (Chromium API)
  const deviceMemory = (navigator as unknown as { deviceMemory?: number }).deviceMemory;
  if (typeof deviceMemory === 'number' && deviceMemory <= 4) {
    isLowEnd = true;
    reasons.push(`Low device RAM (${deviceMemory}GB)`);
  }

  // 4. Check WebGL & GPU Acceleration
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl') ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);

    if (!gl) {
      hasGpuAcceleration = false;
      isLowEnd = true;
      reasons.push('WebGL context unavailable (GPU acceleration disabled)');
    } else {
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        const renderer = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
        const vendor = String(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || '');
        const rendererStr = (renderer + ' ' + vendor).toLowerCase();

        const softwareRenderers = [
          'swiftshader',
          'llvmpipe',
          'software',
          'basic render',
          'mesa',
          'angle (software',
          'microsoft basic render',
        ];

        if (softwareRenderers.some((sr) => rendererStr.includes(sr))) {
          hasGpuAcceleration = false;
          isLowEnd = true;
          reasons.push(`Software GPU renderer detected (${renderer})`);
        }
      }
    }
  } catch {
    hasGpuAcceleration = false;
    isLowEnd = true;
    reasons.push('Failed to initialize WebGL context');
  }

  return {
    isLowEnd,
    hasGpuAcceleration,
    hardwareConcurrency,
    deviceMemory,
    prefersReducedMotion,
    reasons,
  };
}

export function initPerformanceMode(): PerformanceInfo {
  const info = detectPerformance();
  if (typeof document !== 'undefined') {
    if (info.isLowEnd || !info.hasGpuAcceleration) {
      document.documentElement.classList.add('low-end');
      document.documentElement.classList.add('no-gpu');
    } else {
      document.documentElement.classList.remove('low-end');
      document.documentElement.classList.remove('no-gpu');
    }
  }
  return info;
}
