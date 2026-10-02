import React from 'react';

interface BlobPathProps {
  color: string;
}

export const BlobPath: React.FC<BlobPathProps> = ({ color }) => (
  <circle cx={100} cy={105} r={82} fill={color} />
);
