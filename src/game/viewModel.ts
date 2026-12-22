import * as THREE from 'three';
import { createArticulatedHand } from './handGeometry';
import { Team, WeaponId } from './types';
import { buildRealisticWeaponMesh } from './weaponGeometry';
import { WeaponSkinId } from './weaponSkins';

export class FirstPersonViewModel {
  public readonly root: THREE.Group;

  private readonly rightPivot: THREE.Group;
  private readonly weaponContainer: THREE.Group;
  private readonly rightArmGroup: THREE.Group;
  private readonly muzzleFlash: THREE.Mesh;
  private readonly muzzleLight: THREE.PointLight;

  private readonly leftKnifePivot: THREE.Group;
  private knifeMeshGroup: THREE.Group;
  private readonly slashArcMesh: THREE.Mesh;

  private slidePart: THREE.Object3D | null = null;
  private flashlightLensMat: THREE.MeshBasicMaterial | null = null;
  private flashlightActive = false;
  private currentSkin: WeaponSkinId = 'asiimov';
  private slideRestZ = 0;
  private currentWeapon: WeaponId = 'usp';
  private recoilPos = 0;
  private recoilPitch = 0;
  private slideKick = 0;
  private reloadTimer = 0;
  private reloadDuration = 1;
  private drawTimer = 0;
  private inspectTimer = 0;
  private flashTimer = 0;
  private bobPhase = 0;
  private slashTimer = 0;
  private swayX = 0;
  private swayY = 0;
  private isAds = false;
  private adsProgress = 0;
  private sprintProgress = 0;

  private hipPos = new THREE.Vector3(0.27, -0.19, -0.45);
  private adsPos = new THREE.Vector3(0.0, -0.112, -0.34);
  private knifeRestPos = new THREE.Vector3(-0.34, -0.25, -0.42);
  private knifeAdsPos = new THREE.Vector3(-0.46, -0.46, -0.38);

