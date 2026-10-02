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
        return <line x1={-14} y1={0} x2={14} y2={0} stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'smile':
        return <path d="M -14 0 Q 0 14 14 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'big_smile':
        return <path d="M -16 -2 Q 0 18 16 -2 Z" fill={color} stroke={color} strokeWidth={sw} strokeLinejoin="round" />;
      case 'grin':
        return <path d="M -18 0 Q 0 16 18 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'frown':
        return <path d="M -14 6 Q 0 -6 14 6" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'deep_frown':
        return <path d="M -16 8 Q 0 -12 16 8" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'pout':
        return <path d="M -7 4 Q 0 10 7 4" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'open_o':
        return <circle r={9} fill={color} />;
      case 'open_triangle':
        return <path d="M -10 6 L 0 -6 L 10 6 Z" fill={color} />;
      case 'open_wide':
        return <rect x={-12} y={-6} width={24} height={14} rx={6} fill={color} />;
      case 'smirk':
        return <path d="M -12 2 Q 0 -3 14 -7" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'shy_smile':
        return <path d="M -8 1 Q 2 9 12 1" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'tongue_out':
        return (
          <g>
            <path d="M -14 0 Q 0 12 14 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <ellipse cx={0} cy={11} rx={5} ry={5} fill={color} />
          </g>
        );
      case 'zip':
        return (
          <g stroke={color} strokeWidth={sw} strokeLinecap="round">
            <line x1={-12} y1={0} x2={-6} y2={0} />
            <line x1={-3} y1={0} x2={3} y2={0} />
            <line x1={6} y1={0} x2={12} y2={0} />
          </g>
        );
      case 'wavy':
        return (
          <path
            d="M -14 0 C -9 -5 -4 5 0 0 C 4 -5 9 5 14 0"
            fill="none"
            stroke={color}
            strokeWidth={sw}
            strokeLinecap="round"
          />
        );
      case 'cat':
        return (
          <path
            d="M -14 3 Q -7 -5 0 3 Q 7 -5 14 3"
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
            <path d="M -12 0 Q 0 -8 12 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <line x1={-4} y1={-10} x2={-3} y2={-15} stroke={color} strokeWidth={2} strokeLinecap="round" />
            <line x1={4} y1={-10} x2={3} y2={-15} stroke={color} strokeWidth={2} strokeLinecap="round" />
          </g>
        );
      default:
        return <path d="M -14 0 Q 0 14 14 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
    }
  };

  return <g transform={`translate(${cx}, ${cy})`}>{renderMouth()}</g>;
};
