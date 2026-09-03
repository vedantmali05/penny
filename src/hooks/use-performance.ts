import { useEffect, useState } from 'react';
import { detectPerformance, initPerformanceMode, type PerformanceInfo } from '@/lib/performance';

export function usePerformance(): PerformanceInfo & {
  toggleForceLowEnd: (enable?: boolean) => void;
} {
  const [perfInfo, setPerfInfo] = useState<PerformanceInfo>(() => detectPerformance());

  useEffect(() => {
    const info = initPerformanceMode();
    setPerfInfo(info);

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => {
      const updated = initPerformanceMode();
      setPerfInfo(updated);
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const toggleForceLowEnd = (enable?: boolean) => {
    const currentForce = localStorage.getItem('penny_force_low_end') === 'true';
    const nextVal = enable !== undefined ? enable : !currentForce;
    localStorage.setItem('penny_force_low_end', String(nextVal));
    const updated = initPerformanceMode();
    setPerfInfo(updated);
  };

  return {
    ...perfInfo,
    toggleForceLowEnd,
  };
}
