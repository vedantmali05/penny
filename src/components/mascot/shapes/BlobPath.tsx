import React from 'react';

interface BlobPathProps {
  color?: string;
}

// Clean, perfect round pink circle body for Bob/Penny mascot (centered at 100,100, r=76 in 200x200 viewBox)
export const BlobPath: React.FC<BlobPathProps> = ({
  color = 'var(--mascot-primary, #FA7B85)',
}) => <circle cx={100} cy={100} r={76} fill={color} />;
