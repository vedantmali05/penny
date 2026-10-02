import React from 'react';

interface BlobPathProps {
  color: string;
}

export const BlobPath: React.FC<BlobPathProps> = ({ color }) => (
  /* Very large body circle centered lower down so it peeks out in the viewport */
  <circle cx={100} cy={140} r={125} fill={color} />
);
