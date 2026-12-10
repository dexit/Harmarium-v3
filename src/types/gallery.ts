export type MediumType = 'acrylic' | 'oil_pastel' | 'watercolor' | 'archival_ink';

export type ArtworkAspect = 'portrait' | 'landscape' | 'square';

export interface PaletteSpec {
  name: string;
  background: string;
  backgroundAlt: string;
  skinLight: string;
  skinMid: string;
  skinShadow: string;
  hair: string;
  garment: string;
  garmentAccent: string;
  accent: string;
  ink: string;
}

export interface RoomSpec {
  index: number;
  roman: string;
  title: string;
  subtitle: string;
  mediumFocus: MediumType;
  wallColor: number;
  trimColor: number;
  floorTint: number;
  zCenter: number;
  zStart: number;
  zEnd: number;
}

export interface ArtworkSpec {
  id: string;
  accessionNumber: string;
  title: string;
  subjectNote: string;
  medium: MediumType;
  mediumLabel: string;
  year: number;
  dimensionsCm: string;
  roomIndex: number;
  roomTitle: string;
  seed: number;
  palette: PaletteSpec;
  aspect: ArtworkAspect;
  wallSide: 'left' | 'right' | 'alcove';
  position: [number, number, number];
  rotationY: number;
  frameWidth: number;
  frameHeight: number;
}

export interface CameraHudState {
  mode: 'walkthrough' | 'manual' | 'inspecting';
  currentRoomIndex: number;
  zoomFactor: number;
  focusedArtworkId: string | null;
  hoveredArtworkId: string | null;
  walkProgress: number;
}
