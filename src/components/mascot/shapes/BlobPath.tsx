import React from 'react';

interface BlobPathProps { color: string; }

export const BlobPath: React.FC<BlobPathProps> = ({ color }) => (
  /* Near-circle, patted flat at bottom — y=190–200 makes it "sit" on the baseline */
  <path
    d="M 100,12 C 158,2 196,36 196,82 C 200,132 176,184 100,192 C 24,200 0,130 4,82 C 4,36 42,2 100,12 Z"
    fill={color}
  />
);
