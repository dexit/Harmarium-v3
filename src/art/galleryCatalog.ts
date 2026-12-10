import {
  ArtworkAspect,
  ArtworkSpec,
  MediumType,
  PaletteSpec,
  RoomSpec,
} from '../types/gallery';

export const PALETTES: PaletteSpec[] = [
  {
    name: 'Sienna & Prussian',
    background: '#1E2D3B',
    backgroundAlt: '#2F4659',
    skinLight: '#F3D2B8',
    skinMid: '#D8A382',
    skinShadow: '#8B5440',
    hair: '#1E1715',
    garment: '#9A3412',
    garmentAccent: '#D97706',
    accent: '#E09F5A',
    ink: '#171514',
  },
  {
    name: 'Alabaster & Celadon',
    background: '#DCE3DA',
    backgroundAlt: '#B6C5B8',
    skinLight: '#F6DFD2',
    skinMid: '#DFB69F',
    skinShadow: '#9B6F60',
    hair: '#3A2823',
    garment: '#294842',
    garmentAccent: '#708E84',
    accent: '#B45309',
    ink: '#212925',
  },
  {
    name: 'Ochre & Ultramarine',
    background: '#D9A441',
    backgroundAlt: '#B87C28',
    skinLight: '#EFC9AC',
    skinMid: '#C68863',
    skinShadow: '#734131',
    hair: '#1A1824',
    garment: '#1E3A8A',
    garmentAccent: '#60A5FA',
    accent: '#FEF3C7',
    ink: '#111827',
  },
  {
    name: 'Verdigris & Terracotta',
    background: '#EAE2D3',
    backgroundAlt: '#D0C2AE',
    skinLight: '#F5D6C1',
    skinMid: '#D49B7E',
    skinShadow: '#834D41',
    hair: '#4A251B',
    garment: '#365850',
    garmentAccent: '#9A3412',
    accent: '#C2410C',
    ink: '#292524',
  },
  {
    name: 'Nocturne & Carmine',
    background: '#221E28',
    backgroundAlt: '#383044',
    skinLight: '#F2CFC3',
    skinMid: '#CE9282',
    skinShadow: '#7A4848',
    hair: '#131117',
    garment: '#7F1D1D',
    garmentAccent: '#FB7185',
    accent: '#F59E0B',
    ink: '#16131A',
  },
  {
    name: 'Sanguine & Limestone',
    background: '#EFEAE0',
    backgroundAlt: '#DDD4C3',
    skinLight: '#F2DDD0',
    skinMid: '#D2A58D',
    skinShadow: '#8D5A4B',
    hair: '#2B1F1B',
    garment: '#44403C',
    garmentAccent: '#9A3412',
    accent: '#9A3412',
    ink: '#1C1917',
  },
  {
    name: 'Cobalt & Warm Umber',
    background: '#203252',
    backgroundAlt: '#334E7A',
    skinLight: '#ECC3A4',
    skinMid: '#B97C59',
    skinShadow: '#693B2C',
    hair: '#191414',
    garment: '#854D0E',
    garmentAccent: '#FDE68A',
    accent: '#F59E0B',
    ink: '#111622',
  },
  {
    name: 'Moss & Raw Linen',
    background: '#E4DFD1',
    backgroundAlt: '#C9C0AC',
    skinLight: '#F4D8C5',
    skinMid: '#D39F82',
    skinShadow: '#845444',
    hair: '#32231D',
    garment: '#3F4E3A',
    garmentAccent: '#A16207',
    accent: '#78350F',
    ink: '#1F241D',
  },
];

