import React from 'react';

interface GlassesShapeProps {
  leftCx?: number;
  rightCx?: number;
  cy?: number;
  radius?: number;
  color?: string;
}

export const GlassesShape: React.FC<GlassesShapeProps> = ({
  leftCx = 68,
  rightCx = 132,
  cy = 92,
  radius = 28,
  color = 'var(--mascot-glasses, oklch(0.94 0.04 18))',
}) => {
  const bridgeStartX = leftCx + radius - 2;
  const bridgeEndX = rightCx - radius + 2;

  return (
    <g>
      {/* Left Lens */}
      <circle
        cx={leftCx}
        cy={cy}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={4.5}
      />
      {/* Right Lens */}
      <circle
        cx={rightCx}
        cy={cy}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={4.5}
      />
      {/* Bridge connecting lenses */}
      <path
        d={`M ${bridgeStartX} ${cy} Q ${(leftCx + rightCx) / 2} ${cy - 4} ${bridgeEndX} ${cy}`}
        fill="none"
        stroke={color}
        strokeWidth={4.5}
        strokeLinecap="round"
      />
    </g>
  );
};
