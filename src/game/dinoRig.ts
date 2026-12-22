import * as THREE from 'three';
import { Team } from './types';

function tagDinoHitbox(obj: THREE.Object3D, dinoId: string): void {
  obj.userData = { dinoId };
  obj.castShadow = true;
  obj.receiveShadow = true;
}

export class DinoRig {
  public readonly root: THREE.Group;
  public readonly hitboxMeshes: THREE.Mesh[] = [];
  public readonly dinoId: string;
  public readonly team: Team;

  private readonly bodyGroup: THREE.Group;
  private readonly neckGroup: THREE.Group;
  private readonly headGroup: THREE.Group;
  private readonly jawPivot: THREE.Group;
  private readonly tailPivot: THREE.Group;
  private readonly leftLeg: THREE.Group;
  private readonly rightLeg: THREE.Group;
  private readonly leftShin: THREE.Group;
  private readonly rightShin: THREE.Group;
  private readonly hpGroup: THREE.Group;
  private readonly hpFill: THREE.Mesh;
  private readonly spineMats: THREE.MeshBasicMaterial[] = [];
  private readonly mouthCoreMat: THREE.MeshBasicMaterial;
  private readonly accentColor: THREE.Color;

  private walkPhase = 0;
  private biteTimer = 0;
  private deathProgress = 0;
  private hitFlinch = 0;
  private pulseTime = 0;

