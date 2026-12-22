import * as THREE from 'three';

export interface ArticulatedHandOptions {
  isLeft: boolean;
  gripStyle: 'gun' | 'knife';
  gloveColor: number;
  accentColor: number;
  skinColor?: number;
}

interface FingerConfig {
  x: number;
  y: number;
  z: number;
  proxLen: number;
  midLen: number;
  distLen: number;
  radius: number;
  rotX: [number, number, number];
  rotZ: number;
  splayY: number;
}

function buildPhalanxChain(
  cfg: FingerConfig,
  gloveMat: THREE.Material,
  plateMat: THREE.Material,
  skinMat: THREE.Material
): THREE.Group {
  const root = new THREE.Group();
  root.position.set(cfg.x, cfg.y, cfg.z);
  root.rotation.y = cfg.splayY;
  root.rotation.z = cfg.rotZ;

  // Compact knuckle joint sphere (avoids bulky bulbous look)
  const mcp = new THREE.Mesh(new THREE.SphereGeometry(cfg.radius * 0.98, 10, 8), plateMat);
  root.add(mcp);

  // Proximal phalanx (gloved) — negative rotX curls finger DOWN toward palm around -Z!
  const p1 = new THREE.Group();
  p1.rotation.x = cfg.rotX[0];
  root.add(p1);
  const seg1 = new THREE.Mesh(
    new THREE.CapsuleGeometry(cfg.radius * 0.94, cfg.proxLen, 5, 8),
    gloveMat
  );
  seg1.rotation.x = Math.PI / 2;
  seg1.position.set(0, 0, -cfg.proxLen * 0.5 - cfg.radius * 0.15);
  p1.add(seg1);

  // PIP joint
  const p2 = new THREE.Group();
  p2.position.set(0, 0, -(cfg.proxLen + cfg.radius * 0.35));
  p2.rotation.x = cfg.rotX[1];
  p1.add(p2);
  const pip = new THREE.Mesh(new THREE.SphereGeometry(cfg.radius * 0.86, 8, 6), gloveMat);
  p2.add(pip);

  // Middle phalanx (gloved, gently tapered)
  const seg2 = new THREE.Mesh(
    new THREE.CapsuleGeometry(cfg.radius * 0.82, cfg.midLen, 5, 8),
    gloveMat
  );
  seg2.rotation.x = Math.PI / 2;
  seg2.position.set(0, 0, -cfg.midLen * 0.5 - cfg.radius * 0.12);
  p2.add(seg2);

  // DIP joint
  const p3 = new THREE.Group();
  p3.position.set(0, 0, -(cfg.midLen + cfg.radius * 0.28));
  p3.rotation.x = cfg.rotX[2];
  p2.add(p3);
  const dip = new THREE.Mesh(new THREE.SphereGeometry(cfg.radius * 0.76, 8, 6), skinMat);
  p3.add(dip);

  // Distal phalanx / fingertip (exposed skin for tactical fingerless glove look)
  const seg3 = new THREE.Mesh(
    new THREE.CapsuleGeometry(cfg.radius * 0.72, cfg.distLen, 5, 8),
    skinMat
  );
  seg3.rotation.x = Math.PI / 2;
  seg3.position.set(0, 0, -cfg.distLen * 0.5 - cfg.radius * 0.08);
  p3.add(seg3);

  return root;
}

/**
 * Builds an anatomically accurate 5-finger tactical gloved hand (Thumb + Index + Middle + Ring + Pinky).
 * Uses NEGATIVE X rotations so every finger curls naturally DOWNWARD around the weapon grip/handle.
 */
