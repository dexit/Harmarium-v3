export type MediumType = 'acrylic' | 'oil_pastel' | 'watercolor' | 'archival_ink';

export type ArtworkAspect = 'portrait' | 'landscape' | 'square';

export type PortfolioCategorySlug =
  | 'painting'
  | 'sketch'
  | 'digital'
  | 'earlydays'
  | 'photo';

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
  categorySlug: PortfolioCategorySlug;
  wallColor: number;
  trimColor: number;
  floorTint: number;
  zCenter: number;
  zStart: number;
  zEnd: number;
}

export interface WpPortfolioItem {
  id: number;
  postType?: 'portfolio' | 'product';
  slug: string;
  title: string;
  description: string;
  date: string;
  year: number;
  link: string;
  productUrl?: string;
  priceFormatted?: string;
  categories: Array<{ id: number; slug: string; name: string }>;
  tags: string[];
  thumbUrl: string;
  galleryUrl: string;
  fullUrl: string;
  width: number;
  height: number;
  altText: string;
}

export interface ArtworkSpec {
  id: string;
  wpId?: number;
  postType?: 'portfolio' | 'product';
  wpLink?: string;
  productUrl?: string;
  priceFormatted?: string;
  accessionNumber: string;
  title: string;
  subjectNote: string;
  medium: MediumType;
  mediumLabel: string;
  categories: string[];
  categorySlugs: string[];
  year: number;
  dimensionsCm: string;
  pixelDimensions?: string;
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
  thumbUrl?: string;
  galleryUrl?: string;
  fullUrl?: string;
}

export interface CameraHudState {
  mode: 'walkthrough' | 'manual' | 'inspecting';
  currentRoomIndex: number;
  zoomFactor: number;
  focusedArtworkId: string | null;
  hoveredArtworkId: string | null;
  walkProgress: number;
  rehangCount?: number;
}
