import { PALETTES } from './galleryCatalog';
import {
  ArtworkAspect,
  ArtworkSpec,
  MediumType,
  RoomSpec,
  WpPortfolioItem,
} from '../types/gallery';

export const WP_ROOM_SPECS: RoomSpec[] = [
  {
    index: 0,
    roman: 'I',
    title: 'Gallery I · Paintings',
    subtitle: 'Portrait paintings in acrylic, oil, and richly layered brushwork.',
    mediumFocus: 'acrylic',
    categorySlug: 'painting',
    wallColor: 0xede8de,
    trimColor: 0xd9d1c3,
    floorTint: 0xcab9a0,
    zCenter: -2,
    zStart: 8,
    zEnd: -12,
  },
  {
    index: 1,
    roman: 'II',
    title: 'Gallery II · Sketches',
    subtitle: 'Intimate character studies, anatomical line work, and pastel sketches.',
    mediumFocus: 'oil_pastel',
    categorySlug: 'sketch',
    wallColor: 0xe3dfd6,
    trimColor: 0xcfc8b9,
    floorTint: 0xc0ae95,
    zCenter: -22,
    zStart: -12,
    zEnd: -32,
  },
  {
    index: 2,
    roman: 'III',
    title: 'Gallery III · Digital Portraits',
    subtitle: 'Contemporary digital character studies and expressive chromatic lighting.',
    mediumFocus: 'watercolor',
    categorySlug: 'digital',
    wallColor: 0xf1ece3,
    trimColor: 0xdcd4c6,
    floorTint: 0xcebda4,
    zCenter: -42,
    zStart: -32,
    zEnd: -52,
  },
  {
    index: 3,
    roman: 'IV',
    title: 'Gallery IV · Early Days & Archive',
    subtitle: 'Foundational portrait studies and early studio works from the Harmarium archive.',
    mediumFocus: 'archival_ink',
    categorySlug: 'earlydays',
    wallColor: 0x262320,
    trimColor: 0x3b3530,
    floorTint: 0x9b8870,
    zCenter: -62,
    zStart: -52,
    zEnd: -72,
  },
];

export function classifyRoomIndex(item: WpPortfolioItem): number {
  const slugs = item.categories.map((c) => c.slug.toLowerCase());
  if (slugs.includes('earlydays')) return 3;
  if (slugs.includes('digital')) return 2;
  if (slugs.includes('sketch') && !slugs.includes('painting')) return 1;
  if (slugs.includes('painting')) return 0;
  return 1;
}

function deriveAspectAndFrame(
  width: number,
  height: number,
  isAlcove: boolean
): { aspect: ArtworkAspect; frameWidth: number; frameHeight: number } {
  const ratio = width / Math.max(1, height);
  let aspect: ArtworkAspect = 'portrait';
  if (ratio > 1.15) aspect = 'landscape';
  else if (ratio >= 0.88 && ratio <= 1.15) aspect = 'square';

  const maxH = isAlcove ? 2.55 : 2.52;
  const maxW = isAlcove ? 3.2 : 2.25;

  let artW = 1.85;
  let artH = artW / Math.max(0.45, Math.min(2.0, ratio));

  if (artH > maxH) {
    artH = maxH;
    artW = artH * ratio;
  }
  if (artW > maxW) {
    artW = maxW;
    artH = artW / ratio;
  }

  return {
    aspect,
    frameWidth: Number((artW + 0.24).toFixed(2)),
    frameHeight: Number((artH + 0.24).toFixed(2)),
  };
}