  constructor(team: Team) {
    this.root = new THREE.Group();

    const isCT = team === 'CT';
    const sleeveColor = isCT ? 0x162b46 : 0x352520;
    const cuffColor = 0x0f172a;
    const gloveColor = 0x263142;
    const plateColor = 0x334155;
    const accentColor = isCT ? 0x22d3ee : 0xf43f5e;

    const sleeveMat = new THREE.MeshStandardMaterial({ color: sleeveColor, roughness: 0.62, metalness: 0.14 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: cuffColor, roughness: 0.48, metalness: 0.35 });
    const plateMat = new THREE.MeshStandardMaterial({ color: plateColor, roughness: 0.3, metalness: 0.7 });
    const accentMat = new THREE.MeshBasicMaterial({ color: accentColor });

    // RIGHT HAND (Primary Gun / Utility Hand with REAL 5-finger articulated grip)
    this.rightPivot = new THREE.Group();
    this.weaponContainer = new THREE.Group();
    this.rightArmGroup = new THREE.Group();
    this.root.add(this.rightPivot);
    this.rightPivot.add(this.weaponContainer);
    this.weaponContainer.add(this.rightArmGroup);

    const rForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.32, 10, 14), sleeveMat);
    rForearm.rotation.set(Math.PI * 0.48, 0, -0.18);
    rForearm.position.set(0.05, -0.11, 0.25);
    const rCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.058, 0.05, 16), cuffMat);
    rCuff.rotation.set(Math.PI * 0.48, 0, -0.18);
    rCuff.position.set(0.02, -0.095, 0.12);

    const rHand = createArticulatedHand({
      isLeft: false,
      gripStyle: 'gun',
      gloveColor,
      accentColor,
    });
    rHand.position.set(0.0, -0.052, 0.036);
    rHand.rotation.set(0.08, 0, 0);
    this.rightArmGroup.add(rForearm, rCuff, rHand);

    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.92,
      depthTest: false,
    });
    this.muzzleFlash = new THREE.Mesh(new THREE.OctahedronGeometry(0.088, 0), flashMat);
    this.muzzleFlash.visible = false;
    this.muzzleFlash.position.set(0.27, -0.12, -0.9);
    this.rightPivot.add(this.muzzleFlash);

    this.muzzleLight = new THREE.PointLight(0xffb74d, 0, 6);
    this.muzzleLight.position.set(0.27, -0.12, -0.9);
    this.rightPivot.add(this.muzzleLight);

    // LEFT HAND (Dedicated Curved Karambit Melee Hand with REAL 5-finger articulated grip)
    this.leftKnifePivot = new THREE.Group();
    this.leftKnifePivot.position.copy(this.knifeRestPos);
    this.root.add(this.leftKnifePivot);

    const lForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.32, 10, 14), sleeveMat);
    lForearm.rotation.set(Math.PI * 0.45, 0.15, 0.24);
    lForearm.position.set(-0.08, -0.11, 0.22);
    const lCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.056, 0.05, 16), cuffMat);
    lCuff.rotation.set(Math.PI * 0.45, 0.15, 0.24);
    lCuff.position.set(-0.03, -0.082, 0.09);
    const watch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.018, 0.046), plateMat);
    watch.position.set(-0.025, -0.042, 0.075);
    const watchScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.038, 0.032), accentMat);
    watchScreen.rotation.x = -Math.PI / 2;
    watchScreen.position.set(-0.025, -0.032, 0.075);

    const lHand = createArticulatedHand({
      isLeft: true,
      gripStyle: 'knife',
      gloveColor,
      accentColor,
    });
    lHand.position.set(0, -0.024, -0.012);
    lHand.rotation.set(0.06, -0.14, -0.16);
    this.leftKnifePivot.add(lForearm, lCuff, watch, watchScreen, lHand);

    const { group: karambit } = buildRealisticWeaponMesh('knife', this.currentSkin);
    this.knifeMeshGroup = karambit;
    this.knifeMeshGroup.position.set(0.008, -0.018, -0.055);
    this.knifeMeshGroup.rotation.set(0.08, -0.2, -0.28);
    this.leftKnifePivot.add(this.knifeMeshGroup);

    const arcGeo = new THREE.RingGeometry(0.18, 0.34, 20, 1, -0.9, 1.8);
    const arcMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthTest: false,
    });
    this.slashArcMesh = new THREE.Mesh(arcGeo, arcMat);
    this.slashArcMesh.position.set(0.0, -0.02, -0.58);
    this.slashArcMesh.rotation.set(0.2, 0.2, -0.55);
    this.root.add(this.slashArcMesh);

    this.weaponContainer.position.copy(this.hipPos);
    this.setWeapon(isCT ? 'usp' : 'glock');
  }

  public setWeapon(weaponId: WeaponId): void {
    this.currentWeapon = weaponId;
    this.drawTimer = 0.24;
    this.reloadTimer = 0;
    this.inspectTimer = 0;
    this.slideKick = 0;
    this.slidePart = null;
    this.flashlightLensMat = null;

    while (this.weaponContainer.children.length > 1) {
      this.weaponContainer.remove(this.weaponContainer.children[1]);
    }

    if (weaponId === 'knife') {
      this.rightArmGroup.visible = false;
      this.hipPos.set(0.55, -0.5, -0.45);
      this.adsPos.set(0.55, -0.5, -0.45);
    } else {
      this.rightArmGroup.visible = true;
      const { group, slidePart, flashlightLensMat } = buildRealisticWeaponMesh(weaponId, this.currentSkin);
      this.slidePart = slidePart;
      this.flashlightLensMat = flashlightLensMat;
      if (this.flashlightLensMat) {
        this.flashlightLensMat.color.setHex(this.flashlightActive ? 0xe0f8ff : 0x334155);
      }
      this.slideRestZ = slidePart ? slidePart.position.z : 0;
      this.weaponContainer.add(group);

      if (weaponId === 'flash' || weaponId === 'smoke' || weaponId === 'he') {
        this.hipPos.set(0.26, -0.2, -0.4);
        this.adsPos.set(0.26, -0.2, -0.4);
      } else if (weaponId === 'usp' || weaponId === 'glock' || weaponId === 'deagle') {
        this.hipPos.set(0.25, -0.18, -0.44);
        this.adsPos.set(0.0, -0.092, -0.33);
        this.muzzleFlash.position.set(0.25, -0.12, -0.78);
      } else if (weaponId === 'mp9') {
        this.hipPos.set(0.26, -0.19, -0.46);
        this.adsPos.set(0.0, -0.116, -0.32);
        this.muzzleFlash.position.set(0.26, -0.12, -0.88);
      } else if (weaponId === 'awp') {
        this.hipPos.set(0.27, -0.2, -0.48);
        this.adsPos.set(0.0, -0.124, -0.34);
        this.muzzleFlash.position.set(0.27, -0.12, -1.25);
      } else {
        this.hipPos.set(0.27, -0.19, -0.46);
        this.adsPos.set(0.0, -0.124, -0.28);
        this.muzzleFlash.position.set(0.27, -0.12, -1.12);
      }
    }

    this.weaponContainer.position.copy(this.hipPos);
  }

  public setSkin(skinId: WeaponSkinId): void {
    if (this.currentSkin === skinId) return;
    this.currentSkin = skinId;
    // Rebuild left-hand karambit with new skin
    this.leftKnifePivot.remove(this.knifeMeshGroup);
    const { group: karambit } = buildRealisticWeaponMesh('knife', skinId);
    karambit.position.set(0.008, -0.018, -0.055);
    karambit.rotation.set(0.08, -0.2, -0.28);
    this.knifeMeshGroup = karambit;
    this.leftKnifePivot.add(this.knifeMeshGroup);
    // Rebuild equipped right-hand weapon without draw animation spike
    const prevDraw = this.drawTimer;
    this.setWeapon(this.currentWeapon);
    this.drawTimer = prevDraw;
  }

  public setFlashlightActive(active: boolean): void {
    this.flashlightActive = active;
    if (this.flashlightLensMat) {
      this.flashlightLensMat.color.setHex(active ? 0xe0f8ff : 0x334155);
    }
  }

  public setAds(active: boolean): void {
    this.isAds = active;
  }

  public triggerInspect(): void {
    if (this.reloadTimer > 0) return;
    this.inspectTimer = 1.65;
  }

  public triggerLeftKnifeSlash(): void {
    this.slashTimer = 0.28;
  }

  public addLookSway(dx: number, dy: number): void {
    const scale = this.isAds ? 0.32 : 1.0;
    this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.00018 * scale, -0.045, 0.045);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.00018 * scale, -0.035, 0.035);
  }

  public triggerFire(): void {
    this.inspectTimer = 0;
    if (this.currentWeapon === 'knife') {
      this.triggerLeftKnifeSlash();
      return;
    }
    this.recoilPos = this.isAds ? 0.045 : 0.088;
    this.recoilPitch = this.isAds ? 0.055 : 0.11;
    this.slideKick = 0.048;
    if (
      this.currentWeapon !== 'usp' &&
      this.currentWeapon !== 'flash' &&
      this.currentWeapon !== 'smoke' &&
      this.currentWeapon !== 'he'
    ) {
      this.flashTimer = 0.042;
      this.muzzleFlash.visible = true;
      this.muzzleFlash.rotation.z = Math.random() * Math.PI;
      this.muzzleFlash.scale.setScalar(0.85 + Math.random() * 0.45);
      this.muzzleLight.intensity = 4.5;
    }
  }

  public triggerReload(duration: number): void {
    this.inspectTimer = 0;
    this.reloadDuration = Math.max(0.2, duration);
    this.reloadTimer = this.reloadDuration;
  }

  public setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  public update(dt: number, moveSpeed: number, isGrounded: boolean, isSprinting = false): void {
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.muzzleFlash.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    this.adsProgress = THREE.MathUtils.lerp(this.adsProgress, this.isAds ? 1 : 0, Math.min(1, dt * 15));
    this.sprintProgress = THREE.MathUtils.lerp(
      this.sprintProgress,
      isSprinting && !this.isAds && this.reloadTimer <= 0 ? 1 : 0,
      Math.min(1, dt * 10)
    );

    this.weaponContainer.position.lerpVectors(this.hipPos, this.adsPos, this.adsProgress);
    this.muzzleFlash.position.x = THREE.MathUtils.lerp(this.hipPos.x, 0, this.adsProgress);

    const bobScale = 1 - this.adsProgress * 0.78;
    const bobRate = moveSpeed > 0.5 ? (isSprinting ? 11.5 : 8.5) : 2.1;
    const bobAmp = (isGrounded ? (moveSpeed > 0.5 ? 0.016 : 0.0045) : 0.003) * bobScale;
    this.bobPhase += dt * bobRate;
    const bobX = Math.cos(this.bobPhase * 0.5) * bobAmp;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * bobAmp * 1.15;

    this.recoilPos = THREE.MathUtils.lerp(this.recoilPos, 0, Math.min(1, dt * 16));
    this.recoilPitch = THREE.MathUtils.lerp(this.recoilPitch, 0, Math.min(1, dt * 14));
    this.slideKick = THREE.MathUtils.lerp(this.slideKick, 0, Math.min(1, dt * 22));
    this.swayX = THREE.MathUtils.lerp(this.swayX, 0, Math.min(1, dt * 11));
    this.swayY = THREE.MathUtils.lerp(this.swayY, 0, Math.min(1, dt * 11));

    if (this.slidePart) {
      this.slidePart.position.z = this.slideRestZ + this.slideKick;
    }

    let drawOffsetY = 0;
    if (this.drawTimer > 0) {
      this.drawTimer = Math.max(0, this.drawTimer - dt);
      drawOffsetY = -(this.drawTimer / 0.24) * 0.24;
    }

    let reloadDrop = 0;
    let reloadRoll = 0;
    if (this.reloadTimer > 0) {
      this.reloadTimer = Math.max(0, this.reloadTimer - dt);
      const t = 1 - this.reloadTimer / this.reloadDuration;
      const arch = Math.sin(t * Math.PI);
      reloadDrop = -arch * 0.24;
      reloadRoll = arch * 0.5;
    }

    let inspectYaw = 0;
    let inspectRoll = 0;
    let inspectY = 0;
    let knifeFlourish = 0;
    if (this.inspectTimer > 0) {
      this.inspectTimer = Math.max(0, this.inspectTimer - dt);
      const p = 1 - this.inspectTimer / 1.65;
      inspectYaw = Math.sin(p * Math.PI * 2) * 0.42;
      inspectRoll = Math.sin(p * Math.PI) * 0.55;
      inspectY = Math.sin(p * Math.PI) * 0.04;
      knifeFlourish = p * Math.PI * 2;
    }

    const sprintX = -this.sprintProgress * 0.05;
    const sprintY = -this.sprintProgress * 0.04;
    const sprintYaw = this.sprintProgress * 0.28;
    const sprintRoll = this.sprintProgress * 0.32;

    this.rightPivot.position.set(
      this.swayX + bobX + sprintX,
      this.swayY + bobY + drawOffsetY + reloadDrop + inspectY + sprintY,
      this.recoilPos
    );
    this.rightPivot.rotation.set(
      this.recoilPitch,
      inspectYaw + sprintYaw,
      reloadRoll + inspectRoll + sprintRoll
    );

    const knifeBase = new THREE.Vector3().lerpVectors(this.knifeRestPos, this.knifeAdsPos, this.adsProgress);
    let slashX = 0;
    let slashY = 0;
    let slashZ = 0;
    let slashRotZ = 0;
    let slashRotY = 0;
    const arcMat = this.slashArcMesh.material as THREE.MeshBasicMaterial;

    if (this.slashTimer > 0) {
      this.slashTimer = Math.max(0, this.slashTimer - dt);
      const p = 1 - this.slashTimer / 0.28;
      const swing = Math.sin(p * Math.PI);
      slashX = swing * 0.48;
      slashY = swing * 0.16;
      slashZ = -swing * 0.24;
      slashRotZ = -swing * 1.35;
      slashRotY = -swing * 0.75;
      arcMat.opacity = swing * 0.78;
      this.slashArcMesh.scale.setScalar(0.85 + p * 0.45);
      this.slashArcMesh.rotation.z = -0.75 + p * 1.35;
    } else {
      arcMat.opacity = 0;
    }

    const knifeFocusLift = this.currentWeapon === 'knife' ? 0.1 : 0;
    const knifeFocusX = this.currentWeapon === 'knife' ? 0.08 : 0;

    this.leftKnifePivot.position.set(
      knifeBase.x + knifeFocusX + this.swayX * 0.8 - bobX * 0.9 + slashX,
      knifeBase.y + knifeFocusLift + this.swayY * 0.8 + bobY * 0.9 + slashY,
      knifeBase.z + slashZ
    );
    this.leftKnifePivot.rotation.set(
      0.08 + this.sprintProgress * 0.18,
      -0.12 + slashRotY,
      -0.1 + slashRotZ
    );
    this.knifeMeshGroup.rotation.set(0.15, -0.25, -0.35 + knifeFlourish);
  }
}