export const ROOM_SPECS: RoomSpec[] = [
  {
    index: 0,
    roman: 'I',
    title: 'Gallery I · Acrylic Portraiture',
    subtitle: 'Heavy-body impasto character studies sculpted in directional chiaroscuro.',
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
    title: 'Gallery II · Oil Pastel Studies',
    subtitle: 'Tactile wax-pigment layering and expressive chromatic contours on cotton rag.',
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
    title: 'Gallery III · Watercolor & Ink',
    subtitle: 'Translucent mineral washes and capillary blooms anchored by calligraphic line.',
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
    title: 'Gallery IV · Atelier Sketch Vault',
    subtitle: 'Intimate sanguine chalk and archival iron-gall ink anatomical studies.',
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

const TITLES_BY_MEDIUM: Record<MediumType, { title: string; note: string }[]> = {
  acrylic: [
    {
      title: 'Study in Burnt Sienna',
      note: 'Impasto portrait balancing warm ochre highlights against deep slate shadows.',
    },
    {
      title: 'The Quiet Archivist',
      note: 'Three-quarter character portrait built with directional palette-knife planes.',
    },
    {
      title: 'Nocturne with Amber Collar',
      note: 'Chiaroscuro figure study emphasizing sculptural cheek and brow geometry.',
    },
    {
      title: 'Portrait of a Violinist',
      note: 'Layered acrylic glazes over raw gesso with tactile impasto hair strokes.',
    },
  ],
  oil_pastel: [
    {
      title: 'Morning at the Conservatory',
      note: 'Crosshatched oil pastel portrait capturing diffused greenhouse daylight.',
    },
    {
      title: 'Celadon Mantle',
      note: 'Wax-crayon pigment strokes blended over heavy tooth rag paper.',
    },
    {
      title: 'Character Study in Ultramarine',
      note: 'Bold complementary cobalt underpainting emerging through warm flesh tones.',
    },
    {
      title: 'Solstice Figure IV',
      note: 'Expressive contour drawing layered with dense ochre and carmine highlights.',
    },
  ],
  watercolor: [
    {
      title: 'Rain Over Montmartre',
      note: 'Wet-on-wet mineral washes with feathered pigment blooms and sumi line.',
    },
    {
      title: 'Portrait with Botanical Halo',
      note: 'Translucent glazing on cold-press cotton with delicate botanical inkwork.',
    },
    {
      title: 'The Letter Reader',
      note: 'Restrained sepia and lapis washes preserving luminous untouched paper.',
    },
    {
      title: 'Reverie in Limestone',
      note: 'Layered transparent pigment veils anchored by expressive dip-pen strokes.',
    },
  ],
  archival_ink: [
    {
      title: 'Sanguine Profile Study',
      note: 'Anatomical atelier sketch with iron-gall hatching and chalk highlights.',
    },
    {
      title: 'Head of a Young Sculptor',
      note: 'Fine parallel pen contours charting light across the cranial structure.',
    },
    {
      title: 'Atelier Folio Plate IX',
      note: 'Rapid gesture lines paired with dense crosshatched shadow planes.',
    },
    {
      title: 'Vespers Character Sketch',
      note: 'Warm laid-paper portrait study in sepia ink and burnt umber chalk.',
    },
  ],
};

const MEDIUM_LABELS: Record<MediumType, string> = {
  acrylic: 'Acrylic Impasto on Linen',
  oil_pastel: 'Oil Pastel on Cotton Rag',
  watercolor: 'Watercolor & Sumi Ink',
  archival_ink: 'Archival Ink & Sanguine',
};

const DIMENSIONS_POOL = [
  '60 × 75 cm',
  '73 × 92 cm',
  '80 × 100 cm',
  '50 × 65 cm',
  '65 × 65 cm',
  '90 × 72 cm',
];

function mulberry32(a: number) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateGalleryCatalog(exhibitionSeed = 202604): ArtworkSpec[] {
  const rng = mulberry32(exhibitionSeed);
  const artworks: ArtworkSpec[] = [];

  const roomWallY = 2.55;
  const wallXOffset = 5.74;

  ROOM_SPECS.forEach((room, rIdx) => {
    const medium = room.mediumFocus;
    const titlePool = TITLES_BY_MEDIUM[medium];

    const placements: Array<{
      wallSide: 'left' | 'right' | 'alcove';
      pos: [number, number, number];
      rotY: number;
      aspect: ArtworkAspect;
    }> = [
      {
        wallSide: 'left',
        pos: [-wallXOffset, roomWallY, room.zCenter + 2.4],
        rotY: Math.PI / 2,
        aspect: 'portrait',
      },
      {
        wallSide: 'right',
        pos: [wallXOffset, roomWallY, room.zCenter - 0.6],
        rotY: -Math.PI / 2,
        aspect: rIdx % 2 === 1 ? 'square' : 'portrait',
      },
      {
        wallSide: rIdx === 3 ? 'alcove' : 'left',
        pos:
          rIdx === 3
            ? [0, roomWallY + 0.1, room.zEnd + 0.28]
            : [-wallXOffset, roomWallY, room.zCenter - 4.2],
        rotY: rIdx === 3 ? 0 : Math.PI / 2,
        aspect: rIdx === 3 ? 'landscape' : 'portrait',
      },
    ];

    placements.forEach((slot, idx) => {
      const globalIdx = rIdx * 3 + idx;
      const meta = titlePool[(idx + Math.floor(rng() * titlePool.length)) % titlePool.length];
      const palette = PALETTES[(globalIdx + Math.floor(rng() * 3)) % PALETTES.length];
      const seed = Math.floor(rng() * 900000) + 100000;

      let frameWidth = 2.05;
      let frameHeight = 2.56;
      if (slot.aspect === 'square') {
        frameWidth = 2.2;
        frameHeight = 2.2;
      } else if (slot.aspect === 'landscape') {
        frameWidth = 3.1;
        frameHeight = 2.25;
      }

      const accNum = `HRM.${2026}.${String(rIdx + 1).padStart(2, '0')}.${String(idx + 1).padStart(2, '0')}`;

      artworks.push({
        id: `art-${rIdx}-${idx}-${seed}`,
        accessionNumber: accNum,
        title: idx === 2 && rIdx === 3 ? `Monumental ${meta.title}` : meta.title,
        subjectNote: meta.note,
        medium,
        mediumLabel: MEDIUM_LABELS[medium],
        categories: [MEDIUM_LABELS[medium]],
        categorySlugs: [room.categorySlug],
        year: 2024 + (globalIdx % 3),
        dimensionsCm: DIMENSIONS_POOL[globalIdx % DIMENSIONS_POOL.length],
        roomIndex: rIdx,
        roomTitle: room.title,
        seed,
        palette,
        aspect: slot.aspect,
        wallSide: slot.wallSide,
        position: slot.pos,
        rotationY: slot.rotY,
        frameWidth,
        frameHeight,
      });
    });
  });

  return artworks;
}
