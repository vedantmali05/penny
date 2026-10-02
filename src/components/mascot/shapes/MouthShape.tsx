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
  const sw = 3; // stroke-width default

  const renderMouth = () => {
    switch (shape) {
      case 'neutral':
        return <line x1={-18} y1={0} x2={18} y2={0} stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'smile':
        return <path d="M -18 0 Q 0 15 18 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'big_smile':
        return (
          <g>
            <path d="M -20 0 Q 0 18 20 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <rect x={-13} y={2} width={26} height={10} rx={3} fill="white" />
          </g>
        );
      case 'grin':
        return <path d="M -24 0 Q 0 20 24 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'frown':
        return <path d="M -18 0 Q 0 -15 18 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'deep_frown':
        return <path d="M -20 0 Q 0 -20 20 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'pout':
        return <path d="M -8 0 Q 0 8 8 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'open_o':
        return <circle r={12} fill="white" stroke={color} strokeWidth={sw} />;
      case 'open_triangle':
        return <path d="M -13 8 L 0 -8 L 13 8 Z" fill="white" stroke={color} strokeWidth={sw} strokeLinejoin="round" />;
      case 'open_wide':
        return (
          <g>
            <rect x={-16} y={-10} width={32} height={20} rx={4} fill="white" stroke={color} strokeWidth={sw} />
            <line x1={-14} y1={-2} x2={14} y2={-2} stroke={color} strokeWidth={1.5} />
          </g>
        );
      case 'smirk':
        return <path d="M -16 2 Q 0 -4 16 -8" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'shy_smile':
        return <path d="M -10 2 Q 2 12 14 2" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'tongue_out':
        return (
          <g>
            <path d="M -18 0 Q 0 15 18 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <ellipse cx={0} cy={14} rx={7} ry={6} fill={color} />
          </g>
        );
      case 'zip':
        return (
          <g stroke={color} strokeWidth={sw} strokeLinecap="round">
            <line x1={-16} y1={0} x2={-8} y2={0} />
            <line x1={-4} y1={0} x2={4} y2={0} />
            <line x1={8} y1={0} x2={16} y2={0} />
          </g>
        );
      case 'wavy':
        return (
          <path
            d="M -18 0 C -12 -6 -6 6 0 0 C 6 -6 12 6 18 0"
            fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round"
          />
        );
      case 'cat':
        return (
          <path
            d="M -18 4 Q -9 -6 0 4 Q 9 -6 18 4"
            fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round"
          />
        );
      case 'tremble':
        return (
          <g>
            <path d="M -14 0 Q 0 -10 14 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <line x1={-5} y1={-12} x2={-4} y2={-18} stroke={color} strokeWidth={2} strokeLinecap="round" />
            <line x1={5} y1={-12} x2={4} y2={-18} stroke={color} strokeWidth={2} strokeLinecap="round" />
          </g>
        );
      default:
        return <path d="M -18 0 Q 0 15 18 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
    }
  };

  return <g transform={`translate(${cx}, ${cy})`}>{renderMouth()}</g>;
};
