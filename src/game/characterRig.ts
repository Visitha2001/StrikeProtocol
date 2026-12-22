import * as THREE from 'three';
import { createArticulatedHand } from './handGeometry';
import { AnimState, HitZone, Team, WeaponId } from './types';
import { buildRealisticWeaponMesh } from './weaponGeometry';
import { WeaponSkinId } from './weaponSkins';

let cachedFabricTex: THREE.CanvasTexture | null = null;
function getFabricTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (!cachedFabricTex) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 4) {
      for (let x = 0; x < 128; x += 4) {
        const v = ((x + y) / 4) % 2 === 0 ? 155 : 95;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    cachedFabricTex = new THREE.CanvasTexture(c);
    cachedFabricTex.wrapS = cachedFabricTex.wrapT = THREE.RepeatWrapping;
    cachedFabricTex.repeat.set(3, 3);
  }
  return cachedFabricTex;
}

function tagHitbox(obj: THREE.Object3D, playerId: string, hitZone: HitZone): void {
  obj.userData = { playerId, hitZone };
  obj.castShadow = true;
  obj.receiveShadow = true;
}

function makeLatheLimb(
  profile: [number, number][],
  mat: THREE.Material,
  segments = 16
): THREE.Mesh {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y));
  const geo = new THREE.LatheGeometry(pts, segments);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export class CharacterRig {
  public readonly root: THREE.Group;
  public readonly hitboxMeshes: THREE.Mesh[] = [];
  public readonly playerId: string;
  public readonly team: Team;

  private readonly pelvis: THREE.Group;
  private readonly torso: THREE.Group;
  private readonly headGroup: THREE.Group;
  private readonly leftArmPivot: THREE.Group;
  private readonly rightArmPivot: THREE.Group;
  private readonly leftForearm: THREE.Group;
  private readonly rightForearm: THREE.Group;
  private readonly leftLegPivot: THREE.Group;
  private readonly rightLegPivot: THREE.Group;
  private readonly leftShin: THREE.Group;
  private readonly rightShin: THREE.Group;
  private readonly weaponMount: THREE.Group;
  private readonly bombPack: THREE.Mesh;
  private readonly nameSprite: THREE.Sprite;
  private readonly healthBarFill: THREE.Mesh;
  private readonly healthBarGroup: THREE.Group;

  private currentWeapon: WeaponId = 'knife';
  private currentSkin: WeaponSkinId = 'asiimov';
  private walkPhase = 0;
  private idleSeed = 0;
  private deathProgress = 0;
  private deathDir = 1;
  private recoilKick = 0;
  private hitFlinch = 0;
  private reloadPhase = 0;
  private meleeSlashTimer = 0;
  private meleeCombo = 0;
  private muzzleLight: THREE.PointLight;
  private muzzleFlashTimer = 0;

  constructor(playerId: string, name: string, team: Team, isLocal = false) {
    this.playerId = playerId;
    this.team = team;
    this.root = new THREE.Group();
    this.idleSeed = (playerId.charCodeAt(playerId.length - 1) || 1) * 1.7;
    this.deathDir = playerId.charCodeAt(playerId.length - 1) % 2 === 0 ? 1 : -1;

    const isCT = team === 'CT';
    const fabricTex = getFabricTexture();
    const accentColor = isCT ? 0x22d3ee : 0xf43f5e;

    const suitMat = new THREE.MeshStandardMaterial({
      color: isCT ? 0x1e304a : 0x3b2c25,
      roughness: 0.72,
      metalness: 0.12,
      bumpMap: fabricTex,
      bumpScale: 0.015,
    });
    const armorMat = new THREE.MeshStandardMaterial({
      color: isCT ? 0x111a28 : 0x221b18,
      roughness: 0.42,
      metalness: 0.52,
    });
    const plateMat = new THREE.MeshStandardMaterial({
      color: isCT ? 0x334155 : 0x473930,
      roughness: 0.34,
      metalness: 0.66,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.2,
      metalness: 0.3,
      emissive: accentColor,
      emissiveIntensity: 0.9,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xd9b08c,
      roughness: 0.56,
      metalness: 0.02,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x0b0f17,
      roughness: 0.48,
      metalness: 0.32,
    });

    // Pelvis (hip center y = 0.96)
    this.pelvis = new THREE.Group();
    this.pelvis.position.set(0, 0.96, 0);
    this.root.add(this.pelvis);

    const hipMesh = makeLatheLimb(
      [
        [0.145, -0.09],
        [0.195, -0.02],
        [0.185, 0.07],
        [0.155, 0.11],
      ],
      suitMat,
      18
    );
    hipMesh.scale.set(1.12, 1, 0.78);
    tagHitbox(hipMesh, playerId, 'body');
    this.pelvis.add(hipMesh);
    this.hitboxMeshes.push(hipMesh);

    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.028, 8, 20), armorMat);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.14, 0.82, 1);
    belt.position.set(0, 0.065, 0);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.044, 0.03), plateMat);
    buckle.position.set(0, 0.065, -0.156);
    this.pelvis.add(belt, buckle);

    // Sculpted Athletic Torso
    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.1, 0);
    this.pelvis.add(this.torso);

    const torsoMesh = makeLatheLimb(
      [
        [0.155, 0.0],
        [0.175, 0.12],
        [0.215, 0.28],
        [0.242, 0.44],
        [0.205, 0.54],
        [0.095, 0.57],
      ],
      suitMat,
      20
    );
    torsoMesh.scale.set(1.14, 1, 0.72);
    tagHitbox(torsoMesh, playerId, 'body');
    this.torso.add(torsoMesh);
    this.hitboxMeshes.push(torsoMesh);

    // Layered Counter-Strike Plate Carrier + Straps + Mag Pouches + Radio
    const chestPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.242, 0.19, 0.36, 18),
      armorMat
    );
    chestPlate.scale.set(1.14, 1, 0.82);
    chestPlate.position.set(0, 0.31, 0);
    tagHitbox(chestPlate, playerId, 'body');
    this.torso.add(chestPlate);
    this.hitboxMeshes.push(chestPlate);

    // Front 3 rifle magazine pouches
    for (let i = -1; i <= 1; i++) {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.135, 0.048), plateMat);
      pouch.position.set(i * 0.088, 0.21, -0.185);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.04, 0.05), armorMat);
      flap.position.set(i * 0.088, 0.255, -0.188);
      this.torso.add(pouch, flap);
    }

    // 3D shoulder straps & tactical comms radio
    for (const side of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.12, 0.26), plateMat);
      strap.position.set(side * 0.13, 0.51, 0);
      this.torso.add(strap);
    }
    const radio = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.036), plateMat);
    radio.position.set(-0.14, 0.39, -0.17);
    const rAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.16, 6), armorMat);
    rAnt.position.set(-0.14, 0.51, -0.17);
    this.torso.add(radio, rAnt);

    const chestBadge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.02), accentMat);
    chestBadge.position.set(0, 0.39, -0.195);
    this.torso.add(chestBadge);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.076, 0.12, 14), isCT ? skinMat : armorMat);
    neck.position.set(0, 0.57, 0);
    this.torso.add(neck);

    // Shoulder joints + curved pauldrons
    for (const side of [-1, 1]) {
      const shoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), plateMat);
      shoulderJoint.position.set(side * 0.275, 0.455, 0);
      this.torso.add(shoulderJoint);

      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
        armorMat
      );
      pauldron.position.set(side * 0.285, 0.46, 0);
      pauldron.rotation.z = side * -0.5;
      this.torso.add(pauldron);

      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.011, 6, 16), accentMat);
      trim.position.set(side * 0.315, 0.445, 0);
      trim.rotation.y = Math.PI / 2;
      this.torso.add(trim);
    }

    // Tactical backpack
    const backpack = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.16, 8, 14), plateMat);
    backpack.scale.set(1.25, 1, 0.48);
    backpack.position.set(0, 0.32, 0.19);
    this.torso.add(backpack);

    this.bombPack = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.2, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 0.9 })
    );
    this.bombPack.position.set(0, 0.32, 0.26);
    this.bombPack.visible = false;
    this.torso.add(this.bombPack);

    // Smooth Anatomical Head + Fast-Ops Ballistic Helmet
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.61, 0);
    this.torso.add(this.headGroup);

    const headMesh = makeLatheLimb(
      [
        [0.05, 0.0],
        [0.095, 0.05],
        [0.118, 0.12],
        [0.122, 0.2],
        [0.095, 0.26],
        [0.02, 0.285],
      ],
      isCT ? skinMat : armorMat,
      20
    );
    headMesh.scale.set(0.95, 1, 1.08);
    tagHitbox(headMesh, playerId, 'head');
    this.headGroup.add(headMesh);
    this.hitboxMeshes.push(headMesh);

    // Nose bridge / contour for realistic profile
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.045, 6), isCT ? skinMat : armorMat);
    nose.rotation.x = -Math.PI * 0.42;
    nose.position.set(0, 0.125, -0.13);
    this.headGroup.add(nose);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.144, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      armorMat
    );
    helmet.scale.set(1.0, 1.02, 1.12);
    helmet.position.set(0, 0.155, 0.006);
    tagHitbox(helmet, playerId, 'head');
    this.headGroup.add(helmet);
    this.hitboxMeshes.push(helmet);

    // Fast-Ops helmet side rails & rear counterweight
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.026, 0.14), plateMat);
      rail.position.set(side * 0.14, 0.175, 0.01);
      this.headGroup.add(rail);
    }
    const counter = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.036), plateMat);
    counter.position.set(0, 0.165, 0.15);
    this.headGroup.add(counter);

    if (isCT) {
      // Tactical ballistic glasses + NVG shroud mount
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.124, 0.052, 20, 1, true, Math.PI * 0.64, Math.PI * 0.72),
        accentMat
      );
      visor.position.set(0, 0.148, -0.006);
      const nvgShroud = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.026), plateMat);
      nvgShroud.position.set(0, 0.225, -0.145);
      this.headGroup.add(visor, nvgShroud);
    } else {
      // Half-face respirator mask + headset earcups + mic boom
      const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.092, 0.088, 16), plateMat);
      mask.position.set(0, 0.075, -0.03);
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.042, 12), plateMat);
        ear.rotation.z = Math.PI / 2;
        ear.position.set(side * 0.142, 0.135, 0);
        this.headGroup.add(ear);
      }
      const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 6), armorMat);
      mic.rotation.z = Math.PI * 0.48;
      mic.rotation.y = 0.6;
      mic.position.set(-0.08, 0.088, -0.11);
      const goggles = new THREE.Mesh(
        new THREE.CylinderGeometry(0.128, 0.124, 0.052, 20, 1, true, Math.PI * 0.65, Math.PI * 0.7),
        accentMat
      );
      goggles.position.set(0, 0.15, -0.006);
      this.headGroup.add(mask, mic, goggles);
    }

    // Left Arm + REAL 5-Finger Hand + Karambit
    this.leftArmPivot = new THREE.Group();
    this.leftArmPivot.position.set(-0.29, 0.445, 0);
    this.torso.add(this.leftArmPivot);

    const lUpper = makeLatheLimb(
      [
        [0.05, -0.24],
        [0.058, -0.14],
        [0.072, -0.05],
        [0.068, 0.02],
      ],
      suitMat,
      14
    );
    tagHitbox(lUpper, playerId, 'limb');
    this.leftArmPivot.add(lUpper);
    this.hitboxMeshes.push(lUpper);

    const lElbow = new THREE.Mesh(new THREE.SphereGeometry(0.054, 12, 10), plateMat);
    lElbow.position.set(0, -0.24, 0.01);
    this.leftArmPivot.add(lElbow);

    this.leftForearm = new THREE.Group();
    this.leftForearm.position.set(0, -0.24, 0);
    this.leftArmPivot.add(this.leftForearm);

    const lLower = makeLatheLimb(
      [
        [0.038, -0.22],
        [0.048, -0.1],
        [0.054, 0.0],
      ],
      armorMat,
      14
    );
    tagHitbox(lLower, playerId, 'limb');
    this.leftForearm.add(lLower);
    this.hitboxMeshes.push(lLower);

    // Real 5-finger articulated left hand gripping karambit
    const lHand = createArticulatedHand({
      isLeft: true,
      gripStyle: 'knife',
      gloveColor: isCT ? 0x111827 : 0x1c1917,
      accentColor,
    });
    lHand.position.set(0, -0.24, 0);
    lHand.rotation.set(Math.PI * 0.5, 0, 0);
    lHand.scale.setScalar(0.95);
    this.leftForearm.add(lHand);

    const { group: tpKnife } = buildRealisticWeaponMesh('knife');
    tpKnife.scale.setScalar(0.82);
    tpKnife.position.set(0, -0.25, -0.02);
    tpKnife.rotation.set(Math.PI * 0.5, 0, 0);
    this.leftForearm.add(tpKnife);

    // Right Arm + REAL 5-Finger Hand + Realistic Weapon Mount
    this.rightArmPivot = new THREE.Group();
    this.rightArmPivot.position.set(0.29, 0.445, 0);
    this.torso.add(this.rightArmPivot);

    const rUpper = makeLatheLimb(
      [
        [0.05, -0.24],
        [0.058, -0.14],
        [0.072, -0.05],
        [0.068, 0.02],
      ],
      suitMat,
      14
    );
    tagHitbox(rUpper, playerId, 'limb');
    this.rightArmPivot.add(rUpper);
    this.hitboxMeshes.push(rUpper);

    const rElbow = new THREE.Mesh(new THREE.SphereGeometry(0.054, 12, 10), plateMat);
    rElbow.position.set(0, -0.24, 0.01);
    this.rightArmPivot.add(rElbow);

    this.rightForearm = new THREE.Group();
    this.rightForearm.position.set(0, -0.24, 0);
    this.rightArmPivot.add(this.rightForearm);

    const rLower = makeLatheLimb(
      [
        [0.038, -0.22],
        [0.048, -0.1],
        [0.054, 0.0],
      ],
      armorMat,
      14
    );
    tagHitbox(rLower, playerId, 'limb');
    this.rightForearm.add(rLower);
    this.hitboxMeshes.push(rLower);

    // Real 5-finger articulated right hand gripping weapon
    const rHand = createArticulatedHand({
      isLeft: false,
      gripStyle: 'gun',
      gloveColor: isCT ? 0x111827 : 0x1c1917,
      accentColor,
    });
    rHand.position.set(0, -0.24, 0);
    rHand.rotation.set(Math.PI * 0.5, 0, 0);
    rHand.scale.setScalar(0.95);
    this.rightForearm.add(rHand);

    this.weaponMount = new THREE.Group();
    this.weaponMount.position.set(-0.04, -0.23, -0.06);
    this.weaponMount.rotation.x = Math.PI / 2;
    this.rightForearm.add(this.weaponMount);

    this.muzzleLight = new THREE.PointLight(0xffb74d, 0, 8);
    this.muzzleLight.position.set(0, 0.05, -0.7);
    this.weaponMount.add(this.muzzleLight);

    // Sculpted Left Leg
    this.leftLegPivot = new THREE.Group();
    this.leftLegPivot.position.set(-0.115, -0.05, 0);
    this.pelvis.add(this.leftLegPivot);

    const lThigh = makeLatheLimb(
      [
        [0.066, -0.43],
        [0.078, -0.28],
        [0.095, -0.1],
        [0.09, 0.0],
      ],
      suitMat,
      16
    );
    tagHitbox(lThigh, playerId, 'limb');
    this.leftLegPivot.add(lThigh);
    this.hitboxMeshes.push(lThigh);

    this.leftShin = new THREE.Group();
    this.leftShin.position.set(0, -0.43, 0);
    this.leftLegPivot.add(this.leftShin);

    const lKnee = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), plateMat);
    lKnee.scale.set(1, 1.15, 0.78);
    lKnee.position.set(0, 0, -0.045);
    const lStrap = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.01, 6, 14), armorMat);
    lStrap.rotation.x = Math.PI / 2;
    this.leftShin.add(lKnee, lStrap);

    const lCalf = makeLatheLimb(
      [
        [0.048, -0.41],
        [0.062, -0.25],
        [0.074, -0.12],
        [0.064, 0.0],
      ],
      armorMat,
      16
    );
    tagHitbox(lCalf, playerId, 'limb');
    this.leftShin.add(lCalf);
    this.hitboxMeshes.push(lCalf);

    const lBoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.15, 8, 12), bootMat);
    lBoot.rotation.x = Math.PI / 2;
    lBoot.position.set(0, -0.415, -0.058);
    this.leftShin.add(lBoot);

    // Sculpted Right Leg + Drop-Leg Pistol Holster
    this.rightLegPivot = new THREE.Group();
    this.rightLegPivot.position.set(0.115, -0.05, 0);
    this.pelvis.add(this.rightLegPivot);

    const rThigh = makeLatheLimb(
      [
        [0.066, -0.43],
        [0.078, -0.28],
        [0.095, -0.1],
        [0.09, 0.0],
      ],
      suitMat,
      16
    );
    tagHitbox(rThigh, playerId, 'limb');
    this.rightLegPivot.add(rThigh);
    this.hitboxMeshes.push(rThigh);

    const holster = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.16, 0.105), plateMat);
    holster.position.set(0.098, -0.22, 0);
    const hStrap = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.01, 6, 16), armorMat);
    hStrap.rotation.x = Math.PI / 2;
    hStrap.position.set(0, -0.22, 0);
    this.rightLegPivot.add(holster, hStrap);

    this.rightShin = new THREE.Group();
    this.rightShin.position.set(0, -0.43, 0);
    this.rightLegPivot.add(this.rightShin);

    const rKnee = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), plateMat);
    rKnee.scale.set(1, 1.15, 0.78);
    rKnee.position.set(0, 0, -0.045);
    const rStrap = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.01, 6, 14), armorMat);
    rStrap.rotation.x = Math.PI / 2;
    this.rightShin.add(rKnee, rStrap);

    const rCalf = makeLatheLimb(
      [
        [0.048, -0.41],
        [0.062, -0.25],
        [0.074, -0.12],
        [0.064, 0.0],
      ],
      armorMat,
      16
    );
    tagHitbox(rCalf, playerId, 'limb');
    this.rightShin.add(rCalf);
    this.hitboxMeshes.push(rCalf);

    const rBoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.15, 8, 12), bootMat);
    rBoot.rotation.x = Math.PI / 2;
    rBoot.position.set(0, -0.415, -0.058);
    this.rightShin.add(rBoot);

    // Overhead nametag & healthbar
    this.nameSprite = this.createNameSprite(name, team);
    this.nameSprite.position.set(0, 2.38, 0);
    this.root.add(this.nameSprite);

    this.healthBarGroup = new THREE.Group();
    this.healthBarGroup.position.set(0, 2.16, 0);
    const bgBar = new THREE.Mesh(
      new THREE.PlaneGeometry(0.74, 0.085),
      new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    this.healthBarFill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 0.052),
      new THREE.MeshBasicMaterial({ color: accentColor, side: THREE.DoubleSide })
    );
    this.healthBarFill.position.z = 0.005;
    this.healthBarGroup.add(bgBar, this.healthBarFill);
    this.root.add(this.healthBarGroup);

    this.setWeapon('usp');
    if (isLocal) {
      this.root.visible = false;
    }
  }

  private createNameSprite(name: string, team: Team): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 52;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
      ctx.fillRect(14, 8, 228, 36);
      ctx.strokeStyle = team === 'CT' ? '#22d3ee' : '#f43f5e';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(14, 8, 228, 36);
      ctx.font = 'bold 20px sans-serif';
      ctx.fillStyle = team === 'CT' ? '#cffafe' : '#ffe4e6';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name.slice(0, 14), 128, 26);
    }
    const texture = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.55, 0.32, 1);
    return sprite;
  }

  public setWeapon(weaponId: WeaponId): void {
    if (this.currentWeapon === weaponId && this.weaponMount.children.length > 1) return;
    this.currentWeapon = weaponId;
    while (this.weaponMount.children.length > 1) {
      this.weaponMount.remove(this.weaponMount.children[1]);
    }
    const { group } = buildRealisticWeaponMesh(weaponId, this.currentSkin);
    this.weaponMount.add(group);
  }

  public setSkin(skinId: WeaponSkinId): void {
    if (this.currentSkin === skinId) return;
    this.currentSkin = skinId;
    while (this.weaponMount.children.length > 1) {
      this.weaponMount.remove(this.weaponMount.children[1]);
    }
    const { group } = buildRealisticWeaponMesh(this.currentWeapon, skinId);
    this.weaponMount.add(group);
  }

  public setHasBomb(hasBomb: boolean): void {
    this.bombPack.visible = hasBomb;
  }

  public setTeammateTagVisible(visible: boolean, hpRatio = 1, cameraPos?: THREE.Vector3): void {
    this.nameSprite.visible = visible;
    this.healthBarGroup.visible = visible;
    if (visible) {
      const clamped = Math.max(0.01, Math.min(1, hpRatio));
      this.healthBarFill.scale.x = clamped;
      this.healthBarFill.position.x = -(1 - clamped) * 0.35;
      if (cameraPos) {
        this.healthBarGroup.lookAt(cameraPos);
      }
    }
  }

  public triggerMuzzleFlash(): void {
    this.muzzleLight.intensity = 8;
    this.muzzleFlashTimer = 0.055;
    this.recoilKick = 0.28;
  }

  public triggerHitFlinch(): void {
    this.hitFlinch = 0.25;
  }

  public triggerMeleeSlash(): void {
    this.meleeSlashTimer = 0.34;
    this.meleeCombo = (this.meleeCombo + 1) % 2;
  }

  public resetPose(): void {
    this.deathProgress = 0;
    this.hitFlinch = 0;
    this.meleeSlashTimer = 0;
    this.root.rotation.x = 0;
    this.root.rotation.z = 0;
    this.pelvis.position.set(0, 0.96, 0);
    this.pelvis.rotation.set(0, 0, 0);
    this.torso.rotation.set(0, 0, 0);
    this.torso.scale.set(1, 1, 1);
    this.leftLegPivot.rotation.set(0, 0, 0);
    this.rightLegPivot.rotation.set(0, 0, 0);
    this.leftShin.rotation.set(0, 0, 0);
    this.rightShin.rotation.set(0, 0, 0);
  }

  public updateAnimation(
    dt: number,
    animState: AnimState,
    speed: number,
    pitch: number,
    isShooting: boolean,
    isReloading: boolean
  ): void {
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) this.muzzleLight.intensity = 0;
    }

    if (animState === 'death') {
      this.deathProgress = Math.min(1, this.deathProgress + dt * 4.0);
      const ease = 1 - Math.pow(1 - this.deathProgress, 3);
      this.pelvis.position.y = THREE.MathUtils.lerp(0.96, 0.2, ease);
      this.root.rotation.x = THREE.MathUtils.lerp(0, -Math.PI * 0.48, ease);
      this.root.rotation.z = THREE.MathUtils.lerp(0, this.deathDir * 0.26, ease);
      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, -0.5, dt * 8);
      this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, 0.35, dt * 8);
      this.nameSprite.visible = false;
      this.healthBarGroup.visible = false;
      return;
    }

    if (this.deathProgress > 0) this.resetPose();

    const lerpRate = Math.min(1, dt * 13);
    if (isShooting) this.recoilKick = Math.max(this.recoilKick, 0.18);
    this.recoilKick = THREE.MathUtils.lerp(this.recoilKick, 0, Math.min(1, dt * 16));
    this.hitFlinch = THREE.MathUtils.lerp(this.hitFlinch, 0, Math.min(1, dt * 12));

    let targetPelvisY = 0.96;
    let targetPelvisX = 0;
    let targetPelvisRoll = 0;
    let targetTorsoLean = 0;
    let targetTorsoTwist = 0;
    let targetHeadScan = 0;

    if (animState === 'crouch' && speed > 0.2) {
      // Tactical crouch-walk stride with realistic backward knee flexion
      this.walkPhase += dt * 6.8;
      const phase = this.walkPhase;
      const s = Math.sin(phase);
      targetPelvisY = 0.61 + Math.abs(Math.cos(phase)) * 0.025;
      targetPelvisRoll = s * 0.032;
      targetTorsoLean = -0.22;
      targetTorsoTwist = s * 0.07;

      this.pelvis.rotation.y = THREE.MathUtils.lerp(this.pelvis.rotation.y, -targetTorsoTwist * 0.9, lerpRate);
      this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, 0.68 + s * 0.34, lerpRate);
      this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, 0.68 - s * 0.34, lerpRate);
      this.leftShin.rotation.x = THREE.MathUtils.lerp(this.leftShin.rotation.x, -1.18 - Math.max(0, -s) * 0.32, lerpRate);
      this.rightShin.rotation.x = THREE.MathUtils.lerp(this.rightShin.rotation.x, -1.18 - Math.max(0, s) * 0.32, lerpRate);
      this.torso.scale.set(1, 1, 1);
    } else if ((animState === 'walk' || animState === 'run') && speed > 0.25) {
      const isRun = animState === 'run';
      const freq = isRun ? 11.8 : 7.6;
      const amp = isRun ? 0.68 : 0.38;
      this.walkPhase += dt * freq;
      const phase = this.walkPhase;
      const s = Math.sin(phase);
      const bob = Math.abs(Math.cos(phase)) * (isRun ? 0.068 : 0.03);
      targetPelvisY += bob;
      targetPelvisRoll = s * (isRun ? 0.055 : 0.025);
      targetTorsoLean = isRun ? -0.15 : -0.045;
      targetTorsoTwist = s * (isRun ? 0.13 : 0.05);

      const leftKneeBend = -Math.max(0, Math.sin(phase - 0.65)) * (isRun ? 1.15 : 0.62) - 0.08;
      const rightKneeBend = -Math.max(0, Math.sin(phase + Math.PI - 0.65)) * (isRun ? 1.15 : 0.62) - 0.08;

      this.pelvis.rotation.y = THREE.MathUtils.lerp(this.pelvis.rotation.y, -targetTorsoTwist * 0.85, lerpRate);
      this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, Math.sin(phase) * amp, lerpRate);
      this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, Math.sin(phase + Math.PI) * amp, lerpRate);
      this.leftShin.rotation.x = THREE.MathUtils.lerp(this.leftShin.rotation.x, leftKneeBend, lerpRate);
      this.rightShin.rotation.x = THREE.MathUtils.lerp(this.rightShin.rotation.x, rightKneeBend, lerpRate);
      this.torso.scale.set(1, 1, 1);
    } else if (animState === 'crouch' || animState === 'plant') {
      // Natural kneeling/crouch stance with knees bent backward
      this.walkPhase += dt * 2.0;
      const t = this.walkPhase + this.idleSeed;
      targetPelvisY = 0.59 + Math.sin(t) * 0.01;
      targetTorsoLean = animState === 'plant' ? -0.45 : -0.18;
      targetHeadScan = animState === 'plant' ? 0 : Math.sin(t * 0.45) * 0.14;
      this.torso.scale.set(1, 1, 1);

      this.pelvis.rotation.y = THREE.MathUtils.lerp(this.pelvis.rotation.y, 0.12, lerpRate);
      this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, 0.72, lerpRate);
      this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, 0.45, lerpRate);
      this.leftShin.rotation.x = THREE.MathUtils.lerp(this.leftShin.rotation.x, -1.28, lerpRate);
      this.rightShin.rotation.x = THREE.MathUtils.lerp(this.rightShin.rotation.x, -1.12, lerpRate);
    } else if (animState === 'jump') {
      // Athletic airborne knee tuck
      targetPelvisY = 1.04;
      targetTorsoLean = -0.12;
      this.torso.scale.set(1, 1, 1);

      this.pelvis.rotation.y = THREE.MathUtils.lerp(this.pelvis.rotation.y, 0, lerpRate);
      this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, 0.52, lerpRate);
      this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, 0.22, lerpRate);
      this.leftShin.rotation.x = THREE.MathUtils.lerp(this.leftShin.rotation.x, -0.92, lerpRate);
      this.rightShin.rotation.x = THREE.MathUtils.lerp(this.rightShin.rotation.x, -0.62, lerpRate);
    } else {
      this.walkPhase += dt * 2.1;
      const t = this.walkPhase + this.idleSeed;
      const breathe = Math.sin(t) * 0.018;
      targetPelvisY += breathe * 0.7;
      targetPelvisX = Math.sin(t * 0.45) * 0.022;
      targetHeadScan = Math.sin(t * 0.38) * 0.16;
      this.torso.scale.set(1 + breathe * 0.9, 1 + breathe * 0.45, 1 + breathe * 1.1);

      this.pelvis.rotation.y = THREE.MathUtils.lerp(this.pelvis.rotation.y, Math.sin(t * 0.45) * 0.05, lerpRate);
      this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, 0.06, lerpRate);
      this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, -0.05, lerpRate);
      this.leftShin.rotation.x = THREE.MathUtils.lerp(this.leftShin.rotation.x, -0.1, lerpRate);
      this.rightShin.rotation.x = THREE.MathUtils.lerp(this.rightShin.rotation.x, -0.08, lerpRate);
    }

    // Dynamic melee slash twist & lunge
    let meleeSwing = 0;
    let meleeProgress = 0;
    if (this.meleeSlashTimer > 0) {
      this.meleeSlashTimer = Math.max(0, this.meleeSlashTimer - dt);
      meleeProgress = 1 - this.meleeSlashTimer / 0.34;
      meleeSwing = Math.sin(meleeProgress * Math.PI);
      targetTorsoTwist += (this.meleeCombo === 0 ? 1 : -1) * meleeSwing * 0.42;
      targetTorsoLean -= meleeSwing * 0.18;
    }

    this.pelvis.position.x = THREE.MathUtils.lerp(this.pelvis.position.x, targetPelvisX, lerpRate);
    this.pelvis.position.y = THREE.MathUtils.lerp(this.pelvis.position.y, targetPelvisY, lerpRate);
    this.pelvis.rotation.z = THREE.MathUtils.lerp(this.pelvis.rotation.z, targetPelvisRoll, lerpRate);
    this.torso.rotation.x = THREE.MathUtils.lerp(
      this.torso.rotation.x,
      targetTorsoLean + this.recoilKick * 0.28 + this.hitFlinch,
      lerpRate
    );
    this.torso.rotation.y = THREE.MathUtils.lerp(this.torso.rotation.y, targetTorsoTwist, lerpRate);

    const clampedPitch = THREE.MathUtils.clamp(pitch, -0.78, 0.78);
    this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, clampedPitch - this.hitFlinch * 0.6, lerpRate);
    this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, targetHeadScan, lerpRate);

    if (meleeSwing > 0.01) {
      const sweep = (meleeProgress * 2 - 1) * (this.meleeCombo === 0 ? 1 : -1);
      if (this.currentWeapon === 'knife') {
        this.rightArmPivot.rotation.x = 1.25 + meleeSwing * 0.55;
        this.rightArmPivot.rotation.z = sweep * 0.78;
        this.rightForearm.rotation.x = 0.08 + meleeSwing * 0.35;
        this.leftArmPivot.rotation.x = Math.PI * 0.32;
        this.leftArmPivot.rotation.z = -0.35;
      } else {
        this.leftArmPivot.rotation.x = 1.2 + meleeSwing * 0.62;
        this.leftArmPivot.rotation.z = -0.55 + sweep * 0.85;
        this.leftForearm.rotation.x = 0.08 + meleeSwing * 0.32;
        this.rightArmPivot.rotation.x = Math.PI * 0.35;
        this.rightArmPivot.rotation.z = 0.22;
      }
    } else if (isReloading) {
      this.reloadPhase += dt * 7;
      this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, 1.18, lerpRate);
      this.rightArmPivot.rotation.z = THREE.MathUtils.lerp(this.rightArmPivot.rotation.z, 0.28, lerpRate);
      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(
        this.leftArmPivot.rotation.x,
        1.05 + Math.sin(this.reloadPhase) * 0.24,
        lerpRate
      );
      this.leftArmPivot.rotation.z = THREE.MathUtils.lerp(this.leftArmPivot.rotation.z, -0.45, lerpRate);
    } else if (animState === 'plant') {
      this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, 0.72, lerpRate);
      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, 0.7 + Math.sin(this.walkPhase * 4) * 0.08, lerpRate);
      this.leftArmPivot.rotation.z = THREE.MathUtils.lerp(this.leftArmPivot.rotation.z, -0.25, lerpRate);
    } else if (animState === 'run' && !isShooting) {
      const armPump = Math.sin(this.walkPhase) * 0.25;
      this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, Math.PI * 0.34, lerpRate);
      this.rightArmPivot.rotation.z = THREE.MathUtils.lerp(this.rightArmPivot.rotation.z, 0.32, lerpRate);
      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, Math.PI * 0.28 - armPump, lerpRate);
      this.leftArmPivot.rotation.z = THREE.MathUtils.lerp(this.leftArmPivot.rotation.z, -0.28, lerpRate);
    } else {
      const aimX = Math.PI * 0.45 + clampedPitch * 0.85 + this.recoilKick;
      this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, aimX, lerpRate);
      this.rightArmPivot.rotation.z = THREE.MathUtils.lerp(this.rightArmPivot.rotation.z, 0.06, lerpRate);
      this.rightForearm.rotation.x = THREE.MathUtils.lerp(this.rightForearm.rotation.x, 0.12, lerpRate);

      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, Math.PI * 0.36, lerpRate);
      this.leftArmPivot.rotation.z = THREE.MathUtils.lerp(this.leftArmPivot.rotation.z, -0.18, lerpRate);
      this.leftForearm.rotation.x = THREE.MathUtils.lerp(this.leftForearm.rotation.x, 0.25, lerpRate);
    }
  }
}
