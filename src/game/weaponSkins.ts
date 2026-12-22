import * as THREE from 'three';

export type WeaponSkinId =
  | 'asiimov'
  | 'hyper_neon'
  | 'fade'
  | 'crimson_web'
  | 'gold_arabesque'
  | 'tactical_carbon';

export interface WeaponSkinMeta {
  id: WeaponSkinId;
  name: string;
  rarity: string;
  swatch: string;
}

export const WEAPON_SKIN_LIST: WeaponSkinMeta[] = [
  {
    id: 'asiimov',
    name: 'Asiimov',
    rarity: 'Covert',
    swatch: 'linear-gradient(135deg, #f8fafc 0%, #f8fafc 45%, #f97316 45%, #f97316 74%, #1e293b 74%)',
  },
  {
    id: 'hyper_neon',
    name: 'Hyper Neon',
    rarity: 'Covert',
    swatch: 'linear-gradient(135deg, #22d3ee 0%, #6366f1 50%, #ec4899 100%)',
  },
  {
    id: 'fade',
    name: 'Fade',
    rarity: 'Classified',
    swatch: 'linear-gradient(135deg, #e2e8f0 0%, #f59e0b 38%, #ec4899 72%, #7c3aed 100%)',
  },
  {
    id: 'crimson_web',
    name: 'Crimson Web',
    rarity: 'Covert',
    swatch: 'linear-gradient(135deg, #dc2626 0%, #991b1b 60%, #111827 100%)',
  },
  {
    id: 'gold_arabesque',
    name: 'Gold Arabesque',
    rarity: 'Contraband',
    swatch: 'linear-gradient(135deg, #fef08a 0%, #eab308 52%, #713f12 100%)',
  },
  {
    id: 'tactical_carbon',
    name: 'Cyber Carbon',
    rarity: 'Restricted',
    swatch: 'linear-gradient(135deg, #334155 0%, #0f172a 65%, #22d3ee 100%)',
  },
];

const textureCache = new Map<WeaponSkinId, THREE.CanvasTexture>();
const materialCache = new Map<WeaponSkinId, THREE.MeshStandardMaterial>();

function generateSkinTexture(skinId: WeaponSkinId): THREE.CanvasTexture {
  const cached = textureCache.get(skinId);
  if (cached) return cached;

  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  if (skinId === 'asiimov') {
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, w, h);
    // Bold safety-orange geometric racing stripes
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(220, 0);
    ctx.lineTo(140, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(310, 0);
    ctx.lineTo(390, 0);
    ctx.lineTo(330, h);
    ctx.lineTo(250, h);
    ctx.closePath();
    ctx.fill();

    // Crisp charcoal technical cutouts
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, h - 42, w, 42);
    ctx.beginPath();
    ctx.moveTo(190, 0);
    ctx.lineTo(228, 0);
    ctx.lineTo(148, h);
    ctx.lineTo(110, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(420, 34, 62, 16);
    ctx.fillRect(420, 62, 40, 8);
  } else if (skinId === 'hyper_neon') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0891b2');
    grad.addColorStop(0.35, '#4f46e5');
    grad.addColorStop(0.7, '#c026d3');
    grad.addColorStop(1, '#f43f5e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Dynamic cyber speed-slashes
    ctx.globalAlpha = 0.55;
    for (let i = -2; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#22d3ee' : '#fef08a';
      ctx.beginPath();
      ctx.moveTo(i * 58, 0);
      ctx.lineTo(i * 58 + 20, 0);
      ctx.lineTo(i * 58 - 70, h);
      ctx.lineTo(i * 58 - 90, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(12, 18, w - 24, h - 36);
  } else if (skinId === 'fade') {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#cbd5e1');
    grad.addColorStop(0.28, '#facc15');
    grad.addColorStop(0.58, '#ec4899');
    grad.addColorStop(0.84, '#7c3aed');
    grad.addColorStop(1, '#312e81');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Subtle anodized sheen bands
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 2);
    }
  } else if (skinId === 'crimson_web') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#dc2626');
    grad.addColorStop(0.5, '#b91c1c');
    grad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Sharp black spider-web geometry
    ctx.strokeStyle = '#0a0a0a';
    ctx.lineWidth = 4;
    const hubs = [
      [130, 128],
      [380, 96],
    ];
    for (const [cx, cy] of hubs) {
      for (let a = 0; a < 10; a++) {
        const ang = (a / 10) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * 260, cy + Math.sin(ang) * 260);
        ctx.stroke();
      }
      for (let r = 34; r <= 170; r += 34) {
        ctx.beginPath();
        for (let a = 0; a <= 10; a++) {
          const ang = (a / 10) * Math.PI * 2;
          const x = cx + Math.cos(ang) * r;
          const y = cy + Math.sin(ang) * r;
          if (a === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
  } else if (skinId === 'gold_arabesque') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#fde047');
    grad.addColorStop(0.45, '#eab308');
    grad.addColorStop(0.75, '#ca8a04');
    grad.addColorStop(1, '#a16207');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Engraved dark filigree bands
    ctx.strokeStyle = '#422006';
    ctx.lineWidth = 4;
    for (let x = 24; x < w; x += 64) {
      ctx.beginPath();
      ctx.arc(x, h / 2, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 32, h / 2, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#422006';
    ctx.fillRect(0, 20, w, 10);
    ctx.fillRect(0, h - 30, w, 10);
  } else {
    // tactical_carbon
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = ((x + y) / 16) % 2 === 0 ? '#334155' : '#0f172a';
        ctx.fillRect(x, y, 16, 16);
      }
    }
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(0, h - 22, w, 6);
    ctx.fillRect(36, 48, 120, 6);
    ctx.fillRect(320, 120, 140, 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(1.5, 1.5);
  textureCache.set(skinId, tex);
  return tex;
}

export function getSkinMaterial(skinId: WeaponSkinId): THREE.MeshStandardMaterial {
  const existing = materialCache.get(skinId);
  if (existing) return existing;

  const map = generateSkinTexture(skinId);
  let metalness = 0.6;
  let roughness = 0.34;
  let emissive = 0x000000;
  let emissiveIntensity = 0;

  switch (skinId) {
    case 'fade':
      metalness = 0.92;
      roughness = 0.16;
      break;
    case 'gold_arabesque':
      metalness = 0.95;
      roughness = 0.18;
      break;
    case 'hyper_neon':
      metalness = 0.55;
      roughness = 0.24;
      emissive = 0x1e1b4b;
      emissiveIntensity = 0.32;
      break;
    case 'asiimov':
      metalness = 0.28;
      roughness = 0.38;
      break;
    case 'crimson_web':
      metalness = 0.62;
      roughness = 0.26;
      break;
    case 'tactical_carbon':
      metalness = 0.58;
      roughness = 0.34;
      break;
  }

  const mat = new THREE.MeshStandardMaterial({
    map,
    color: 0xffffff,
    metalness,
    roughness,
    emissive,
    emissiveIntensity,
  });
  materialCache.set(skinId, mat);
  return mat;
}
