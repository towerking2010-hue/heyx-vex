import React, { useEffect, useState } from 'react';
import type { OverlayAnnotation } from '../src/types/annotations';
import './Overlay.css';

const colors: Record<string, string> = {
  purple: '#c69aff', blue: '#78b8ff', green: '#7de0b1',
  amber: '#ffd17a', red: '#ff858d', white: '#ffffff'
};

export default function Overlay() {
  const [annotations, setAnnotations] = useState<OverlayAnnotation[]>([]);
  useEffect(() => window.heyvex.onAnnotations(setAnnotations), []);

  return (
    <div className="vex-annotation-overlay" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          {Object.entries(colors).map(([name, color]) => (
            <marker id={`vex-arrow-${name}`} key={name} markerWidth="2.4" markerHeight="2.4" refX="2" refY="1.2" orient="auto" markerUnits="userSpaceOnUse">
              <path d="M0,0 L0,2.4 L2.4,1.2 z" fill={color} />
            </marker>
          ))}
        </defs>
        {annotations.map((annotation, index) => {
          const color = colors[annotation.color || 'purple'] || colors.purple;
          const x = annotation.x;
          const y = annotation.y;
          if (annotation.kind === 'circle') return <circle key={index} cx={x} cy={y} r={annotation.radius || 3.5} fill="none" stroke={color} strokeWidth="0.45" strokeDasharray="1.6 0.9" />;
          if (annotation.kind === 'rect') return <rect key={index} x={x} y={y} width={annotation.width || 12} height={annotation.height || 7} rx="1" fill="none" stroke={color} strokeWidth="0.45" strokeDasharray="1.6 0.9" />;
          if (annotation.kind === 'arrow') return <line key={index} x1={x} y1={y} x2={x + (annotation.width || 12)} y2={y + (annotation.height || 6)} stroke={color} strokeWidth="0.55" strokeLinecap="round" markerEnd={`url(#vex-arrow-${annotation.color || 'purple'})`} />;
          const label = annotation.label || 'Look here';
          return <g key={index}><rect x={x - 1} y={y - 4.2} width={Math.max(14, label.length * 1.4 + 2)} height="5.5" rx="0.8" fill="rgba(17,13,28,.92)" stroke={color} strokeWidth="0.25" /><text x={x + 0.7} y={y - 0.5} fill="#fff" fontSize="2.2" fontWeight="600">{label}</text></g>;
        })}
      </svg>
    </div>
  );
}
