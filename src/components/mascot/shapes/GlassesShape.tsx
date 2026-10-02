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
  leftCx = 77,
  rightCx = 123,
  cy = 62,
  radius = 24,
  color = 'var(--mascot-glasses, #FFE4E8)',
  strokeWidth = 4.5,
}) => {
  const bridgeStartX = leftCx + radius - 2;
  const bridgeEndX = rightCx - radius + 2;
  const bridgeMidX = (leftCx + rightCx) / 2;

  // Temple arms (side holders going toward ears / sides of head)
  const leftTempleStartX = leftCx - radius + 1;
  const leftTempleEndX = leftCx - radius - 16;
  const rightTempleStartX = rightCx + radius - 1;
  const rightTempleEndX = rightCx + radius + 16;

  return (
    <g>
      {/* Left Temple Arm / Holder */}
      <path
        d={`M ${leftTempleStartX} ${cy} Q ${leftTempleStartX - 8} ${cy - 2} ${leftTempleEndX} ${cy - 5}`}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      {/* Right Temple Arm / Holder */}
      <path
        d={`M ${rightTempleStartX} ${cy} Q ${rightTempleStartX + 8} ${cy - 2} ${rightTempleEndX} ${cy - 5}`}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      {/* Left Lens Circle */}
      <circle
        cx={leftCx}
        cy={cy}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
      />
      {/* Right Lens Circle */}
      <circle
        cx={rightCx}
        cy={cy}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
      />
      {/* Bridge / Spacer connecting the 2 circles */}
      <path
        d={`M ${bridgeStartX} ${cy - 1} Q ${bridgeMidX} ${cy - 4} ${bridgeEndX} ${cy - 1}`}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
    </g>
  );
};
