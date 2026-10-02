import React from 'react';

interface BlobPathProps {
  color: string;
}

export const BlobPath: React.FC<BlobPathProps> = ({ color }) => (
  /* Huge body circle filling the canvas while keeping full circular curvature visible */
  <circle cx={140} cy={140} r={192} fill={color} />
);
