import * as THREE from 'three';
import { WeaponId } from './types';
import { getSkinMaterial, WeaponSkinId } from './weaponSkins';

let cachedBrushedTex: THREE.CanvasTexture | null = null;
let cachedStippleTex: THREE.CanvasTexture | null = null;
let cachedCarbonTex: THREE.CanvasTexture | null = null;

function getGunTextures() {
  if (typeof document === 'undefined') return { brushed: null, stipple: null, carbon: null };
  if (!cachedBrushedTex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const shade = 110 + Math.floor(Math.random() * 40);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, 256, 1);
    }
    cachedBrushedTex = new THREE.CanvasTexture(c);
    cachedBrushedTex.wrapS = cachedBrushedTex.wrapT = THREE.RepeatWrapping;
  }
  if (!cachedStippleTex) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#404040';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 4) {
      for (let x = 0; x < 128; x += 4) {
        const s = 90 + Math.floor(Math.random() * 110);
        ctx.fillStyle = `rgb(${s},${s},${s})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    cachedStippleTex = new THREE.CanvasTexture(c);
    cachedStippleTex.wrapS = cachedStippleTex.wrapT = THREE.RepeatWrapping;
    cachedStippleTex.repeat.set(3, 3);
  }
  if (!cachedCarbonTex) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 8) {
      for (let x = 0; x < 128; x += 8) {
        ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#2b3648' : '#111827';
        ctx.fillRect(x, y, 8, 8);
      }
    }
    cachedCarbonTex = new THREE.CanvasTexture(c);
    cachedCarbonTex.wrapS = cachedCarbonTex.wrapT = THREE.RepeatWrapping;
    cachedCarbonTex.repeat.set(2, 2);
  }
  return { brushed: cachedBrushedTex, stipple: cachedStippleTex, carbon: cachedCarbonTex };
}

function makeExtrudedSideProfile(
  points: [number, number][],
  thickness: number,
  bevelSize = 0.005,
  mat: THREE.Material
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.rotateY(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeLatheBarrel(
  profile: [number, number][],
  mat: THREE.Material,
  segments = 18
): THREE.Mesh {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

function addPicatinnyRail(
  parent: THREE.Group,
  startZ: number,
  endZ: number,
  y: number,
  width: number,
  mat: THREE.Material
): void {
  const len = Math.abs(endZ - startZ);
  const midZ = (startZ + endZ) / 2;
  const base = new THREE.Mesh(new THREE.BoxGeometry(width, 0.008, len), mat);
  base.position.set(0, y, midZ);
  parent.add(base);

  const step = 0.022;
  const count = Math.floor(len / step);
  for (let i = 0; i < count; i++) {
    const z = Math.min(startZ, endZ) + step * (i + 0.5);
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(width * 1.05, 0.006, 0.011), mat);
    tooth.position.set(0, y + 0.006, z);
    parent.add(tooth);
  }
}

function addTacticalFlashlightModule(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  bodyMat: THREE.Material
): THREE.MeshBasicMaterial {
  const mod = new THREE.Group();
  mod.position.set(x, y, z);

  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.09, 12), bodyMat);
  tube.rotation.x = Math.PI / 2;
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.013, 0.028, 12), bodyMat);
  head.rotation.x = Math.PI / 2;
  head.position.z = -0.052;

  const lensMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.013, 12), lensMat);
  lens.rotation.y = Math.PI;
  lens.position.z = -0.067;

  mod.add(tube, head, lens);
  parent.add(mod);
  return lensMat;
}

export function buildRealisticWeaponMesh(
  weaponId: WeaponId,
  skinId: WeaponSkinId = 'asiimov'
): {
  group: THREE.Group;
  slidePart: THREE.Object3D | null;
  flashlightLensMat: THREE.MeshBasicMaterial | null;
} {
  const g = new THREE.Group();
  let slidePart: THREE.Object3D | null = null;
  let flashlightLensMat: THREE.MeshBasicMaterial | null = null;

  const tex = getGunTextures();
  const skinMat = getSkinMaterial(skinId);

  const gunmetal = new THREE.MeshStandardMaterial({
    color: 0x1e2530,
    roughness: 0.28,
    metalness: 0.88,
    bumpMap: tex.brushed,
    bumpScale: 0.004,
  });
  const brushedSteel = new THREE.MeshStandardMaterial({
    color: 0x828e9e,
    roughness: 0.22,
    metalness: 0.94,
    bumpMap: tex.brushed,
    bumpScale: 0.003,
  });
  const titanium = new THREE.MeshStandardMaterial({
    color: 0xd1dae6,
    roughness: 0.16,
    metalness: 0.96,
  });
  const polymer = new THREE.MeshStandardMaterial({
    color: 0x121821,
    roughness: 0.62,
    metalness: 0.18,
    bumpMap: tex.stipple,
    bumpScale: 0.008,
  });
  const carbon = new THREE.MeshStandardMaterial({
    map: tex.carbon,
    color: 0xffffff,
    roughness: 0.36,
    metalness: 0.42,
  });
  const walnut = new THREE.MeshStandardMaterial({
    color: 0x7c4318,
    roughness: 0.56,
    metalness: 0.06,
    bumpMap: tex.brushed,
    bumpScale: 0.006,
  });
  const oliveChassis = new THREE.MeshStandardMaterial({
    color: 0x2f4b32,
    roughness: 0.46,
    metalness: 0.24,
    bumpMap: tex.stipple,
    bumpScale: 0.005,
  });
  const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const amberGlow = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const redGlow = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    roughness: 0.08,
    metalness: 0.9,
    transparent: true,
    opacity: 0.65,
  });

  if (weaponId === 'm249') {
    // Heavy belt-fed M249 SAW light machine gun
    const stock = makeExtrudedSideProfile(
      [
        [-0.36, -0.055],
        [-0.08, -0.015],
        [-0.08, 0.068],
        [-0.36, 0.058],
      ],
      0.044,
      0.005,
      polymer
    );
    const receiver = makeExtrudedSideProfile(
      [
        [-0.08, -0.025],
        [0.24, -0.025],
        [0.24, 0.085],
        [-0.08, 0.085],
      ],
      0.066,
      0.005,
      gunmetal
    );
    addPicatinnyRail(g, -0.04, 0.22, 0.09, 0.032, brushedSteel);

    // Top carry handle
    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.16, 8), polymer);
    handleBar.rotation.x = Math.PI / 2;
    handleBar.position.set(0.026, 0.118, -0.18);
    g.add(handleBar);

    // Perforated cooling shroud + long heavy barrel
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.068, 0.34), gunmetal);
    shroud.position.set(0, 0.038, -0.4);
    for (let i = 0; i < 4; i++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.016, 0.032), amberGlow);
      vent.position.set(0, 0.042, -0.29 - i * 0.072);
      g.add(vent);
    }
    const barrel = makeLatheBarrel(
      [
        [0.018, 0.56],
        [0.016, 0.84],
        [0.025, 0.86],
        [0.025, 0.92],
        [0.013, 0.93],
      ],
      brushedSteel,
      16
    );
    barrel.position.set(0, 0.038, 0);

    // Large 100-round box ammo drum underneath
    const boxDrum = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.14), oliveChassis);
    boxDrum.position.set(-0.025, -0.105, -0.14);
    const ammoBelt = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.06, 0.08), titanium);
    ammoBelt.position.set(-0.045, 0.01, -0.12);

    const grip = makeExtrudedSideProfile(
      [
        [-0.08, -0.022],
        [-0.025, -0.022],
        [-0.06, -0.145],
        [-0.115, -0.135],
      ],
      0.034,
      0.004,
      polymer
    );

    // Folded bipod legs
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 8), brushedSteel);
      leg.rotation.x = Math.PI / 2;
      leg.position.set(side * 0.034, -0.008, -0.52);
      g.add(leg);
    }

    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.05), titanium);
    bolt.position.set(0.042, 0.055, -0.08);
    slidePart = bolt;
    flashlightLensMat = addTacticalFlashlightModule(g, 0.042, 0.03, -0.44, gunmetal);

    g.add(stock, receiver, shroud, barrel, boxDrum, ammoBelt, grip, bolt);
    return { group: g, slidePart, flashlightLensMat };
  }

  if (weaponId === 'laser') {
    // Futuristic Pulse Laser X-9 plasma beam rifle
    const stock = makeExtrudedSideProfile(
      [
        [-0.32, -0.042],
        [-0.06, -0.01],
        [-0.06, 0.064],
        [-0.32, 0.048],
      ],
      0.038,
      0.005,
      carbon
    );
    const body = makeExtrudedSideProfile(
      [
        [-0.06, -0.02],
        [0.36, -0.018],
        [0.42, 0.018],
        [0.36, 0.078],
        [-0.06, 0.078],
      ],
      0.052,
      0.006,
      skinMat ?? titanium
    );

    // Glowing plasma core cylinder visible inside open frame
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.36, 14), cyanGlow);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.036, -0.22);

    // Twin magnetic accelerator rails + glowing emitter rings
    for (const yOff of [0.068, 0.004]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.016, 0.42), gunmetal);
      rail.position.set(0, yOff, -0.52);
      g.add(rail);
    }
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.005, 8, 18), cyanGlow);
      ring.position.set(0, 0.036, -0.44 - i * 0.11);
      g.add(ring);
    }

    // Energy cell magazine
    const cell = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.125, 0.068), polymer);
    cell.position.set(0, -0.075, -0.14);
    const cellGlow = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.08, 0.022), cyanGlow);
    cellGlow.position.set(0, -0.075, -0.14);

    const grip = makeExtrudedSideProfile(
      [
        [-0.065, -0.018],
        [-0.012, -0.018],
        [-0.048, -0.135],
        [-0.1, -0.125],
      ],
      0.032,
      0.004,
      polymer
    );

    // Holographic micro optic
    const opticFrame = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.042, 0.08), polymer);
    opticFrame.position.set(0, 0.1, -0.06);
    const opticGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.026), lensMat);
    opticGlass.position.set(0, 0.104, -0.02);

    flashlightLensMat = addTacticalFlashlightModule(g, 0.038, 0.028, -0.38, gunmetal);
    g.add(stock, body, core, cell, cellGlow, grip, opticFrame, opticGlass);
    return { group: g, slidePart, flashlightLensMat };
  }

  if (weaponId === 'knife') {
    const handle = makeExtrudedSideProfile(
      [
        [-0.08, -0.015],
        [0.06, -0.018],
        [0.08, 0.015],
        [-0.06, 0.02],
        [-0.09, 0.005],
      ],
      0.018,
      0.005,
      carbon
    );
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0065, 10, 22), brushedSteel);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(0, -0.002, 0.105);

    const blade = makeExtrudedSideProfile(
      [
        [0.06, 0.018],
        [0.14, 0.024],
        [0.24, 0.004],
        [0.31, -0.032],
        [0.25, -0.03],
        [0.16, -0.014],
        [0.06, -0.012],
      ],
      0.006,
      0.0025,
      skinMat
    );
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.007, 0.12), gunmetal);
    fuller.position.set(0, 0.008, -0.14);
    const edge = makeExtrudedSideProfile(
      [
        [0.07, -0.011],
        [0.16, -0.014],
        [0.25, -0.03],
        [0.31, -0.032],
        [0.245, -0.025],
        [0.155, -0.009],
        [0.07, -0.008],
      ],
      0.007,
      0.001,
      cyanGlow
    );
    g.add(handle, ring, blade, fuller, edge);
    return { group: g, slidePart: null, flashlightLensMat: null };
  }

  if (weaponId === 'flash' || weaponId === 'smoke' || weaponId === 'he') {
    const isFlash = weaponId === 'flash';
    const isHe = weaponId === 'he';
    const body = isHe
      ? makeLatheBarrel(
          [
            [0.002, -0.065],
            [0.042, -0.052],
            [0.058, -0.02],
            [0.06, 0.015],
            [0.048, 0.048],
            [0.026, 0.062],
            [0.022, 0.08],
          ],
          oliveChassis,
          18
        )
      : makeLatheBarrel(
          [
            [0.002, -0.08],
            [0.046, -0.076],
            [0.048, -0.06],
            [0.048, 0.058],
            [0.036, 0.075],
            [0.024, 0.092],
          ],
          new THREE.MeshStandardMaterial({
            color: isFlash ? 0xdbeafe : 0x334155,
            roughness: 0.28,
            metalness: 0.72,
          }),
          18
        );
    body.rotation.x = Math.PI / 2;

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(isHe ? 0.061 : 0.049, isHe ? 0.061 : 0.049, 0.024, 18),
      isFlash ? cyanGlow : isHe ? redGlow : new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    band.position.y = isHe ? 0.0 : 0.01;
    const spoon = makeExtrudedSideProfile(
      [
        [0.015, 0.088],
        [0.052, 0.072],
        [0.062, 0.02],
        [0.058, -0.05],
        [0.048, -0.048],
        [0.052, 0.018],
        [0.044, 0.064],
        [0.015, 0.076],
      ],
      0.016,
      0.002,
      brushedSteel
    );
    const pinRing = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0045, 8, 16), titanium);
    pinRing.position.set(0.028, 0.088, 0);
    g.add(body, band, spoon, pinRing);
    return { group: g, slidePart: null, flashlightLensMat: null };
  }

  if (weaponId === 'usp' || weaponId === 'glock' || weaponId === 'deagle') {
    const isDeagle = weaponId === 'deagle';
    const scale = isDeagle ? 1.24 : 1.0;

    const frame = makeExtrudedSideProfile(
      [
        [-0.08, -0.105],
        [-0.035, -0.102],
        [-0.005, 0.0],
        [0.145, 0.0],
        [0.16, 0.022],
        [-0.04, 0.022],
        [-0.06, -0.005],
      ],
      0.034 * scale,
      0.004,
      polymer
    );
    frame.scale.setScalar(scale);

    const slide = makeExtrudedSideProfile(
      isDeagle
        ? [
            [-0.06, 0.022],
            [0.19, 0.022],
            [0.2, 0.052],
            [0.17, 0.072],
            [-0.055, 0.072],
          ]
        : [
            [-0.055, 0.022],
            [0.162, 0.022],
            [0.168, 0.044],
            [0.155, 0.06],
            [-0.052, 0.06],
          ],
      0.038 * scale,
      0.005,
      skinMat
    );
    slide.scale.setScalar(scale);
    slidePart = slide;

    // Slide serrations & ejection port
    const eject = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.016, 0.052 * scale), brushedSteel);
    eject.position.set(0.018 * scale, 0.048 * scale, -0.06 * scale);
    slide.add(eject);
    const rearGlow = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, 0.008), cyanGlow);
    rearGlow.position.set(0, 0.066 * scale, 0.046 * scale);
    slide.add(rearGlow);

    // Hammer & Trigger
    const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.022, 0.008), brushedSteel);
    trigger.position.set(0, -0.018 * scale, -0.028 * scale);
    trigger.rotation.x = 0.25;
    g.add(trigger);

    if (weaponId === 'usp') {
      const sup = makeLatheBarrel(
        [
          [0.018, 0.14],
          [0.022, 0.16],
          [0.021, 0.34],
          [0.014, 0.355],
        ],
        carbon,
        18
      );
      sup.position.set(0, 0.04, 0);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.003, 6, 16), cyanGlow);
      collar.position.set(0, 0.04, -0.17);
      g.add(sup, collar);
    } else {
      const barrel = makeLatheBarrel(
        [
          [0.012 * scale, 0.14 * scale],
          [0.015 * scale, 0.2 * scale],
          [0.01 * scale, 0.205 * scale],
        ],
        brushedSteel,
        16
      );
      barrel.position.set(0, 0.042 * scale, 0);
      g.add(barrel);
    }

    const guard = makeExtrudedSideProfile(
      [
        [0.0, -0.005],
        [0.055, -0.005],
        [0.058, -0.036],
        [0.008, -0.036],
        [0.01, -0.03],
        [0.05, -0.03],
        [0.048, -0.012],
        [0.0, -0.012],
      ],
      0.014,
      0.002,
      polymer
    );
    guard.scale.setScalar(scale);

    // Under-rail tactical flashlight module
    flashlightLensMat = addTacticalFlashlightModule(g, 0, -0.008 * scale, -0.12 * scale, gunmetal);

    g.add(frame, slide, guard);
    return { group: g, slidePart, flashlightLensMat };
  }

  if (weaponId === 'mp9') {
    const body = makeExtrudedSideProfile(
      [
        [-0.08, -0.01],
        [0.24, -0.01],
        [0.26, 0.02],
        [0.24, 0.085],
        [-0.075, 0.085],
        [-0.095, 0.04],
      ],
      0.048,
      0.006,
      skinMat
    );
    addPicatinnyRail(g, -0.22, 0.06, 0.088, 0.034, brushedSteel);

    const grip = makeExtrudedSideProfile(
      [
        [-0.03, -0.01],
        [0.025, -0.01],
        [0.0, -0.135],
        [-0.048, -0.13],
      ],
      0.034,
      0.004,
      polymer
    );
    const mag = makeExtrudedSideProfile(
      [
        [-0.02, -0.05],
        [0.018, -0.05],
        [0.01, -0.23],
        [-0.028, -0.228],
      ],
      0.028,
      0.003,
      carbon
    );
    const foregrip = makeExtrudedSideProfile(
      [
        [0.16, -0.01],
        [0.195, -0.01],
        [0.188, -0.11],
        [0.155, -0.105],
      ],
      0.028,
      0.004,
      polymer
    );
    const barrel = makeLatheBarrel(
      [
        [0.016, 0.24],
        [0.022, 0.26],
        [0.022, 0.42],
        [0.012, 0.435],
      ],
      brushedSteel,
      18
    );
    barrel.position.set(0, 0.045, 0);

    const optic = makeLatheBarrel(
      [
        [0.022, 0.03],
        [0.024, 0.04],
        [0.024, 0.11],
        [0.022, 0.12],
      ],
      polymer,
      18
    );
    optic.position.set(0, 0.116, 0);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.019, 14), lensMat);
    lens.position.set(0, 0.116, -0.032);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 6, 6), cyanGlow);
    dot.position.set(0, 0.116, -0.031);

    const bolt = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.032, 4, 8), titanium);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(-0.036, 0.055, -0.05);
    slidePart = bolt;

    flashlightLensMat = addTacticalFlashlightModule(g, 0.036, 0.035, -0.18, polymer);

    g.add(body, grip, mag, foregrip, barrel, optic, lens, dot, bolt);
    return { group: g, slidePart, flashlightLensMat };
  }

  if (weaponId === 'awp') {
    const chassis = makeExtrudedSideProfile(
      [
        [-0.36, -0.055],
        [-0.22, -0.04],
        [-0.12, -0.025],
        [-0.08, -0.115],
        [-0.02, -0.11],
        [0.02, -0.02],
        [0.34, -0.012],
        [0.36, 0.022],
        [0.24, 0.068],
        [-0.06, 0.068],
        [-0.14, 0.052],
        [-0.28, 0.078],
        [-0.36, 0.052],
      ],
      0.048,
      0.007,
      skinMat
    );
    addPicatinnyRail(g, -0.22, 0.08, 0.072, 0.032, brushedSteel);

    const barrel = makeLatheBarrel(
      [
        [0.02, 0.34],
        [0.018, 0.65],
        [0.015, 0.88],
        [0.026, 0.9],
        [0.028, 0.98],
        [0.014, 0.99],
      ],
      gunmetal,
      20
    );
    barrel.position.set(0, 0.044, 0);

    const scope = makeLatheBarrel(
      [
        [0.032, -0.06],
        [0.024, 0.02],
        [0.022, 0.12],
        [0.038, 0.2],
        [0.04, 0.28],
        [0.036, 0.285],
      ],
      polymer,
      22
    );
    scope.position.set(0, 0.125, 0);
    // Scope elevation & windage turrets
    const elevTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.022, 12), brushedSteel);
    elevTurret.position.set(0, 0.155, -0.08);
    const windTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.022, 12), brushedSteel);
    windTurret.rotation.z = Math.PI / 2;
    windTurret.position.set(0.03, 0.125, -0.08);

    const scopeRing1 = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.022, 16), brushedSteel);
    scopeRing1.rotation.x = Math.PI / 2;
    scopeRing1.position.set(0, 0.125, -0.04);
    const scopeRing2 = scopeRing1.clone();
    scopeRing2.position.set(0, 0.125, -0.15);
    const frontLens = new THREE.Mesh(new THREE.CircleGeometry(0.033, 18), lensMat);
    frontLens.rotation.y = Math.PI;
    frontLens.position.set(0, 0.125, -0.286);

    const boltHandle = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.065, 4, 8), titanium);
    boltHandle.rotation.z = Math.PI / 2.2;
    boltHandle.position.set(0.048, 0.046, -0.05);
    slidePart = boltHandle;

    flashlightLensMat = addTacticalFlashlightModule(g, 0.036, 0.028, -0.28, gunmetal);

    g.add(chassis, barrel, scope, elevTurret, windTurret, scopeRing1, scopeRing2, frontLens, boltHandle);
    return { group: g, slidePart, flashlightLensMat };
  }

  // AK-47 & M4A4 (Counter-Strike grade detailed rifles)
  const isAK = weaponId === 'ak47';
  const stockMat = isAK ? walnut : carbon;
  const accentMat = isAK ? amberGlow : cyanGlow;

  const stock = makeExtrudedSideProfile(
    isAK
      ? [
          [-0.36, -0.065],
          [-0.14, -0.018],
          [-0.12, 0.046],
          [-0.35, 0.032],
        ]
      : [
          [-0.35, -0.052],
          [-0.22, -0.042],
          [-0.18, 0.0],
          [-0.12, 0.0],
          [-0.12, 0.06],
          [-0.34, 0.058],
        ],
    0.04,
    0.006,
    stockMat
  );

  const receiver = makeExtrudedSideProfile(
    [
      [-0.12, -0.015],
      [0.24, -0.015],
      [0.26, 0.012],
      [0.24, 0.078],
      [-0.1, 0.078],
      [-0.125, 0.05],
    ],
    0.048,
    0.006,
    skinMat
  );
  addPicatinnyRail(g, -0.44, 0.1, 0.08, 0.034, brushedSteel);

  // Ejection port & fire selector switch
  const ejectPort = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.022, 0.085), brushedSteel);
  ejectPort.position.set(0.027, 0.046, -0.08);
  const selector = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.01, 0.042), titanium);
  selector.position.set(-0.028, 0.025, 0.03);
  selector.rotation.x = 0.28;

  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.026, 0.009), brushedSteel);
  trigger.position.set(0, -0.025, 0.025);
  trigger.rotation.x = 0.24;

  const handguard = makeExtrudedSideProfile(
    [
      [0.23, -0.008],
      [0.49, 0.002],
      [0.5, 0.058],
      [0.23, 0.068],
    ],
    0.046,
    0.006,
    isAK ? walnut : skinMat
  );

  const grip = makeExtrudedSideProfile(
    [
      [-0.08, -0.015],
      [-0.02, -0.015],
      [-0.055, -0.14],
      [-0.105, -0.132],
    ],
    0.034,
    0.005,
    isAK ? walnut : polymer
  );

  const mag = makeExtrudedSideProfile(
    isAK
      ? [
          [0.04, -0.015],
          [0.115, -0.015],
          [0.155, -0.135],
          [0.195, -0.215],
          [0.125, -0.225],
          [0.082, -0.135],
        ]
      : [
          [0.05, -0.015],
          [0.118, -0.015],
          [0.145, -0.185],
          [0.076, -0.19],
        ],
    0.03,
    0.004,
    isAK ? gunmetal : polymer
  );
  // Mag ribs
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.008, 0.06), brushedSteel);
    rib.position.set(0, -0.06 - i * 0.042, -0.095 - (isAK ? i * 0.016 : 0));
    g.add(rib);
  }

  // Barrel + Gas tube
  const barrel = makeLatheBarrel(
    [
      [0.016, 0.48],
      [0.014, 0.72],
      [0.023, 0.74],
      [0.023, 0.8],
      [0.012, 0.81],
    ],
    brushedSteel,
    18
  );
  barrel.position.set(0, 0.038, 0);
  const gasTube = makeLatheBarrel(
    [
      [0.009, 0.24],
      [0.009, 0.56],
    ],
    gunmetal,
    12
  );
  gasTube.position.set(0, 0.064, 0);

  // Holographic sight
  const optic = makeExtrudedSideProfile(
    [
      [0.01, 0.082],
      [0.12, 0.082],
      [0.115, 0.142],
      [0.02, 0.142],
    ],
    0.042,
    0.004,
    polymer
  );
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.034), lensMat);
  glass.position.set(0, 0.114, -0.025);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 6), accentMat);
  dot.position.set(0, 0.114, -0.024);

  const bolt = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.036, 4, 8), titanium);
  bolt.rotation.z = Math.PI / 2;
  bolt.position.set(0.038, 0.05, -0.1);
  slidePart = bolt;

  // Side-mounted tactical flashlight module
  flashlightLensMat = addTacticalFlashlightModule(g, 0.038, 0.032, -0.38, gunmetal);

  g.add(stock, receiver, ejectPort, selector, trigger, handguard, grip, mag, barrel, gasTube, optic, glass, dot, bolt);
  return { group: g, slidePart, flashlightLensMat };
}
