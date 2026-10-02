import React from 'react';

interface BlobPathProps {
  color: string;
}

export const BlobPath: React.FC<BlobPathProps> = ({ color }) => (
  /* Huge body circle filling almost the entire canvas */
  <circle cx={100} cy={100} r={96} fill={color} />
);
