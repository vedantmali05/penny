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
  const sw = 4.5; // thicker stroke for bigger non-solid outline mouth

  const renderMouth = () => {
    switch (shape) {
      case 'neutral':
        return <line x1={-18} y1={0} x2={18} y2={0} stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'smile':
        return <path d="M -20 0 Q 0 20 20 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'big_smile':
        return <path d="M -24 0 Q 0 24 24 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'grin':
        return <path d="M -26 0 Q 0 26 26 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'frown':
        return <path d="M -20 10 Q 0 -12 20 10" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'deep_frown':
        return <path d="M -22 14 Q 0 -16 22 14" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'pout':
        return <path d="M -10 6 Q 0 14 10 6" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'open_o':
        return <circle r={12} fill="none" stroke={color} strokeWidth={sw} />;
      case 'open_triangle':
        return <path d="M -14 8 L 0 -10 L 14 8 Z" fill="none" stroke={color} strokeWidth={sw} strokeLinejoin="round" />;
      case 'open_wide':
        return <rect x={-16} y={-8} width={32} height={18} rx={7} fill="none" stroke={color} strokeWidth={sw} />;
      case 'smirk':
        return <path d="M -18 3 Q 0 -4 18 -9" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'shy_smile':
        return <path d="M -12 2 Q 3 13 18 2" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'tongue_out':
        return (
          <g>
            <path d="M -20 0 Q 0 18 20 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <ellipse cx={0} cy={14} rx={7} ry={7} fill={color} />
          </g>
        );
      case 'zip':
        return (
          <g stroke={color} strokeWidth={sw} strokeLinecap="round">
            <line x1={-18} y1={0} x2={-8} y2={0} />
            <line x1={-4} y1={0} x2={4} y2={0} />
            <line x1={8} y1={0} x2={18} y2={0} />
          </g>
        );
      case 'wavy':
        return (
          <path
            d="M -20 0 C -13 -7 -6 7 0 0 C 6 -7 13 7 20 0"
            fill="none"
            stroke={color}
            strokeWidth={sw}
            strokeLinecap="round"
          />
        );
      case 'cat':
        return (
          <path
            d="M -20 4 Q -10 -7 0 4 Q 10 -7 20 4"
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
            <path d="M -18 0 Q 0 -12 18 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <line x1={-6} y1={-14} x2={-5} y2={-20} stroke={color} strokeWidth={2.5} strokeLinecap="round" />
            <line x1={6} y1={-14} x2={5} y2={-20} stroke={color} strokeWidth={2.5} strokeLinecap="round" />
          </g>
        );
      default:
        return <path d="M -20 0 Q 0 20 20 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
    }
  };

  return <g transform={`translate(${cx}, ${cy})`}>{renderMouth()}</g>;
};
