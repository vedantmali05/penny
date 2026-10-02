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
  leftCx = 58,
  rightCx = 142,
  cy = 92,
  radius = 38,
  color = 'var(--mascot-glasses, oklch(0.94 0.04 18))',
  strokeWidth = 5.5,
}) => {
  const bridgeStartX = leftCx + radius - 4;
  const bridgeEndX = rightCx - radius + 4;

  return (
    <g>
      {/* Left Oversized Lens */}
      <circle
        cx={leftCx}
        cy={cy}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
      />
      {/* Right Oversized Lens */}
      <circle
        cx={rightCx}
        cy={cy}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
      />
      {/* Center Bridge */}
      <path
        d={`M ${bridgeStartX} ${cy} Q ${(leftCx + rightCx) / 2} ${cy - 5} ${bridgeEndX} ${cy}`}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
    </g>
  );
};
