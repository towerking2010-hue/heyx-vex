export type AnnotationKind = 'circle' | 'rect' | 'arrow' | 'text';
export type AnnotationColor = 'purple' | 'blue' | 'green' | 'amber' | 'red' | 'white';

// Coordinates supplied by the model are measured in the latest screenshot's pixels.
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

// Coordinates delivered to the overlay are measured in the primary display's logical pixels.
export interface OverlayAnnotation extends Omit<DesktopAnnotation, 'x' | 'y' | 'width' | 'height' | 'radius'> {
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
}

export interface OverlayPayload {
  width: number;
  height: number;
  annotations: OverlayAnnotation[];
}
