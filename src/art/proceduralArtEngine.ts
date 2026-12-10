import { ArtworkSpec, MediumType, PaletteSpec } from '../types/gallery';

function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

interface PortraitGenome {
  headTilt: number;
  gazeX: number;
  faceWidth: number;
  faceHeight: number;
  jawTaper: number;
  noseLength: number;
  eyeScale: number;
  lipFullness: number;
  hairStyle: number;
  motifStyle: number;
  lightFromLeft: boolean;
  collarStyle: number;
}

function deriveGenome(rng: () => number): PortraitGenome {
  return {
    headTilt: (rng() - 0.5) * 0.18,
    gazeX: (rng() - 0.5) * 0.22,
    faceWidth: 0.19 + rng() * 0.035,
    faceHeight: 0.24 + rng() * 0.04,
    jawTaper: 0.62 + rng() * 0.14,
    noseLength: 0.34 + rng() * 0.08,
    eyeScale: 0.88 + rng() * 0.24,
    lipFullness: 0.85 + rng() * 0.3,
    hairStyle: Math.floor(rng() * 4),
    motifStyle: Math.floor(rng() * 4),
    lightFromLeft: rng() > 0.35,
    collarStyle: Math.floor(rng() * 3),
  };
}

function drawPaperAndCanvasTexture(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  medium: MediumType,
  rng: () => number
) {
  const s = w / 1000;
  ctx.save();
  if (medium === 'acrylic') {
    // Subtle woven linen canvas threads
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = Math.max(0.8, 1.1 * s);
    const step = 6 * s;
    for (let x = 0; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.04)';
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else {
    // Cold-press cotton tooth / laid paper fibers
    const count = medium === 'oil_pastel' ? 3200 : 2200;
    for (let i = 0; i < count; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const len = (2 + rng() * 8) * s;
      const ang = rng() * Math.PI;
      ctx.strokeStyle =
        i % 2 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(60,45,35,0.04)';
      ctx.lineWidth = Math.max(0.6, 0.9 * s);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBrushStroke(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  thickness: number,
  angle: number,
  color: string,
  alpha: number,
  impasto: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  if (impasto) {
    // Shadow ridge under impasto dab
    ctx.fillStyle = 'rgba(15, 10, 8, 0.16)';
    ctx.beginPath();
    ctx.roundRect(-length / 2, -thickness / 2 + thickness * 0.16, length, thickness, thickness * 0.35);
    ctx.fill();
  }

  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(-length / 2, -thickness / 2, length, thickness, thickness * 0.35);
  ctx.fill();

  if (impasto) {
    ctx.globalAlpha = alpha * 0.45;
    ctx.fillStyle = 'rgba(255, 250, 240, 0.35)';
    ctx.beginPath();
    ctx.roundRect(-length * 0.44, -thickness * 0.38, length * 0.88, thickness * 0.24, thickness * 0.12);
    ctx.fill();
  }

  ctx.restore();
}

function drawWatercolorBloom(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  alpha: number,
  rng: () => number
) {
  ctx.save();
  ctx.beginPath();
  const points = 24;
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * Math.PI * 2;
    const wobble = 0.78 + rng() * 0.38;
    const px = cx + Math.cos(a) * radius * wobble;
    const py = cy + Math.sin(a) * radius * wobble;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  const grad = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius * 1.15);
  grad.addColorStop(0, rgba(color, alpha * 0.35));
  grad.addColorStop(0.76, rgba(color, alpha * 0.65));
  grad.addColorStop(1, rgba(color, alpha));
  ctx.fillStyle = grad;
  ctx.fill();

  // Capillary backrun edge
  ctx.strokeStyle = rgba(color, alpha * 0.55);
  ctx.lineWidth = Math.max(1, radius * 0.025);
  ctx.stroke();
  ctx.restore();
}

function drawBackgroundAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  medium: MediumType,
  palette: PaletteSpec,
  genome: PortraitGenome,
  rng: () => number
) {
  const s = w / 1000;

  if (medium === 'archival_ink') {
    const paperGrad = ctx.createLinearGradient(0, 0, w, h);
    paperGrad.addColorStop(0, '#F3EDE0');
    paperGrad.addColorStop(0.55, '#EBE2D0');
    paperGrad.addColorStop(1, '#DED2BC');
    ctx.fillStyle = paperGrad;
    ctx.fillRect(0, 0, w, h);
  } else if (medium === 'watercolor') {
    const paperGrad = ctx.createLinearGradient(0, 0, 0, h);
    paperGrad.addColorStop(0, '#F8F4EC');
    paperGrad.addColorStop(1, '#EFE8DA');
    ctx.fillStyle = paperGrad;
    ctx.fillRect(0, 0, w, h);

    // Wet pigment washes behind subject
    for (let i = 0; i < 9; i++) {
      const cx = w * (0.15 + rng() * 0.7);
      const cy = h * (0.12 + rng() * 0.72);
      const rad = w * (0.18 + rng() * 0.25);
      const col = i % 3 === 0 ? palette.backgroundAlt : i % 2 === 0 ? palette.background : palette.garmentAccent;
      drawWatercolorBloom(ctx, cx, cy, rad, col, 0.18 + rng() * 0.14, rng);
    }
  } else {
    const bgGrad = ctx.createLinearGradient(
      genome.lightFromLeft ? 0 : w,
      0,
      genome.lightFromLeft ? w : 0,
      h
    );
    bgGrad.addColorStop(0, palette.backgroundAlt);
    bgGrad.addColorStop(0.55, palette.background);
    bgGrad.addColorStop(1, mixHex(palette.background, palette.ink, 0.35));
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Expressive background strokes
    const strokeCount = medium === 'acrylic' ? 140 : 210;
    for (let i = 0; i < strokeCount; i++) {
      const sx = rng() * w;
      const sy = rng() * h;
      const len = (medium === 'acrylic' ? 55 + rng() * 110 : 30 + rng() * 75) * s;
      const th = (medium === 'acrylic' ? 14 + rng() * 24 : 5 + rng() * 11) * s;
      const ang = (rng() - 0.5) * 0.8 + (medium === 'oil_pastel' ? -0.6 : 0.2);
      const col =
        i % 5 === 0
          ? palette.accent
          : i % 3 === 0
          ? palette.backgroundAlt
          : palette.background;
      drawBrushStroke(
        ctx,
        sx,
        sy,
        len,
        th,
        ang,
        col,
        medium === 'acrylic' ? 0.32 + rng() * 0.3 : 0.22 + rng() * 0.25,
        medium === 'acrylic'
      );
    }
  }

  // Architectural / Celestial Halo Motif behind portrait
  const haloX = w * 0.5;
  const haloY = h * 0.38;
  ctx.save();
  if (genome.motifStyle === 0) {
    // Gilded / tonal geometric halo disc
    const discRad = w * 0.24;
    const discGrad = ctx.createRadialGradient(haloX, haloY, discRad * 0.2, haloX, haloY, discRad);
    discGrad.addColorStop(0, rgba(palette.accent, medium === 'archival_ink' ? 0.12 : 0.28));
    discGrad.addColorStop(1, rgba(palette.accent, 0));
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.arc(haloX, haloY, discRad, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rgba(palette.accent, medium === 'archival_ink' ? 0.4 : 0.65);
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.arc(haloX, haloY, discRad * 0.92, Math.PI * 0.85, Math.PI * 2.15);
    ctx.stroke();
  } else if (genome.motifStyle === 1) {
    // Architectural arched niche frame
    ctx.strokeStyle = rgba(
      medium === 'watercolor' || medium === 'archival_ink' ? palette.ink : palette.accent,
      0.32
    );
    ctx.lineWidth = 2 * s;
    const archW = w * 0.66;
    const archX = (w - archW) / 2;
    ctx.beginPath();
    ctx.moveTo(archX, h * 0.88);
    ctx.lineTo(archX, h * 0.42);
    ctx.arc(w * 0.5, h * 0.42, archW / 2, Math.PI, 0, false);
    ctx.lineTo(archX + archW, h * 0.88);
    ctx.stroke();
  } else if (genome.motifStyle === 2) {
    // Botanical sprig silhouette arcs
    ctx.strokeStyle = rgba(palette.garmentAccent, 0.45);
    ctx.lineWidth = 2.4 * s;
    for (let b = -1; b <= 1; b += 2) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + b * w * 0.18, h * 0.64);
      ctx.quadraticCurveTo(w * 0.5 + b * w * 0.34, h * 0.42, w * 0.5 + b * w * 0.26, h * 0.22);
      ctx.stroke();
      for (let l = 0; l < 5; l++) {
        const t = 0.2 + l * 0.16;
        const lx = w * 0.5 + b * w * (0.2 + Math.sin(t * 2) * 0.11);
        const ly = h * (0.6 - t * 0.38);
        ctx.fillStyle = rgba(palette.garmentAccent, 0.28);
        ctx.beginPath();
        ctx.ellipse(lx, ly, 18 * s, 7 * s, b * (0.6 - l * 0.12), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawSubjectPortrait(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  medium: MediumType,
  palette: PaletteSpec,
  genome: PortraitGenome,
  rng: () => number
) {
  const s = w / 1000;
  const cx = w * 0.5;
  const headY = h * 0.39;
  const fw = w * genome.faceWidth;
  const fh = h * genome.faceHeight;
  const lightDir = genome.lightFromLeft ? -1 : 1;

  // 1. Sculpted Shoulders & Draped Garment
  ctx.save();
  const shoulderY = h * 0.64;
  const neckW = fw * 0.42;

  ctx.beginPath();
  ctx.moveTo(w * 0.12, h * 1.02);
  ctx.quadraticCurveTo(w * 0.18, shoulderY + h * 0.04, cx - neckW * 1.1, shoulderY - h * 0.02);
  ctx.lineTo(cx + neckW * 1.1, shoulderY - h * 0.02);
  ctx.quadraticCurveTo(w * 0.82, shoulderY + h * 0.04, w * 0.88, h * 1.02);
  ctx.closePath();

  const garmentGrad = ctx.createLinearGradient(
    genome.lightFromLeft ? w * 0.2 : w * 0.8,
    shoulderY,
    genome.lightFromLeft ? w * 0.8 : w * 0.2,
    h
  );
  garmentGrad.addColorStop(0, mixHex(palette.garment, palette.garmentAccent, 0.25));
  garmentGrad.addColorStop(0.55, palette.garment);
  garmentGrad.addColorStop(1, mixHex(palette.garment, palette.ink, 0.45));

  if (medium === 'archival_ink') {
    ctx.fillStyle = rgba(palette.garment, 0.14);
    ctx.fill();
    ctx.strokeStyle = rgba(palette.ink, 0.85);
    ctx.lineWidth = 2.6 * s;
    ctx.stroke();
  } else if (medium === 'watercolor') {
    ctx.fillStyle = rgba(palette.garment, 0.72);
    ctx.fill();
    ctx.strokeStyle = rgba(palette.ink, 0.55);
    ctx.lineWidth = 2.2 * s;
    ctx.stroke();
  } else {
    ctx.fillStyle = garmentGrad;
    ctx.fill();
  }

  // Draped garment folds & painterly brushstrokes
  for (let f = 0; f < 16; f++) {
    const fx = cx + (rng() - 0.5) * w * 0.52;
    const fy = shoulderY + rng() * h * 0.34;
    const ang = Math.atan2(fy - shoulderY * 0.9, fx - cx) + Math.PI * 0.5;
    drawBrushStroke(
      ctx,
      fx,
      fy,
      (50 + rng() * 90) * s,
      (medium === 'acrylic' ? 16 : 8) * s,
      ang * 0.3 + (rng() - 0.5) * 0.25,
      f % 3 === 0 ? palette.garmentAccent : palette.garment,
      medium === 'archival_ink' ? 0.16 : 0.45,
      medium === 'acrylic'
    );
  }

  // Collar / scarf accent
  if (genome.collarStyle === 0) {
    ctx.strokeStyle = rgba(palette.garmentAccent, 0.85);
    ctx.lineWidth = 6 * s;
    ctx.beginPath();
    ctx.moveTo(cx - neckW * 1.1, shoulderY - h * 0.01);
    ctx.quadraticCurveTo(cx, shoulderY + h * 0.13, cx + neckW * 1.1, shoulderY - h * 0.01);
    ctx.stroke();
  } else if (genome.collarStyle === 1) {
    ctx.fillStyle = rgba(palette.accent, medium === 'archival_ink' ? 0.22 : 0.65);
    ctx.beginPath();
    ctx.moveTo(cx - neckW * 0.9, shoulderY);
    ctx.lineTo(cx, shoulderY + h * 0.14);
    ctx.lineTo(cx + neckW * 0.9, shoulderY);
    ctx.closePath();
    ctx.fill();
  }

  // 2. Neck & Chin Cast Shadow
  ctx.beginPath();
  ctx.moveTo(cx - neckW * 0.55, headY + fh * 0.55);
  ctx.lineTo(cx - neckW * 0.72, shoulderY + h * 0.03);
  ctx.quadraticCurveTo(cx, shoulderY + h * 0.09, cx + neckW * 0.72, shoulderY + h * 0.03);
  ctx.lineTo(cx + neckW * 0.55, headY + fh * 0.55);
  ctx.closePath();

  const neckGrad = ctx.createLinearGradient(cx, headY + fh * 0.55, cx, shoulderY + h * 0.05);
  neckGrad.addColorStop(0, palette.skinShadow);
  neckGrad.addColorStop(0.65, palette.skinMid);
  neckGrad.addColorStop(1, palette.skinShadow);
  ctx.fillStyle = medium === 'archival_ink' ? rgba(palette.skinShadow, 0.18) : neckGrad;
  ctx.fill();

  ctx.restore();

  // 3. Head, Hair & Facial Structure (Rotated slightly by headTilt)
  ctx.save();
  ctx.translate(cx, headY);
  ctx.rotate(genome.headTilt);

  // Back Hair Silhouette
  const drawHairBack = () => {
    ctx.fillStyle = medium === 'archival_ink' ? rgba(palette.ink, 0.22) : palette.hair;
    ctx.beginPath();
    if (genome.hairStyle === 0) {
      // Sculptural chignon / swept back volume
      ctx.ellipse(0, -fh * 0.12, fw * 1.18, fh * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-lightDir * fw * 0.78, -fh * 0.72, fw * 0.48, 0, Math.PI * 2);
    } else if (genome.hairStyle === 1) {
      // Flowing wavy locks
      ctx.moveTo(-fw * 1.28, fh * 1.25);
      ctx.bezierCurveTo(-fw * 1.4, -fh * 0.4, -fw * 0.9, -fh * 1.28, 0, -fh * 1.24);
      ctx.bezierCurveTo(fw * 0.9, -fh * 1.28, fw * 1.4, -fh * 0.4, fw * 1.28, fh * 1.25);
      ctx.quadraticCurveTo(0, fh * 0.95, -fw * 1.28, fh * 1.25);
    } else if (genome.hairStyle === 2) {
      // Classic bob silhouette
      ctx.moveTo(-fw * 1.22, fh * 0.62);
      ctx.quadraticCurveTo(-fw * 1.25, -fh * 1.15, 0, -fh * 1.2);
      ctx.quadraticCurveTo(fw * 1.25, -fh * 1.15, fw * 1.22, fh * 0.62);
      ctx.quadraticCurveTo(0, fh * 0.42, -fw * 1.22, fh * 0.62);
    } else {
      // Architectural cropped coiffure
      ctx.ellipse(0, -fh * 0.2, fw * 1.14, fh * 1.02, 0, 0, Math.PI * 2);
    }
    ctx.fill();
  };
  drawHairBack();

  // Head / Face Oval Path
  const buildFacePath = () => {
    ctx.beginPath();
    ctx.moveTo(0, -fh * 0.96);
    ctx.bezierCurveTo(fw * 0.95, -fh * 0.95, fw * 1.02, -fh * 0.08, fw * genome.jawTaper, fh * 0.45);
    ctx.bezierCurveTo(fw * 0.45, fh * 0.88, fw * 0.16, fh * 0.98, 0, fh * 0.98);
    ctx.bezierCurveTo(-fw * 0.16, fh * 0.98, -fw * 0.45, fh * 0.88, -fw * genome.jawTaper, fh * 0.45);
    ctx.bezierCurveTo(-fw * 1.02, -fh * 0.08, -fw * 0.95, -fh * 0.95, 0, -fh * 0.96);
    ctx.closePath();
  };

  buildFacePath();
  if (medium === 'archival_ink') {
    ctx.fillStyle = '#F4ECDD';
    ctx.fill();
    ctx.strokeStyle = rgba(palette.ink, 0.88);
    ctx.lineWidth = 2.8 * s;
    ctx.stroke();
  } else {
    const faceGrad = ctx.createLinearGradient(lightDir * fw, -fh * 0.3, -lightDir * fw, fh * 0.6);
    faceGrad.addColorStop(0, palette.skinLight);
    faceGrad.addColorStop(0.58, palette.skinMid);
    faceGrad.addColorStop(1, palette.skinShadow);
    ctx.fillStyle = faceGrad;
    ctx.fill();
  }

  // Clip interior facial planes so brushwork & hatching stay cleanly modeled
  ctx.save();
  buildFacePath();
  ctx.clip();

  // Chiaroscuro Cheek & Temple Shadow Plane
  ctx.fillStyle = rgba(palette.skinShadow, medium === 'archival_ink' ? 0.16 : 0.42);
  ctx.beginPath();
  ctx.ellipse(-lightDir * fw * 0.68, fh * 0.08, fw * 0.56, fh * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm Cheekbone Blush / Impasto Highlight
  ctx.fillStyle = rgba(palette.garmentAccent, medium === 'archival_ink' ? 0.18 : 0.22);
  ctx.beginPath();
  ctx.ellipse(lightDir * fw * 0.44, fh * 0.15, fw * 0.28, fh * 0.18, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Luminous Forehead & Cheek Highlight Plane
  ctx.fillStyle = rgba(palette.skinLight, medium === 'archival_ink' ? 0.35 : 0.55);
  ctx.beginPath();
  ctx.ellipse(lightDir * fw * 0.28, -fh * 0.32, fw * 0.42, fh * 0.25, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Medium-specific facial modeling strokes
  if (medium === 'acrylic' || medium === 'oil_pastel') {
    const count = medium === 'acrylic' ? 42 : 70;
    for (let i = 0; i < count; i++) {
      const px = (rng() - 0.5) * fw * 1.7;
      const py = (rng() - 0.5) * fh * 1.7;
      const onLightSide = px * lightDir > 0;
      const col = onLightSide
        ? rng() > 0.4
          ? palette.skinLight
          : palette.skinMid
        : rng() > 0.5
        ? palette.skinShadow
        : palette.skinMid;
      drawBrushStroke(
        ctx,
        px,
        py,
        (medium === 'acrylic' ? 28 + rng() * 32 : 16 + rng() * 24) * s,
        (medium === 'acrylic' ? 8 + rng() * 8 : 3 + rng() * 4) * s,
        (rng() - 0.5) * 0.6 + (py > 0 ? 0.4 : -0.2),
        col,
        medium === 'acrylic' ? 0.32 : 0.26,
        medium === 'acrylic'
      );
    }
  } else if (medium === 'archival_ink') {
    // Classic atelier crosshatching along shadow cheek & jaw
    ctx.strokeStyle = rgba(palette.ink, 0.34);
    ctx.lineWidth = 1.25 * s;
    for (let i = 0; i < 38; i++) {
      const hy = -fh * 0.7 + (i / 38) * fh * 1.6;
      const hxStart = -lightDir * fw * (0.22 + rng() * 0.15);
      const hxEnd = -lightDir * fw * 1.05;
      ctx.beginPath();
      ctx.moveTo(hxStart, hy);
      ctx.lineTo(hxEnd, hy + 14 * s);
      ctx.stroke();
    }
  }

  // Facial Features shifted slightly by gazeX
  const gx = fw * genome.gazeX;
  const eyeY = -fh * 0.08;
  const eyeSpacing = fw * 0.42;

  // Eyebrows
  ctx.strokeStyle = rgba(palette.ink, medium === 'watercolor' ? 0.72 : 0.85);
  ctx.lineWidth = (medium === 'acrylic' ? 5.2 : 3.4) * s;
  ctx.lineCap = 'round';
  for (let side = -1; side <= 1; side += 2) {
    const bx = gx + side * eyeSpacing;
    ctx.beginPath();
    ctx.moveTo(bx - side * fw * 0.16, eyeY - fh * 0.12);
    ctx.quadraticCurveTo(bx, eyeY - fh * 0.22, bx + side * fw * 0.2, eyeY - fh * 0.14);
    ctx.stroke();
  }

  // Eyes (Sculpted upper lid shadow, almond sclera, iris ring, catchlight)
  for (let side = -1; side <= 1; side += 2) {
    const ex = gx + side * eyeSpacing;
    const ew = fw * 0.19 * genome.eyeScale;
    const eh = fh * 0.068 * genome.eyeScale;

    // Socket shadow
    ctx.fillStyle = rgba(palette.skinShadow, 0.36);
    ctx.beginPath();
    ctx.ellipse(ex, eyeY - eh * 0.45, ew * 1.25, eh * 1.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sclera
    ctx.fillStyle = '#F7F3EA';
    ctx.beginPath();
    ctx.moveTo(ex - ew, eyeY);
    ctx.quadraticCurveTo(ex, eyeY - eh * 1.35, ex + ew, eyeY);
    ctx.quadraticCurveTo(ex, eyeY + eh * 1.15, ex - ew, eyeY);
    ctx.closePath();
    ctx.fill();

    // Iris
    const irisX = ex + gx * 0.12;
    ctx.fillStyle = mixHex(palette.hair, palette.background, 0.35);
    ctx.beginPath();
    ctx.arc(irisX, eyeY + eh * 0.05, eh * 0.78, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#111010';
    ctx.beginPath();
    ctx.arc(irisX, eyeY + eh * 0.05, eh * 0.38, 0, Math.PI * 2);
    ctx.fill();

    // Catchlight
    ctx.fillStyle = 'rgba(255, 252, 244, 0.92)';
    ctx.beginPath();
    ctx.arc(irisX + lightDir * eh * 0.28, eyeY - eh * 0.2, eh * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // Upper eyelid calligraphic line
    ctx.strokeStyle = rgba(palette.ink, 0.9);
    ctx.lineWidth = (medium === 'acrylic' ? 4 : 2.8) * s;
    ctx.beginPath();
    ctx.moveTo(ex - ew * 1.06, eyeY + eh * 0.1);
    ctx.quadraticCurveTo(ex, eyeY - eh * 1.4, ex + ew * 1.08, eyeY + eh * 0.05);
    ctx.stroke();
  }

  // Nose bridge & sculptural tip shadow
  const noseTopY = eyeY - fh * 0.02;
  const noseBottomY = noseTopY + fh * genome.noseLength;
  const noseX = gx * 1.15;
  ctx.fillStyle = rgba(palette.skinShadow, medium === 'archival_ink' ? 0.24 : 0.38);
  ctx.beginPath();
  ctx.moveTo(noseX, noseTopY);
  ctx.lineTo(noseX - lightDir * fw * 0.11, noseBottomY);
  ctx.lineTo(noseX + lightDir * fw * 0.04, noseBottomY + fh * 0.045);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = rgba(palette.ink, 0.75);
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(noseX - lightDir * fw * 0.06, noseBottomY - fh * 0.05);
  ctx.quadraticCurveTo(noseX, noseBottomY + fh * 0.05, noseX + lightDir * fw * 0.09, noseBottomY);
  ctx.stroke();

  // Nose bridge highlight
  ctx.strokeStyle = rgba(palette.skinLight, 0.65);
  ctx.lineWidth = 3.2 * s;
  ctx.beginPath();
  ctx.moveTo(noseX + lightDir * fw * 0.02, noseTopY + fh * 0.08);
  ctx.lineTo(noseX + lightDir * fw * 0.015, noseBottomY - fh * 0.04);
  ctx.stroke();

  // Lips (Cupid's bow upper lip + full lower shadow)
  const mouthY = noseBottomY + fh * 0.17;
  const mouthW = fw * 0.25;
  const lipH = fh * 0.055 * genome.lipFullness;

  ctx.fillStyle = mixHex(palette.garmentAccent, palette.skinShadow, 0.42);
  ctx.beginPath();
  ctx.moveTo(gx - mouthW, mouthY);
  ctx.quadraticCurveTo(gx - mouthW * 0.38, mouthY - lipH * 0.9, gx, mouthY - lipH * 0.45);
  ctx.quadraticCurveTo(gx + mouthW * 0.38, mouthY - lipH * 0.9, gx + mouthW, mouthY);
  ctx.quadraticCurveTo(gx, mouthY + lipH * 1.45, gx - mouthW, mouthY);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = rgba(palette.ink, 0.78);
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.moveTo(gx - mouthW * 0.95, mouthY);
  ctx.quadraticCurveTo(gx, mouthY + lipH * 0.25, gx + mouthW * 0.95, mouthY);
  ctx.stroke();

  ctx.restore(); // unclip face

  // Hair Framing Strands across forehead / temples
  ctx.save();
  ctx.fillStyle = medium === 'archival_ink' ? rgba(palette.ink, 0.28) : palette.hair;
  ctx.beginPath();
  ctx.moveTo(-fw * 1.05, -fh * 0.15);
  ctx.bezierCurveTo(-fw * 0.95, -fh * 1.1, fw * 0.85, -fh * 1.12, fw * 1.06, -fh * 0.12);
  ctx.quadraticCurveTo(fw * 0.42, -fh * 0.65, -fw * 0.18, -fh * 0.48);
  ctx.quadraticCurveTo(-fw * 0.68, -fh * 0.42, -fw * 1.05, -fh * 0.15);
  ctx.closePath();
  ctx.fill();

  // Painterly hair highlights
  for (let hIdx = 0; hIdx < 24; hIdx++) {
    const hx = (rng() - 0.5) * fw * 1.9;
    const hy = -fh * (0.2 + rng() * 0.78);
    drawBrushStroke(
      ctx,
      hx,
      hy,
      (35 + rng() * 55) * s,
      (medium === 'acrylic' ? 7 : 3.5) * s,
      Math.atan2(hy + fh * 0.4, hx) + Math.PI * 0.45,
      hIdx % 4 === 0 ? palette.accent : palette.hair,
      medium === 'archival_ink' ? 0.35 : 0.6,
      medium === 'acrylic'
    );
  }
  ctx.restore();

  // Artist Monogram Stamp ("H") in lower corner
  ctx.restore(); // unrotate head
  ctx.save();
  const stampX = w * 0.86;
  const stampY = h * 0.91;
  ctx.strokeStyle = rgba(palette.accent, medium === 'archival_ink' ? 0.72 : 0.58);
  ctx.lineWidth = 2 * s;
  ctx.strokeRect(stampX - 18 * s, stampY - 18 * s, 36 * s, 36 * s);
  ctx.fillStyle = rgba(palette.accent, medium === 'archival_ink' ? 0.82 : 0.7);
  ctx.font = `600 ${Math.round(22 * s)}px "Cormorant Garamond", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('H', stampX, stampY + 1 * s);
  ctx.restore();
}

export function renderProceduralArtwork(
  artwork: ArtworkSpec,
  targetCanvas: HTMLCanvasElement,
  width: number,
  height: number
): void {
  targetCanvas.width = width;
  targetCanvas.height = height;
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  const rng = createRng(artwork.seed);
  const genome = deriveGenome(rng);

  drawBackgroundAtmosphere(ctx, width, height, artwork.medium, artwork.palette, genome, rng);
  drawSubjectPortrait(ctx, width, height, artwork.medium, artwork.palette, genome, rng);
  drawPaperAndCanvasTexture(ctx, width, height, artwork.medium, rng);
}

const thumbnailCache = new Map<string, string>();

export function getArtworkDataUrl(
  artwork: ArtworkSpec,
  width = 480,
  height = 600
): string {
  const key = `${artwork.id}-${width}x${height}`;
  const cached = thumbnailCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  renderProceduralArtwork(artwork, canvas, width, height);
  const url = canvas.toDataURL('image/jpeg', 0.9);
  thumbnailCache.set(key, url);
  return url;
}
