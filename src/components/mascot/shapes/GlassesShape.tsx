import React from 'react';

interface GlassesShapeProps {
  leftCx?: number;
  rightCx?: number;
  cy?: number;
  radius?: number;
  color?: string;
  strokeWidth?: number;
}

export const GlassesShape: React.FC<GlassesShapeProps> = ({
  leftCx = 72,
  rightCx = 128,
  cy = 68,
  radius = 28,
  color = 'var(--mascot-glasses, oklch(0.94 0.04 18))',
  strokeWidth = 4.5,
}) => {
  const bridgeStartX = leftCx + radius - 2;
  const bridgeEndX = rightCx - radius + 2;

  return (
    <g>
      {/* Left Compact Lens */}
      <circle
        cx={leftCx}
        cy={cy}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
      />
      {/* Right Compact Lens */}
      <circle
        cx={rightCx}
        cy={cy}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
      />
      {/* Bridge connecting the 2 circles */}
      <path
        d={`M ${bridgeStartX} ${cy} Q ${(leftCx + rightCx) / 2} ${cy - 4} ${bridgeEndX} ${cy}`}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
    </g>
  );
};
