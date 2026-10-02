import React from 'react';

interface BlobPathProps {
  color: string;
}

export const BlobPath: React.FC<BlobPathProps> = ({ color }) => (
  /* Visible round body circle that fits comfortably within the 200x200 canvas */
  <circle cx={100} cy={100} r={72} fill={color} />
);
