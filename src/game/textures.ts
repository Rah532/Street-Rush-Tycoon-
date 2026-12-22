import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

function canvas(size: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const el = document.createElement('canvas');
  el.width = size;
  el.height = size;
  const ctx = el.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable for textures');
  return { canvas: el, ctx };
}

function finish(el: HTMLCanvasElement, repeatX: number, repeatY: number): CanvasTexture {
  const tex = new CanvasTexture(el);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  return tex;
}

export function makeAsphaltTexture(): CanvasTexture {
  const { canvas: el, ctx } = canvas(64);
  ctx.fillStyle = '#4a5160';
  ctx.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 220; i += 1) {
    const shade = 58 + ((i * 17) % 36);
    ctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 10})`;
    ctx.fillRect((i * 13) % 64, (i * 29) % 64, 1 + (i % 2), 1);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let y = 0; y < 64; y += 8) ctx.fillRect(0, y, 64, 1);
  return finish(el, 6, 28);
}

export function makeSidewalkTexture(): CanvasTexture {
  const { canvas: el, ctx } = canvas(64);
  ctx.fillStyle = '#d9c7a2';
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = 'rgba(120, 92, 58, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 64; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 64);
    ctx.moveTo(0, i);
    ctx.lineTo(64, i);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(2, 2, 12, 12);
  return finish(el, 3, 24);
}

export function makeCurbTexture(): CanvasTexture {
  const { canvas: el, ctx } = canvas(32);
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#fff4d6' : '#ff6b35';
    ctx.fillRect(0, i * 8, 32, 8);
  }
  return finish(el, 1, 36);
}

export function makeBuildingTexture(wall: string, windowColor: string, night: boolean): CanvasTexture {
  const { canvas: el, ctx } = canvas(64);
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 0, 64, 4);
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      ctx.fillStyle = night ? windowColor : '#fff8e7';
      ctx.globalAlpha = night ? 0.95 : 0.82;
      ctx.fillRect(8 + col * 18, 10 + row * 13, 10, 8);
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(16,32,40,0.28)';
      ctx.fillRect(8 + col * 18, 16 + row * 13, 10, 2);
    }
  }
  return finish(el, 1, 1);
}

export function makeLaneTexture(): CanvasTexture {
  const { canvas: el, ctx } = canvas(32);
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#fff8e7';
  ctx.fillRect(10, 2, 12, 28);
  return finish(el, 1, 1);
}
