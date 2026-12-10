import * as THREE from 'three';
import { ArtworkSpec } from '../types/gallery';

export function createHerringboneFloorTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  ctx.fillStyle = '#B89B78';
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#6B6B6B';
  rCtx.fillRect(0, 0, size, size);

  const plankW = 64;
  const plankH = 16;
  let idx = 0;

  for (let row = -4; row < size / plankH + 4; row++) {
    for (let col = -4; col < size / plankW + 4; col++) {
      idx++;
      const x = col * plankW + ((row % 2) * plankW) / 2;
      const y = row * plankH;
      const shade = ((idx * 37) % 24) - 12;
      const r = Math.min(255, Math.max(0, 178 + shade));
      const g = Math.min(255, Math.max(0, 148 + shade));
      const b = Math.min(255, Math.max(0, 114 + shade));

      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x + 1, y + 1, plankW - 2, plankH - 2);

      // Subtle wood grain lines
      ctx.strokeStyle = `rgba(65, 42, 24, 0.12)`;
      ctx.lineWidth = 1;
      for (let gLine = 0; gLine < 3; gLine++) {
        const gy = y + 3 + gLine * 4;
        ctx.beginPath();
        ctx.moveTo(x + 2, gy);
        ctx.lineTo(x + plankW - 2, gy + ((idx % 3) - 1));
        ctx.stroke();
      }

      // Plank seams
      ctx.strokeStyle = 'rgba(48, 32, 20, 0.35)';
      ctx.strokeRect(x + 0.5, y + 0.5, plankW - 1, plankH - 1);

      const roughVal = 92 + ((idx * 19) % 38);
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(x + 1, y + 1, plankW - 2, plankH - 2);
      rCtx.strokeStyle = 'rgb(210,210,210)';
      rCtx.strokeRect(x + 0.5, y + 0.5, plankW - 1, plankH - 1);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 36);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(6, 36);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

export function createPlasterWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#EAE4D8';
  ctx.fillRect(0, 0, size, size);

  // Subtle Venetian mineral plaster mottling
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 4 + rand() * 18;
    const isLight = i % 2 === 0;
    ctx.fillStyle = isLight ? 'rgba(255,252,245,0.06)' : 'rgba(130,120,108,0.045)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPlaqueTexture(
  artwork: ArtworkSpec,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  // Brushed dark bronze plaque background
  const grad = ctx.createLinearGradient(0, 0, 512, 192);
  grad.addColorStop(0, '#2B241D');
  grad.addColorStop(0.5, '#3A3025');
  grad.addColorStop(1, '#221C16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);

  // Fine gold border
  ctx.strokeStyle = '#B89762';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 172);

  // Engraved Typography
  ctx.fillStyle = '#D6BC8D';
  ctx.font = '500 18px "IBM Plex Mono", monospace';
  ctx.fillText(artwork.accessionNumber, 28, 46);

  ctx.fillStyle = '#F7F1E5';
  ctx.font = '600 31px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(artwork.title.slice(0, 28), 28, 96);

  ctx.fillStyle = '#D4C7B2';
  ctx.font = '400 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${artwork.mediumLabel} · ${artwork.year}`, 28, 138);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(18, 14, 10, 0.55)');
  grad.addColorStop(0.55, 'rgba(18, 14, 10, 0.22)');
  grad.addColorStop(1, 'rgba(18, 14, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return new THREE.CanvasTexture(canvas);
}
