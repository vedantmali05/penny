import React from 'react';

interface BlobPathProps {
  color: string;
}

export const BlobPath: React.FC<BlobPathProps> = ({ color }) => (
  <g>
    {/* Top-right antenna with circular pin tip */}
    <path
      d="M 154 36 L 164 18"
      stroke="var(--mascot-eye)"
      strokeWidth={3}
      strokeLinecap="round"
      fill="none"
    />
    <circle
      cx={168}
      cy={13}
      r={4.5}
      fill="none"
      stroke="var(--mascot-eye)"
      strokeWidth={3}
    />
    {/* Perfectly round body circle with flat fill — no gradient */}
    <circle cx={100} cy={105} r={82} fill={color} />
  </g>
);
