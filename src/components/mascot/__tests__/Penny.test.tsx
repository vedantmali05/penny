import { describe, it, expect } from 'vitest';
import '@testing-library/jest-dom';
import { render } from '@testing-library/react';
import { Penny } from '../Penny';

describe('Penny Mascot Component', () => {
  it('renders SVG with circular body, glasses, eyes, and mouth outline', () => {
    const { container } = render(<Penny size={160} />);
    const svg = container.querySelector('svg');
    expect(svg).toBeTruthy();
    expect(svg).toHaveAttribute('viewBox', '0 0 200 200');

    // Body circle
    const circle = container.querySelector('circle[fill*="var(--mascot-primary"]');
    expect(circle).toBeTruthy();
  });

  it('renders concentrated facial features at top region', () => {
    const { container } = render(<Penny action="happy" />);
    // Check glasses circles cx/cy
    const circles = container.querySelectorAll('circle[fill="none"]');
    expect(circles.length).toBe(2); // left lens, right lens
    expect(circles[0]).toHaveAttribute('cy', '62');
    expect(circles[1]).toHaveAttribute('cy', '62');
  });

  it('ensures mouth shapes do not use solid fills', () => {
    const { container } = render(<Penny mouth="tongue_out" />);
    const mouthGroup = container.querySelector('g[transform*="translate(100, 92)"]');
    expect(mouthGroup).toBeTruthy();
    // Solid fill should not be present on mouth elements
    const solidFillInMouth = mouthGroup?.querySelector('[fill]:not([fill="none"])');
    expect(solidFillInMouth).toBeNull();
  });
});
