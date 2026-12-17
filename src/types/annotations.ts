export type AnnotationKind = 'circle' | 'rect' | 'arrow' | 'text';
export type AnnotationColor = 'purple' | 'blue' | 'green' | 'amber' | 'red' | 'white';

export interface DesktopAnnotation {
  kind: AnnotationKind;
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
  label?: string;
  color?: AnnotationColor;
}