  constructor(dinoId: string, team: Team) {
    this.dinoId = dinoId;
    this.team = team;
    this.root = new THREE.Group();
    // Towering Godzilla kaiju scale (~5.6m tall, ~8.5m long!)
    this.root.scale.setScalar(2.65);

    const isCT = team === 'CT';
    const armorColor = isCT ? 0x102235 : 0x31141c;
    const hideColor = isCT ? 0x1c364f : 0x471f27;
    const accentHex = isCT ? 0x00f0ff : 0xff2a55;
    this.accentColor = new THREE.Color(accentHex);

    const armorMat = new THREE.MeshStandardMaterial({
      color: armorColor,
      roughness: 0.4,
      metalness: 0.62,
    });
    const hideMat = new THREE.MeshStandardMaterial({
      color: hideColor,
      roughness: 0.66,
      metalness: 0.24,
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: accentHex });
    this.mouthCoreMat = new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.55 });
    const teethMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.25,
      metalness: 0.15,
    });

    // Main muscular armored torso (~2.1m tall overall, facing -Z)
    this.bodyGroup = new THREE.Group();
    this.bodyGroup.position.set(0, 1.25, 0);
    this.root.add(this.bodyGroup);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.92, 10, 16), hideMat);
    torso.rotation.x = Math.PI * 0.44;
    torso.scale.set(0.95, 1.0, 1.12);
    tagDinoHitbox(torso, dinoId);
    this.bodyGroup.add(torso);
    this.hitboxMeshes.push(torso);

    // Jagged Godzilla-style glowing atomic dorsal energy plates along the back
    for (let i = 0; i < 6; i++) {
      const z = -0.62 + i * 0.26;
      const arch = 1 - Math.abs(i - 2.4) * 0.16;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.68 - i * 0.04, 0.2, 0.24), armorMat);
      plate.position.set(0, 0.4 - Math.abs(i - 2.5) * 0.04, z);
      this.bodyGroup.add(plate);

      const spineMat = new THREE.MeshBasicMaterial({ color: accentHex });
      this.spineMats.push(spineMat);
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.11 * arch, 0.48 * arch, 4), spineMat);
      fin.rotation.x = -0.32;
      fin.scale.set(0.45, 1.0, 1.25);
      fin.position.set(0, 0.66 - Math.abs(i - 2.5) * 0.05, z);
      this.bodyGroup.add(fin);
    }

    // Tiny T-Rex cyber forelimbs
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.14), armorMat);
      arm.position.set(side * 0.38, -0.18, -0.62);
      arm.rotation.x = -0.55;
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 6), glowMat);
      claw.position.set(side * 0.38, -0.34, -0.75);
      claw.rotation.x = -Math.PI * 0.6;
      this.bodyGroup.add(arm, claw);
    }

    // Muscular neck & sculpted skull
    this.neckGroup = new THREE.Group();
    this.neckGroup.position.set(0, 0.24, -0.72);
    this.bodyGroup.add(this.neckGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.66, 12), hideMat);
    neck.rotation.x = -0.58;
    neck.position.set(0, 0.22, -0.18);
    tagDinoHitbox(neck, dinoId);
    this.neckGroup.add(neck);
    this.hitboxMeshes.push(neck);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.48, -0.44);
    this.neckGroup.add(this.headGroup);

    // Upper skull
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.72), armorMat);
    skull.position.set(0, 0.1, -0.18);
    tagDinoHitbox(skull, dinoId);
    this.headGroup.add(skull);
    this.hitboxMeshes.push(skull);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.42), hideMat);
    snout.position.set(0, 0.06, -0.64);
    tagDinoHitbox(snout, dinoId);
    this.headGroup.add(snout);
    this.hitboxMeshes.push(snout);

    // Cybernetic glowing visor eyes
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.2), glowMat);
      eye.position.set(side * 0.23, 0.14, -0.26);
      this.headGroup.add(eye);
    }

    // Upper teeth row
    for (let i = 0; i < 4; i++) {
      for (const side of [-1, 1]) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.1, 6), teethMat);
        tooth.rotation.x = Math.PI;
        tooth.position.set(side * 0.14, -0.09, -0.34 - i * 0.14);
        this.headGroup.add(tooth);
      }
    }

    // Hinged lower jaw
    this.jawPivot = new THREE.Group();
    this.jawPivot.position.set(0, -0.06, 0.04);
    this.headGroup.add(this.jawPivot);

    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.76), armorMat);
    lowerJaw.position.set(0, -0.07, -0.38);
    this.jawPivot.add(lowerJaw);

    const jawGlow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.48), glowMat);
    jawGlow.position.set(0, -0.01, -0.4);
    this.jawPivot.add(jawGlow);

    // Glowing Godzilla atomic plasma core deep inside open jaws
    const mouthCore = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), this.mouthCoreMat);
    mouthCore.position.set(0, 0.03, -0.22);
    this.jawPivot.add(mouthCore);

    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.085, 6), teethMat);
        tooth.position.set(side * 0.12, 0.04, -0.36 - i * 0.15);
        this.jawPivot.add(tooth);
      }
    }

    // Animated swaying segmented tail
    this.tailPivot = new THREE.Group();
    this.tailPivot.position.set(0, 0.08, 0.68);
    this.bodyGroup.add(this.tailPivot);

    const seg1 = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.95, 10), hideMat);
    seg1.rotation.x = Math.PI * 0.52;
    seg1.position.set(0, -0.02, 0.44);
    const seg2 = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.9, 10), armorMat);
    seg2.rotation.x = Math.PI * 0.52;
    seg2.position.set(0, -0.04, 1.15);
    const tailTip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.34), glowMat);
    tailTip.position.set(0, 0.08, 1.48);
    this.tailPivot.add(seg1, seg2, tailTip);

    // Godzilla dorsal spines continuing down the neck & tail
    for (let i = 0; i < 3; i++) {
      const tMat = new THREE.MeshBasicMaterial({ color: accentHex });
      this.spineMats.push(tMat);
      const tFin = new THREE.Mesh(new THREE.ConeGeometry(0.08 - i * 0.015, 0.3 - i * 0.06, 4), tMat);
      tFin.scale.set(0.45, 1, 1.2);
      tFin.rotation.x = -0.35;
      tFin.position.set(0, 0.22 - i * 0.06, 0.32 + i * 0.38);
      this.tailPivot.add(tFin);
    }
    const nMat = new THREE.MeshBasicMaterial({ color: accentHex });
    this.spineMats.push(nMat);
    const nFin = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 4), nMat);
    nFin.scale.set(0.45, 1, 1.2);
    nFin.rotation.x = -0.25;
    nFin.position.set(0, 0.36, -0.04);
    this.neckGroup.add(nFin);

    // Articulated stomping hind legs
    const buildLeg = (side: number) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.46, 1.15, 0.12);
      this.root.add(hip);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.42, 8, 12), hideMat);
      thigh.position.set(0, -0.32, 0);
      tagDinoHitbox(thigh, dinoId);
      hip.add(thigh);
      this.hitboxMeshes.push(thigh);

      const shinPivot = new THREE.Group();
      shinPivot.position.set(0, -0.58, 0.04);
      hip.add(shinPivot);

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.52, 10), armorMat);
      shin.position.set(0, -0.26, 0);
      shin.rotation.x = 0.2;
      tagDinoHitbox(shin, dinoId);
      shinPivot.add(shin);
      this.hitboxMeshes.push(shin);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.42), armorMat);
      foot.position.set(0, -0.5, -0.14);
      const toeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.06), glowMat);
      toeStrip.position.set(0, -0.52, -0.35);
      shinPivot.add(foot, toeStrip);

      return { hip, shinPivot };
    };

    const l = buildLeg(-1);
    const r = buildLeg(1);
    this.leftLeg = l.hip;
    this.leftShin = l.shinPivot;
    this.rightLeg = r.hip;
    this.rightShin = r.shinPivot;

    // Overhead label & HP bar (high above towering Godzilla skull)
    this.hpGroup = new THREE.Group();
    this.hpGroup.position.set(0, 2.85, 0);
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.11),
      new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.8, side: THREE.DoubleSide })
    );
    this.hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(1.08, 0.068),
      new THREE.MeshBasicMaterial({ color: accentHex, side: THREE.DoubleSide })
    );
    this.hpFill.position.z = 0.005;
    this.hpGroup.add(bg, this.hpFill);

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 48;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(2,6,23,0.86)';
      ctx.fillRect(6, 6, 244, 36);
      ctx.strokeStyle = isCT ? '#00f0ff' : '#ff2a55';
      ctx.lineWidth = 3;
      ctx.strokeRect(6, 6, 244, 36);
      ctx.font = 'bold 20px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isCT ? 'GODZILLA REX [CT]' : 'GODZILLA REX [T]', 128, 24);
    }
    const label = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthTest: false })
    );
    label.scale.set(1.8, 0.34, 1);
    label.position.set(0, 0.24, 0);
    this.hpGroup.add(label);
    this.root.add(this.hpGroup);
  }

  public triggerBite(): void {
    this.biteTimer = 0.38;
  }

  public triggerHitFlinch(): void {
    this.hitFlinch = 0.2;
  }

  public setHpRatio(ratio: number, cameraPos?: THREE.Vector3): void {
    const clamped = Math.max(0.01, Math.min(1, ratio));
    this.hpFill.scale.x = clamped;
    this.hpFill.position.x = -(1 - clamped) * 0.54;
    if (cameraPos) this.hpGroup.lookAt(cameraPos);
  }

  public updateAnimation(dt: number, speed: number, isDead: boolean): void {
    if (isDead) {
      this.deathProgress = Math.min(1, this.deathProgress + dt * 2.8);
      const ease = 1 - Math.pow(1 - this.deathProgress, 3);
      this.root.rotation.z = THREE.MathUtils.lerp(0, Math.PI * 0.48, ease);
      this.bodyGroup.position.y = THREE.MathUtils.lerp(1.25, 0.55, ease);
      this.hpGroup.visible = false;
      return;
    }

    const lerp = Math.min(1, dt * 11);
    this.hitFlinch = THREE.MathUtils.lerp(this.hitFlinch, 0, Math.min(1, dt * 10));

    if (speed > 0.25) {
      this.walkPhase += dt * 7.8;
      const s = Math.sin(this.walkPhase);
      const bob = Math.abs(Math.cos(this.walkPhase)) * 0.1;
      this.bodyGroup.position.y = THREE.MathUtils.lerp(this.bodyGroup.position.y, 1.25 + bob, lerp);
      this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, -0.06 + this.hitFlinch, lerp);
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, s * 0.56, lerp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -s * 0.56, lerp);
      this.leftShin.rotation.x = THREE.MathUtils.lerp(this.leftShin.rotation.x, -Math.max(0, -s) * 0.65 - 0.08, lerp);
      this.rightShin.rotation.x = THREE.MathUtils.lerp(this.rightShin.rotation.x, -Math.max(0, s) * 0.65 - 0.08, lerp);
      this.tailPivot.rotation.y = Math.sin(this.walkPhase * 0.85) * 0.28;
    } else {
      this.walkPhase += dt * 2.4;
      this.bodyGroup.position.y = THREE.MathUtils.lerp(
        this.bodyGroup.position.y,
        1.25 + Math.sin(this.walkPhase) * 0.04,
        lerp
      );
      this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, this.hitFlinch, lerp);
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0.06, lerp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -0.06, lerp);
      this.leftShin.rotation.x = THREE.MathUtils.lerp(this.leftShin.rotation.x, -0.1, lerp);
      this.rightShin.rotation.x = THREE.MathUtils.lerp(this.rightShin.rotation.x, -0.1, lerp);
      this.tailPivot.rotation.y = Math.sin(this.walkPhase * 0.9) * 0.16;
    }

    this.pulseTime += dt;
    const pulseBoost = this.biteTimer > 0 ? 1.0 : 0.72 + 0.28 * Math.sin(this.pulseTime * 4.5);
    const whiteMix = this.biteTimer > 0 ? 0.45 : (pulseBoost - 0.72) * 0.6;
    for (let i = 0; i < this.spineMats.length; i++) {
      this.spineMats[i].color.copy(this.accentColor).lerp(new THREE.Color(0xffffff), Math.max(0, Math.min(1, whiteMix)));
    }
    this.mouthCoreMat.opacity = this.biteTimer > 0 ? 0.98 : 0.45;

    if (this.biteTimer > 0) {
      this.biteTimer = Math.max(0, this.biteTimer - dt);
      const p = 1 - this.biteTimer / 0.38;
      const chomp = Math.sin(p * Math.PI);
      this.jawPivot.rotation.x = chomp * 0.68;
      this.neckGroup.rotation.x = chomp * 0.28;
    } else {
      this.jawPivot.rotation.x = THREE.MathUtils.lerp(this.jawPivot.rotation.x, 0.08 + Math.sin(this.walkPhase) * 0.04, lerp);
      this.neckGroup.rotation.x = THREE.MathUtils.lerp(this.neckGroup.rotation.x, 0, lerp);
    }
  }
}
