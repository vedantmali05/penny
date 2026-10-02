import React from 'react';

interface BlushCirclesProps {
  cheekColor: string;
  leftCx?: number;
  rightCx?: number;
  cy?: number;
}

export const BlushCircles: React.FC<BlushCirclesProps> = ({
  cheekColor,
  leftCx = 63,
  rightCx = 137,
  cy = 76,
}) => (
  <g opacity={0.45}>
    <ellipse cx={leftCx} cy={cy} rx={11} ry={6.5} fill={cheekColor} />
    <ellipse cx={rightCx} cy={cy} rx={11} ry={6.5} fill={cheekColor} />
  </g>
);
