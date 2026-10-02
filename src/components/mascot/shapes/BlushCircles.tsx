import React from 'react';

interface BlushCirclesProps { cheekColor: string; }

export const BlushCircles: React.FC<BlushCirclesProps> = ({ cheekColor }) => (
  <g opacity={0.55}>
    <ellipse cx={58} cy={112} rx={16} ry={9} fill={cheekColor} />
    <ellipse cx={142} cy={112} rx={16} ry={9} fill={cheekColor} />
  </g>
);
