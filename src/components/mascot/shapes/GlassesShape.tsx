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
  leftCx = 48,
  rightCx = 152,
  cy = 65,
  radius = 48,
  color = 'var(--mascot-glasses, oklch(0.94 0.04 18))',
  strokeWidth = 6,
}) => {
  const bridgeStartX = leftCx + radius;
  const bridgeEndX = rightCx - radius;

  return (
    <g>
      {/* Left Giant Lens */}
      <circle
        cx={leftCx}
        cy={cy}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
      />
      {/* Right Giant Lens */}
      <circle
        cx={rightCx}
        cy={cy}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
      />
      {/* Bridge with gap connecting the 2 circles */}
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