export function createArticulatedHand(opts: ArticulatedHandOptions): THREE.Group {
  const { isLeft, gripStyle, gloveColor, accentColor, skinColor = 0xd9ae89 } = opts;
  const hand = new THREE.Group();

  const gloveMat = new THREE.MeshStandardMaterial({
    color: gloveColor,
    roughness: 0.58,
    metalness: 0.16,
  });
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.34,
    metalness: 0.58,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: 0.56,
    metalness: 0.02,
  });
  const accentMat = new THREE.MeshBasicMaterial({ color: accentColor });

  // Sculpted beveled palm
  const palmShape = new THREE.Shape();
  palmShape.moveTo(-0.032, 0.038);
  palmShape.quadraticCurveTo(-0.04, 0.0, -0.036, -0.036);
  palmShape.lineTo(0.036, -0.038);
  palmShape.quadraticCurveTo(0.042, 0.0, 0.034, 0.038);
  palmShape.closePath();

  const palmGeo = new THREE.ExtrudeGeometry(palmShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  palmGeo.translate(0, 0, -0.012);
  palmGeo.rotateX(-Math.PI / 2);
  const palm = new THREE.Mesh(palmGeo, gloveMat);
  palm.castShadow = true;
  hand.add(palm);

  // Muscular thumb pad (thenar eminence)
  const thumbSide = isLeft ? 1 : -1;
  const thenar = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), gloveMat);
  thenar.scale.set(0.95, 0.68, 1.25);
  thenar.position.set(thumbSide * 0.028, -0.006, 0.008);
  hand.add(thenar);

  // Slim armored knuckle guard + subtle accent strip
  const knuckleGuard = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.056, 6, 10), plateMat);
  knuckleGuard.rotation.z = Math.PI / 2;
  knuckleGuard.position.set(0, 0.015, -0.028);
  hand.add(knuckleGuard);

  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.004, 0.007), accentMat);
  strip.position.set(0, 0.023, -0.028);
  hand.add(strip);

  // Wrist strap
  const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.018, 12), plateMat);
  strap.rotation.x = Math.PI / 2;
  strap.scale.set(1.1, 0.62, 1);
  strap.position.set(0, 0.0, 0.036);
  hand.add(strap);

  const mirror = isLeft ? -1 : 1;
  // NEGATIVE rotX curls fingers smoothly DOWNWARD around the grip/handle!
  const fingerConfigs: FingerConfig[] =
    gripStyle === 'gun'
      ? [
          // Index finger gently forward & curled onto trigger
          {
            x: mirror * -0.027,
            y: 0.002,
            z: -0.038,
            proxLen: 0.029,
            midLen: 0.02,
            distLen: 0.015,
            radius: 0.0072,
            rotX: [-0.18, -0.45, -0.35],
            rotZ: 0,
            splayY: mirror * -0.03,
          },
          // Middle finger wrapped cleanly downward around grip front
          {
            x: mirror * -0.009,
            y: 0.002,
            z: -0.04,
            proxLen: 0.032,
            midLen: 0.022,
            distLen: 0.016,
            radius: 0.0076,
            rotX: [-0.75, -1.05, -0.85],
            rotZ: 0,
            splayY: 0,
          },
          // Ring finger wrapped cleanly
          {
            x: mirror * 0.009,
            y: 0.001,
            z: -0.039,
            proxLen: 0.029,
            midLen: 0.02,
            distLen: 0.015,
            radius: 0.0072,
            rotX: [-0.82, -1.08, -0.85],
            rotZ: 0,
            splayY: mirror * 0.02,
          },
          // Pinky finger curled snugly at base
          {
            x: mirror * 0.027,
            y: -0.001,
            z: -0.036,
            proxLen: 0.023,
            midLen: 0.016,
            distLen: 0.013,
            radius: 0.0064,
            rotX: [-0.88, -1.1, -0.82],
            rotZ: 0,
            splayY: mirror * 0.04,
          },
        ]
      : [
          // Knife grip: all 4 fingers curl smoothly downward wrapping karambit handle
          {
            x: mirror * -0.027,
            y: 0.002,
            z: -0.038,
            proxLen: 0.029,
            midLen: 0.02,
            distLen: 0.015,
            radius: 0.0072,
            rotX: [-0.72, -1.05, -0.88],
            rotZ: 0,
            splayY: mirror * -0.03,
          },
          {
            x: mirror * -0.009,
            y: 0.002,
            z: -0.04,
            proxLen: 0.032,
            midLen: 0.022,
            distLen: 0.016,
            radius: 0.0076,
            rotX: [-0.78, -1.12, -0.92],
            rotZ: 0,
            splayY: 0,
          },
          {
            x: mirror * 0.009,
            y: 0.001,
            z: -0.039,
            proxLen: 0.029,
            midLen: 0.02,
            distLen: 0.015,
            radius: 0.0072,
            rotX: [-0.82, -1.12, -0.92],
            rotZ: 0,
            splayY: mirror * 0.02,
          },
          {
            x: mirror * 0.027,
            y: -0.001,
            z: -0.036,
            proxLen: 0.023,
            midLen: 0.016,
            distLen: 0.013,
            radius: 0.0064,
            rotX: [-0.88, -1.1, -0.88],
            rotZ: 0,
            splayY: mirror * 0.04,
          },
        ];

  for (const cfg of fingerConfigs) {
    hand.add(buildPhalanxChain(cfg, gloveMat, plateMat, skinMat));
  }

  // Opposable Thumb curled naturally along opposite side of frame/handle
  const thumbCfg: FingerConfig = {
    x: thumbSide * 0.039,
    y: -0.003,
    z: 0.002,
    proxLen: 0.024,
    midLen: 0.019,
    distLen: 0.014,
    radius: 0.0082,
    rotX: gripStyle === 'gun' ? [-0.25, -0.35, -0.2] : [-0.45, -0.58, -0.3],
    rotZ: thumbSide * 0.35,
    splayY: thumbSide * -0.45,
  };
  hand.add(buildPhalanxChain(thumbCfg, gloveMat, plateMat, skinMat));

  return hand;
}
