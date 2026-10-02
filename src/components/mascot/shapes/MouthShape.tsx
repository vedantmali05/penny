import React from 'react';
import type { MouthShape as MouthShapeType } from '../types';

interface MouthShapeProps {
  shape: MouthShapeType;
  cx: number;
  cy: number;
  eyeColor: string;
}

export const MouthShape: React.FC<MouthShapeProps> = ({ shape, cx, cy, eyeColor }) => {
  const color = eyeColor;
  const sw = 3.5;

  const renderMouth = () => {
    switch (shape) {
      case 'neutral':
        return <line x1={-10} y1={0} x2={10} y2={0} stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'smile':
        return <path d="M -12 0 Q 0 12 12 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'big_smile':
        return <path d="M -14 -2 Q 0 14 14 -2 Z" fill="none" stroke={color} strokeWidth={sw} strokeLinejoin="round" />;
      case 'grin':
        return <path d="M -14 0 Q 0 12 14 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'frown':
        return <path d="M -12 6 Q 0 -6 12 6" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'deep_frown':
        return <path d="M -14 8 Q 0 -10 14 8" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'pout':
        return <path d="M -6 3 Q 0 8 6 3" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'open_o':
        return <circle r={7} fill="none" stroke={color} strokeWidth={sw} />;
      case 'open_triangle':
        return <path d="M -8 5 L 0 -6 L 8 5 Z" fill="none" stroke={color} strokeWidth={sw} strokeLinejoin="round" />;
      case 'open_wide':
        return <rect x={-10} y={-5} width={20} height={11} rx={4} fill="none" stroke={color} strokeWidth={sw} />;
      case 'smirk':
        return <path d="M -10 2 Q 0 -3 10 -6" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'shy_smile':
        return <path d="M -7 1 Q 2 7 10 1" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'tongue_out':
        return (
          <g>
            <path d="M -12 0 Q 0 10 12 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <path d="M -4 4 Q 0 10 4 4" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
          </g>
        );
      case 'zip':
        return (
          <g stroke={color} strokeWidth={sw} strokeLinecap="round">
            <line x1={-10} y1={0} x2={-5} y2={0} />
            <line x1={-2} y1={0} x2={2} y2={0} />
            <line x1={5} y1={0} x2={10} y2={0} />
          </g>
        );
      case 'wavy':
        return (
          <path
            d="M -12 0 C -8 -4 -4 4 0 0 C 4 -4 8 4 12 0"
            fill="none"
            stroke={color}
            strokeWidth={sw}
            strokeLinecap="round"
          />
        );
      case 'cat':
        return (
          <path
            d="M -12 2 Q -6 -4 0 2 Q 6 -4 12 2"
            fill="none"
            stroke={color}
            strokeWidth={sw}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      case 'tremble':
        return (
          <g>
            <path d="M -10 0 Q 0 -6 10 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <line x1={-4} y1={-8} x2={-3} y2={-12} stroke={color} strokeWidth={2} strokeLinecap="round" />
            <line x1={4} y1={-8} x2={3} y2={-12} stroke={color} strokeWidth={2} strokeLinecap="round" />
          </g>
        );
      default:
        return <path d="M -12 0 Q 0 12 12 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
    }
  };

  return <g transform={`translate(${cx}, ${cy})`}>{renderMouth()}</g>;
};