export function wpItemToArtworkSpec(
  item: WpPortfolioItem,
  slotOverride?: {
    roomIndex: number;
    wallSide: 'left' | 'right' | 'alcove';
    position: [number, number, number];
    rotationY: number;
  }
): ArtworkSpec {
  const roomIndex = slotOverride?.roomIndex ?? classifyRoomIndex(item);
  const room = WP_ROOM_SPECS[roomIndex] || WP_ROOM_SPECS[0];
  const isAlcove = slotOverride?.wallSide === 'alcove';
  const { aspect, frameWidth, frameHeight } = deriveAspectAndFrame(
    item.width,
    item.height,
    Boolean(isAlcove)
  );

  const catNames =
    item.categories.length > 0
      ? item.categories.map((c) => c.name)
      : ['Portfolio Work'];
  const catSlugs = item.categories.map((c) => c.slug.toLowerCase());

  const mediumLabel = catNames.join(' · ');
  const mediumMap: MediumType =
    roomIndex === 0
      ? 'acrylic'
      : roomIndex === 1
      ? 'oil_pastel'
      : roomIndex === 2
      ? 'watercolor'
      : 'archival_ink';

  return {
    id: `wp-${item.id}`,
    wpId: item.id,
    postType: item.postType || 'portfolio',
    wpLink: item.link,
    productUrl: item.productUrl,
    priceFormatted: item.priceFormatted,
    accessionNumber: `HRM.${item.year}.${String(item.id).padStart(4, '0')}`,
    title: item.title,
    subjectNote:
      item.description ||
      `${mediumLabel} portrait work from Harmarium (${item.year}).`,
    medium: mediumMap,
    mediumLabel,
    categories: catNames,
    categorySlugs: catSlugs,
    year: item.year,
    dimensionsCm: `${item.width} × ${item.height} px`,
    pixelDimensions: `${item.width} × ${item.height} px`,
    roomIndex,
    roomTitle: room.title,
    seed: item.id,
    palette: PALETTES[item.id % PALETTES.length],
    aspect,
    wallSide: slotOverride?.wallSide ?? 'left',
    position: slotOverride?.position ?? [-5.74, 2.55, room.zCenter],
    rotationY: slotOverride?.rotationY ?? Math.PI / 2,
    frameWidth,
    frameHeight,
    thumbUrl: item.thumbUrl,
    galleryUrl: item.galleryUrl,
    fullUrl: item.fullUrl,
  };
}

export function getRoomSlots(roomIndex: number): Array<{
  wallSide: 'left' | 'right' | 'alcove';
  position: [number, number, number];
  rotationY: number;
}> {
  const room = WP_ROOM_SPECS[roomIndex] || WP_ROOM_SPECS[0];
  const roomWallY = 2.55;
  const wallXOffset = 5.74;
  return [
    {
      wallSide: 'left',
      position: [-wallXOffset, roomWallY, room.zCenter + 2.4],
      rotationY: Math.PI / 2,
    },
    {
      wallSide: 'right',
      position: [wallXOffset, roomWallY, room.zCenter - 0.6],
      rotationY: -Math.PI / 2,
    },
    {
      wallSide: roomIndex === 3 ? 'alcove' : 'left',
      position:
        roomIndex === 3
          ? [0, roomWallY + 0.1, room.zEnd + 0.28]
          : [-wallXOffset, roomWallY, room.zCenter - 4.2],
      rotationY: roomIndex === 3 ? 0 : Math.PI / 2,
    },
  ];
}

export function buildRoomWorksFromPortfolio(
  allItems: WpPortfolioItem[],
  roomIndex: number,
  batchIndex: number,
  excludeIds = new Set<number>()
): ArtworkSpec[] {
  if (allItems.length === 0) return [];
  const bucket = allItems.filter((item) => classifyRoomIndex(item) === roomIndex);
  const pool = bucket.length >= 3 ? bucket : allItems;
  const slots = getRoomSlots(roomIndex);
  const results: ArtworkSpec[] = [];

  slots.forEach((slot, sIdx) => {
    let pickIdx = (batchIndex * 3 + sIdx) % pool.length;
    let candidate = pool[pickIdx];
    let guard = 0;
    while (excludeIds.has(candidate.id) && guard < pool.length) {
      pickIdx = (pickIdx + 1) % pool.length;
      candidate = pool[pickIdx];
      guard++;
    }
    excludeIds.add(candidate.id);
    results.push(
      wpItemToArtworkSpec(candidate, {
        roomIndex,
        wallSide: slot.wallSide,
        position: slot.position,
        rotationY: slot.rotationY,
      })
    );
  });

  return results;
}

export function buildMuseumWingFromPortfolio(
  allItems: WpPortfolioItem[],
  wingBatch = 0
): ArtworkSpec[] {
  if (allItems.length === 0) return [];
  const usedIds = new Set<number>();
  const hungSpecs: ArtworkSpec[] = [];

  WP_ROOM_SPECS.forEach((_room, rIdx) => {
    hungSpecs.push(...buildRoomWorksFromPortfolio(allItems, rIdx, wingBatch, usedIds));
  });

  return hungSpecs;
}

export async function fetchWordPressPortfolio(): Promise<{
  total: number;
  portfolioCount: number;
  productCount: number;
  items: WpPortfolioItem[];
}> {
  const res = await fetch('/api/portfolio');
  if (!res.ok) {
    throw new Error(`Portfolio endpoint returned ${res.status}`);
  }
  return (await res.json()) as {
    total: number;
    portfolioCount: number;
    productCount: number;
    items: WpPortfolioItem[];
  };
}
