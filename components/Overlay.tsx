import React, { useEffect, useState } from 'react';
import type { OverlayPayload } from '../src/types/annotations';
import './Overlay.css';

const colors: Record<string, string> = { purple: '#c69aff', blue: '#78b8ff', green: '#7de0b1', amber: '#ffd17a', red: '#ff858d', white: '#ffffff' };

export default function Overlay() {
  const [payload, setPayload] = useState<OverlayPayload>({ width: 100, height: 100, annotations: [] });
  useEffect(() => {
    document.documentElement.classList.add('vex-overlay-root');
    document.body.classList.add('vex-overlay-root');
    const removeListener = window.heyvex.onAnnotations(setPayload);
    window.heyvex.notifyOverlayReady();
    return () => { removeListener(); document.documentElement.classList.remove('vex-overlay-root'); document.body.classList.remove('vex-overlay-root'); };
  }, []);
  return (
    <div className="vex-annotation-overlay" aria-hidden="true">
      <svg viewBox={`0 0 ${payload.width} ${payload.height}`} preserveAspectRatio="none">
        <defs>{Object.entries(colors).map(([name, color]) => <marker id={`vex-arrow-${name}`} key={name} markerWidth="12" markerHeight="12" refX="10" refY="6" orient="auto"><path d="M0,0 L0,12 L12,6 z" fill={color} /></marker>)}</defs>
        {payload.annotations.map((annotation, index) => {
          const color = colors[annotation.color || 'purple'] || colors.purple;
          const x = annotation.x, y = annotation.y;
          if (annotation.kind === 'circle') return <circle key={index} cx={x} cy={y} r={annotation.radius || 34} fill="none" stroke={color} strokeWidth="3" strokeDasharray="7 4" />;
          if (annotation.kind === 'rect') return <rect key={index} x={x} y={y} width={annotation.width || 80} height={annotation.height || 48} rx="7" fill="none" stroke={color} strokeWidth="3" strokeDasharray="7 4" />;
          if (annotation.kind === 'arrow') return <line key={index} x1={x} y1={y} x2={x + (annotation.width || 80)} y2={y + (annotation.height || 40)} stroke={color} strokeWidth="4" strokeLinecap="round" markerEnd={`url(#vex-arrow-${annotation.color || 'purple'})`} />;
          const label = annotation.label || 'Look here';
          return <g key={index}><rect x={x - 5} y={y - 25} width={Math.max(110, label.length * 9 + 18)} height="34" rx="8" fill="rgba(17,13,28,.92)" stroke={color} strokeWidth="1.5" /><text x={x + 4} y={y - 3} fill="#fff" fontSize="15" fontWeight="600">{label}</text></g>;
        })}
      </svg>
    </div>
  );
}
