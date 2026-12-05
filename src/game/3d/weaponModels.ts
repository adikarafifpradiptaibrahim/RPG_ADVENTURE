import * as THREE from 'three';

/**
 * Procedural 3D Weapon Factory + Enhance Aura (+1 s.d. +15)
 * Performance rules (Intel UHD 620 & Mobile 60 FPS):
 * - ZERO new THREE.PointLight() anywhere.
 * - Uses material emissive + lightweight AdditiveBlending glow sheaths/rings.
 * - All aura meshes set frustumCulled = false so edge-of-screen animations never pop.
 */

interface WeaponPalette {
  blade: number;
  edge: number;
  emissive: number;
  emissiveIntensity: number;
  guard: number;
  grip: number;
  accent: number;
}

const ENHANCE_AURA_COLORS = {
  fire: 0xf97316,
  frost: 0x38bdf8,
  lightning: 0x22d3ee,
  shadow: 0xa855f7,
  gold: 0xfbbf24,
  emerald: 0x34d399,
};

function getAuraColorForStyle(visualStyle: string): number {
  if (visualStyle.includes('ignis') || visualStyle.includes('obsidian') || visualStyle.includes('caldera')) {
    return visualStyle.includes('kodachi') || visualStyle.includes('obsidian_bow')
      ? ENHANCE_AURA_COLORS.shadow
      : ENHANCE_AURA_COLORS.fire;
  }
  if (visualStyle.includes('solaria') || visualStyle.includes('celestial') || visualStyle.includes('jarrus')) {
    return ENHANCE_AURA_COLORS.gold;
  }
  if (visualStyle.includes('frost') || visualStyle.includes('azure') || visualStyle.includes('crystal')) {
    return ENHANCE_AURA_COLORS.frost;
  }
  if (visualStyle.includes('lightning') || visualStyle.includes('astraea')) {
    return ENHANCE_AURA_COLORS.lightning;
  }
  return ENHANCE_AURA_COLORS.frost;
}

function makeWeaponMat(
  color: number,
  options?: {
    metalness?: number;
    roughness?: number;
    emissive?: number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    isBlade?: boolean;
  }
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color,
    metalness: options?.metalness ?? 0.78,
    roughness: options?.roughness ?? 0.25,
    emissive: new THREE.Color(options?.emissive ?? 0x000000),
    emissiveIntensity: options?.emissiveIntensity ?? 0,
    transparent: options?.transparent ?? false,
    opacity: options?.opacity ?? 1,
    flatShading: true,
  });
  return mat;
}

/**
 * Applies +1..+15 visual Enhance Auras without any THREE.PointLight.
 * - +0..+6: Natural weapon finish.
 * - +7..+11: Soft emissive boost + translucent AdditiveBlending aura sheath.
 * - +12..+15: Radiant emissive + pulsing energy sheath + dual lightweight additive aura rings.
 */
function applyEnhanceAuraToWeapon(
  root: THREE.Group,
  enhancementLevel: number,
  auraColorHex: number,
  centerY: number,
  sheathScale: [number, number, number]
) {
  const lv = Math.max(0, Math.min(15, Math.floor(enhancementLevel || 0)));
  if (lv < 7) return;

  const isMythic = lv >= 12;
  const emissiveBoost = isMythic ? 0.68 + (lv - 12) * 0.14 : 0.24 + (lv - 7) * 0.08;
  const auraColor = new THREE.Color(auraColorHex);

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.userData.isSwordBlade || obj.userData.isEnhanceTarget) {
      const mat = obj.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        if (mat.emissive.getHex() === 0x000000) {
          mat.emissive.copy(auraColor);
        } else {
          mat.emissive.lerp(auraColor, 0.35);
        }
        mat.emissiveIntensity = Math.min(1.6, Math.max(mat.emissiveIntensity, 0.2) + emissiveBoost);
        obj.userData.baseEmissiveIntensity = mat.emissiveIntensity;
      }
    }
  });

  // Translucent additive plasma sheath around the active blade / focal crystal
  const sheathMat = new THREE.MeshBasicMaterial({
    color: auraColorHex,
    transparent: true,
    opacity: isMythic ? 0.34 : 0.19,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sheathGeo = new THREE.CylinderGeometry(
    sheathScale[0] * 0.65,
    sheathScale[0],
    sheathScale[1],
    6,
    1,
    true
  );
  const sheathMesh = new THREE.Mesh(sheathGeo, sheathMat);
  sheathMesh.position.set(0, centerY, 0);
  sheathMesh.scale.set(1, 1, sheathScale[2]);
  sheathMesh.frustumCulled = false;
  sheathMesh.userData.isEnhanceAura = true;
  sheathMesh.userData.baseOpacity = sheathMat.opacity;
  root.add(sheathMesh);

  if (isMythic) {
    // 2 lightweight additive energy rings (0 PointLights)
    for (let i = 0; i < 2; i++) {
      const ringGeo = new THREE.TorusGeometry(0.11 + i * 0.045, 0.011, 6, 18);
      const ringMat = new THREE.MeshBasicMaterial({
        color: i === 0 ? auraColorHex : 0xffffff,
        transparent: true,
        opacity: 0.72 - i * 0.15,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(0, centerY + (i === 0 ? -0.05 : 0.12), 0);
      ring.rotation.x = Math.PI / 2 + (i === 0 ? 0.28 : -0.32);
      ring.rotation.y = i * 0.8;
      ring.frustumCulled = false;
      ring.userData.isEnhanceAura = true;
      ring.userData.enhanceRingIndex = i;
      ring.userData.baseOpacity = ringMat.opacity;
      root.add(ring);
    }
  }
}

/**
 * Lightweight frame updater for +7..+15 weapon aura meshes. Zero heap allocations.
 */
export function animateWeaponEnhanceAuras(root: THREE.Object3D | undefined | null, elapsedSec: number) {
  if (!root) return;
  root.traverse((obj) => {
    if (!obj.userData?.isEnhanceAura) return;
    if (obj instanceof THREE.Mesh) {
      const ringIdx = obj.userData.enhanceRingIndex;
      if (typeof ringIdx === 'number') {
        const dir = ringIdx === 0 ? 1 : -1;
        obj.rotation.z = elapsedSec * 2.4 * dir;
        obj.rotation.y = Math.sin(elapsedSec * 1.7 + ringIdx) * 0.45;
        const pulse = 1 + Math.sin(elapsedSec * 5 + ringIdx * 1.6) * 0.09;
        obj.scale.set(pulse, pulse, pulse);
      } else if (obj.material instanceof THREE.MeshBasicMaterial) {
        const base = typeof obj.userData.baseOpacity === 'number' ? obj.userData.baseOpacity : 0.24;
        obj.material.opacity = base * (0.82 + 0.26 * Math.sin(elapsedSec * 5.2));
      }
    }
  });
}

function buildKnightSwordMesh(visualStyle: string, enhancementLevel: number): THREE.Group {
  const root = new THREE.Group();
  root.name = `Weapon_${visualStyle}`;

  const palettes: Record<string, WeaponPalette> = {
    knight_iron: {
      blade: 0xcbd5e1,
      edge: 0xe2e8f0,
      emissive: 0x000000,
      emissiveIntensity: 0,
      guard: 0x64748b,
      grip: 0x5d4037,
      accent: 0x94a3b8,
    },
    knight_valkragor: {
      blade: 0x94a3b8,
      edge: 0xf1f5f9,
      emissive: 0x475569,
      emissiveIntensity: 0.12,
      guard: 0xb45309,
      grip: 0x451a03,
      accent: 0xd97706,
    },
    knight_azure_claymore: {
      blade: 0x38bdf8,
      edge: 0xe0f2fe,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      guard: 0xe2e8f0,
      grip: 0x1e3a8a,
      accent: 0x7dd3fc,
    },
    knight_obsidian_greatsword: {
      blade: 0x1c1917,
      edge: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.65,
      guard: 0x292524,
      grip: 0x450a0a,
      accent: 0xfb923c,
    },
    knight_ignis_emberblade: {
      blade: 0x991b1b,
      edge: 0xfacc15,
      emissive: 0xef4444,
      emissiveIntensity: 0.72,
      guard: 0xf59e0b,
      grip: 0x270909,
      accent: 0xfef08a,
    },
    knight_celestial_runeblade: {
      blade: 0xf8fafc,
      edge: 0x38bdf8,
      emissive: 0x60a5fa,
      emissiveIntensity: 0.72,
      guard: 0xfbbf24,
      grip: 0x1e40af,
      accent: 0xfde047,
    },
  };

  const p = palettes[visualStyle] || palettes.knight_iron;
  const matGrip = makeWeaponMat(p.grip, { metalness: 0.15, roughness: 0.78 });
  const matGuard = makeWeaponMat(p.guard, { metalness: 0.85, roughness: 0.25 });
  const matAccent = makeWeaponMat(p.accent, {
    metalness: 0.7,
    roughness: 0.2,
    emissive: p.emissive,
    emissiveIntensity: p.emissiveIntensity * 0.9,
  });
  const matBlade = makeWeaponMat(p.blade, {
    metalness: visualStyle === 'knight_azure_claymore' ? 0.35 : 0.85,
    roughness: 0.18,
    emissive: p.emissive,
    emissiveIntensity: p.emissiveIntensity,
    transparent: visualStyle === 'knight_azure_claymore',
    opacity: visualStyle === 'knight_azure_claymore' ? 0.92 : 1,
  });
  const matEdge = makeWeaponMat(p.edge, {
    metalness: 0.9,
    roughness: 0.12,
    emissive: p.emissive,
    emissiveIntensity: p.emissiveIntensity * 1.15,
  });

  // Hilt + Pommel
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.27, 8), matGrip);
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), matGuard);
  pommel.position.y = -0.155;
  root.add(grip, pommel);

  const isGreatsword =
    visualStyle === 'knight_azure_claymore' ||
    visualStyle === 'knight_obsidian_greatsword' ||
    visualStyle === 'knight_ignis_emberblade' ||
    visualStyle === 'knight_celestial_runeblade';

  // Crossguard
  const guardWidth = isGreatsword ? 0.44 : 0.38;
  const crossguard = new THREE.Mesh(new THREE.BoxGeometry(guardWidth, 0.072, 0.086), matGuard);
  crossguard.position.y = 0.13;
  root.add(crossguard);

  const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), matAccent);
  coreGem.position.set(0, 0.13, 0.046);
  coreGem.scale.set(1.0, 1.0, 0.55);
  coreGem.userData.isSwordBlade = true;
  root.add(coreGem);

  // Guard wings for high-tier blades
  if (isGreatsword || visualStyle === 'knight_valkragor') {
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.042, 0.052), matAccent);
      wing.position.set(side * (guardWidth * 0.54), 0.16, 0);
      wing.rotation.z = side * 0.42;
      root.add(wing);
    });
  }

  // Heroic Broadsword Proportions matching Knight character scale (starter sword never looks short/tiny)
  const bladeLength = isGreatsword ? 1.24 : 1.06;
  const bladeWidth =
    visualStyle === 'knight_obsidian_greatsword' ? 0.16 : isGreatsword ? 0.135 : 0.12;
  const coreWidth = bladeWidth * 0.62;
  const coreThickness = 0.028;
  const edgeThickness = 0.018;

  const bladeCore = new THREE.Mesh(new THREE.BoxGeometry(coreWidth, bladeLength, coreThickness), matBlade);
  bladeCore.name = 'Blade';
  bladeCore.position.y = 0.15 + bladeLength * 0.5;
  bladeCore.userData.isBlade = true;
  bladeCore.userData.isSwordBlade = true;
  bladeCore.userData.baseEmissiveIntensity = matBlade.emissiveIntensity;

  const bladeCoreTip = new THREE.Mesh(
    new THREE.ConeGeometry(coreWidth / Math.SQRT2, 0.20, 4),
    matBlade
  );
  bladeCoreTip.position.y = 0.15 + bladeLength + 0.10;
  bladeCoreTip.rotation.y = Math.PI / 4;
  bladeCoreTip.scale.set(1.0, 1.0, coreThickness / coreWidth);
  bladeCoreTip.userData.isSwordBlade = true;
  bladeCoreTip.userData.baseEmissiveIntensity = matBlade.emissiveIntensity;

  const bladeEdge = new THREE.Mesh(new THREE.BoxGeometry(bladeWidth, bladeLength, edgeThickness), matEdge);
  bladeEdge.position.y = 0.15 + bladeLength * 0.5;
  bladeEdge.userData.isSwordBlade = true;
  bladeEdge.userData.baseEmissiveIntensity = matEdge.emissiveIntensity;

  // Flush 4-sided pyramid tip: exact width = bladeWidth, exact thickness = edgeThickness (0% arrowhead bulge from side)
  const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(bladeWidth / Math.SQRT2, 0.22, 4), matEdge);
  bladeTip.name = 'BladeTip';
  bladeTip.position.y = 0.15 + bladeLength + 0.11;
  bladeTip.rotation.y = Math.PI / 4;
  bladeTip.scale.set(1.0, 1.0, edgeThickness / bladeWidth);
  bladeTip.userData.isBlade = true;
  bladeTip.userData.isSwordBlade = true;
  bladeTip.userData.baseEmissiveIntensity = matEdge.emissiveIntensity;

  root.add(bladeCore, bladeCoreTip, bladeEdge, bladeTip);

  // Style-specific signature silhouettes
  if (visualStyle === 'knight_obsidian_greatsword') {
    // Magma vein glowing spine + notched obsidian teeth
    for (let i = 0; i < 3; i++) {
      const vein = new THREE.Mesh(new THREE.BoxGeometry(bladeWidth * 1.12, 0.075, 0.042), matAccent);
      vein.position.y = 0.42 + i * (bladeLength * 0.26);
      vein.rotation.z = i % 2 === 0 ? 0.25 : -0.25;
      vein.userData.isSwordBlade = true;
      root.add(vein);
    }
  } else if (visualStyle === 'knight_ignis_emberblade') {
    // Flaming dragon serrated teeth along both edges (flattened to blade plane)
    for (let i = 0; i < 4; i++) {
      const flameTooth = new THREE.Mesh(new THREE.ConeGeometry(0.032 / Math.SQRT2, 0.10, 4), matAccent);
      const side = i % 2 === 0 ? 1 : -1;
      flameTooth.position.set(side * (bladeWidth * 0.56), 0.36 + i * (bladeLength * 0.21), 0);
      flameTooth.rotation.set(0, Math.PI / 4, -side * 0.65);
      flameTooth.scale.set(1.0, 1.0, 0.018 / 0.032);
      flameTooth.userData.isSwordBlade = true;
      root.add(flameTooth);
    }
  } else if (visualStyle === 'knight_celestial_runeblade') {
    // Floating sacred sun-halo above crossguard
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.015, 6, 16), matAccent);
    halo.position.y = 0.29;
    halo.userData.isSwordBlade = true;
    root.add(halo);
  }

  applyEnhanceAuraToWeapon(
    root,
    enhancementLevel,
    getAuraColorForStyle(visualStyle),
    0.17 + bladeLength * 0.52,
    [0.11, bladeLength * 0.96, 0.5]
  );

  return root;
}

function buildMageStaffMesh(visualStyle: string, enhancementLevel: number): THREE.Group {
  const root = new THREE.Group();
  root.name = `Weapon_${visualStyle}`;

  const shaftColors: Record<string, { shaft: number; metal: number; crystal: number; glow: number }> = {
    mage_scholar_wood: { shaft: 0x6d4c41, metal: 0xd97706, crystal: 0x38bdf8, glow: 0x0284c7 },
    mage_lightning_crystal: { shaft: 0x1e293b, metal: 0x38bdf8, crystal: 0x22d3ee, glow: 0x06b6d4 },
    mage_titan_frost: { shaft: 0x334155, metal: 0xbae6fd, crystal: 0x7dd3fc, glow: 0x0ea5e9 },
    mage_solaria_sun: { shaft: 0x78350f, metal: 0xfbbf24, crystal: 0xfef08a, glow: 0xf59e0b },
    mage_ignis_primal: { shaft: 0x1c1917, metal: 0xf97316, crystal: 0xfef08a, glow: 0xdc2626 },
    mage_astral_cosmos: { shaft: 0x3b0764, metal: 0xe879f9, crystal: 0xf0abfc, glow: 0xa855f7 },
  };
  const pal = shaftColors[visualStyle] || shaftColors.mage_scholar_wood;

  const matShaft = makeWeaponMat(pal.shaft, { metalness: 0.35, roughness: 0.55 });
  const matMetal = makeWeaponMat(pal.metal, {
    metalness: 0.85,
    roughness: 0.22,
    emissive: pal.glow,
    emissiveIntensity: 0.22,
  });
  const matCrystal = makeWeaponMat(pal.crystal, {
    metalness: 0.2,
    roughness: 0.1,
    emissive: pal.glow,
    emissiveIntensity: 0.95,
    transparent: true,
    opacity: 0.94,
  });

  // Main shaft (centered along +Y like MageModel MageStaff)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 1.48, 8), matShaft);
  shaft.position.y = 0.16;
  const buttCap = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.14, 6), matMetal);
  buttCap.position.y = -0.62;
  buttCap.rotation.x = Math.PI;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.012, 6, 12), matMetal);
  collar.position.y = 0.86;
  collar.rotation.x = Math.PI / 2;
  root.add(shaft, buttCap, collar);

  // Crown variations per Mage staff style
  if (visualStyle === 'mage_solaria_sun') {
    const sunArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.018, 6, 14, Math.PI * 1.35),
      matMetal
    );
    sunArc.position.y = 1.1;
    sunArc.rotation.z = -Math.PI * 0.18;
    root.add(sunArc);
  } else if (visualStyle === 'mage_ignis_primal' || visualStyle === 'mage_titan_frost') {
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3;
      const prong = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.22, 5), matMetal);
      prong.position.set(Math.cos(ang) * 0.09, 1.0, Math.sin(ang) * 0.09);
      prong.rotation.z = -Math.cos(ang) * 0.4;
      prong.rotation.x = Math.sin(ang) * 0.4;
      root.add(prong);
    }
  } else {
    [-1, 1].forEach((s) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.03), matMetal);
      arm.position.set(s * 0.065, 0.99, 0);
      arm.rotation.z = -s * 0.35;
      root.add(arm);
    });
  }

  // Named floating crystal & rune ring so MageModel walk/skill animation keeps spinning them!
  const orbMesh = new THREE.Mesh(
    visualStyle === 'mage_solaria_sun'
      ? new THREE.OctahedronGeometry(0.095, 1)
      : new THREE.OctahedronGeometry(0.095, 0),
    matCrystal
  );
  orbMesh.name = 'StaffFloatingCrystal';
  orbMesh.position.y = 1.15;
  orbMesh.userData.isEnhanceTarget = true;
  orbMesh.userData.baseEmissiveIntensity = matCrystal.emissiveIntensity;

  const orbRing = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.011, 6, 18), matMetal);
  orbRing.name = 'StaffFloatingRuneRing';
  orbRing.position.y = 1.15;
  orbRing.rotation.x = Math.PI * 0.35;
  orbRing.userData.isEnhanceTarget = true;

  root.add(orbMesh, orbRing);

  applyEnhanceAuraToWeapon(
    root,
    enhancementLevel,
    getAuraColorForStyle(visualStyle),
    1.15,
    [0.14, 0.36, 1]
  );

  return root;
}

function buildDaggerMesh(visualStyle: string, enhancementLevel: number): THREE.Group {
  const root = new THREE.Group();
  root.name = 'HandDagger';

  const dPalettes: Record<string, WeaponPalette> = {
    rogue_iron_dagger: {
      blade: 0xd1d5db,
      edge: 0xf8fafc,
      emissive: 0x000000,
      emissiveIntensity: 0,
      guard: 0xb45309,
      grip: 0x3f2e21,
      accent: 0x9ca3af,
    },
    rogue_shadow_dagger: {
      blade: 0x1e293b,
      edge: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.55,
      guard: 0x0f172a,
      grip: 0x18181b,
      accent: 0x6ee7b7,
    },
    rogue_frost_dagger: {
      blade: 0x38bdf8,
      edge: 0xe0f2fe,
      emissive: 0x0284c7,
      emissiveIntensity: 0.62,
      guard: 0x94a3b8,
      grip: 0x1e3a8a,
      accent: 0xbae6fd,
    },
    rogue_jarrus_dagger: {
      blade: 0xd97706,
      edge: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
      guard: 0x78350f,
      grip: 0x451a03,
      accent: 0x34d399,
    },
    rogue_obsidian_kodachi: {
      blade: 0x18181b,
      edge: 0xc084fc,
      emissive: 0x9333ea,
      emissiveIntensity: 0.78,
      guard: 0x3f3f46,
      grip: 0x09090b,
      accent: 0xe879f9,
    },
    rogue_ignis_dagger: {
      blade: 0x7f1d1d,
      edge: 0xfb923c,
      emissive: 0xef4444,
      emissiveIntensity: 0.85,
      guard: 0xf59e0b,
      grip: 0x1c1917,
      accent: 0xfef08a,
    },
  };

  const p = dPalettes[visualStyle] || dPalettes.rogue_iron_dagger;
  const matGrip = makeWeaponMat(p.grip, { metalness: 0.15, roughness: 0.8 });
  const matGuard = makeWeaponMat(p.guard, { metalness: 0.85, roughness: 0.25 });
  const matBlade = makeWeaponMat(p.blade, {
    metalness: 0.85,
    roughness: 0.16,
    emissive: p.emissive,
    emissiveIntensity: p.emissiveIntensity,
  });
  const matEdge = makeWeaponMat(p.edge, {
    metalness: 0.9,
    roughness: 0.12,
    emissive: p.emissive,
    emissiveIntensity: p.emissiveIntensity * 1.1,
  });

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.14, 0.032), matGrip);
  const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.038, 0.044), matGuard);
  pommel.position.y = -0.095;
  const guard = new THREE.Mesh(
    new THREE.BoxGeometry(visualStyle === 'rogue_obsidian_kodachi' ? 0.11 : 0.088, 0.022, 0.042),
    matGuard
  );
  guard.position.y = 0.055;
  root.add(handle, pommel, guard);

  const isKodachi = visualStyle === 'rogue_obsidian_kodachi';
  const bladeLen = isKodachi ? 0.34 : 0.22;
  const dCoreW = 0.042;
  const dCoreT = 0.015;
  const dEdgeW = 0.052;
  const dEdgeT = 0.008;

  const bladeCore = new THREE.Mesh(new THREE.BoxGeometry(dCoreW, bladeLen, dCoreT), matBlade);
  bladeCore.position.y = 0.06 + bladeLen * 0.5;
  if (visualStyle === 'rogue_jarrus_dagger') {
    bladeCore.rotation.z = 0.11; // Curved sandfang fang angle
  }
  bladeCore.userData.isEnhanceTarget = true;

  const coreTip = new THREE.Mesh(new THREE.ConeGeometry(dCoreW / Math.SQRT2, 0.095, 4), matBlade);
  coreTip.position.set(visualStyle === 'rogue_jarrus_dagger' ? -0.018 : 0, 0.06 + bladeLen + 0.0475, 0);
  coreTip.rotation.y = Math.PI / 4;
  coreTip.scale.set(1.0, 1.0, dCoreT / dCoreW);
  coreTip.userData.isEnhanceTarget = true;

  const bladeEdge = new THREE.Mesh(new THREE.BoxGeometry(dEdgeW, bladeLen, dEdgeT), matEdge);
  bladeEdge.position.y = 0.06 + bladeLen * 0.5;
  if (visualStyle === 'rogue_jarrus_dagger') {
    bladeEdge.rotation.z = 0.11;
  }
  bladeEdge.userData.isEnhanceTarget = true;

  const tip = new THREE.Mesh(new THREE.ConeGeometry(dEdgeW / Math.SQRT2, 0.11, 4), matEdge);
  tip.position.set(visualStyle === 'rogue_jarrus_dagger' ? -0.018 : 0, 0.06 + bladeLen + 0.055, 0);
  tip.rotation.y = Math.PI / 4;
  tip.scale.set(1.0, 1.0, dEdgeT / dEdgeW);
  tip.userData.isEnhanceTarget = true;

  root.add(bladeCore, coreTip, bladeEdge, tip);

  applyEnhanceAuraToWeapon(
    root,
    enhancementLevel,
    getAuraColorForStyle(visualStyle),
    0.08 + bladeLen * 0.55,
    [0.045, bladeLen + 0.08, 0.45]
  );

  return root;
}

function buildBowMesh(visualStyle: string, enhancementLevel: number, includeArrow: boolean): THREE.Group {
  const bow = new THREE.Group();
  bow.name = 'SegmentedBow';

  const bowPalettes: Record<string, { limb: number; trim: number; string: number; emissive: number }> = {
    rogue_wood_bow: { limb: 0x6d4c41, trim: 0x92400e, string: 0xf5f5f4, emissive: 0x000000 },
    rogue_astraea_bow: { limb: 0xcbd5e1, trim: 0x22d3ee, string: 0x67e8f9, emissive: 0x0891b2 },
    rogue_crystal_bow: { limb: 0x38bdf8, trim: 0xe0f2fe, string: 0xbae6fd, emissive: 0x0284c7 },
    rogue_jarrus_bow: { limb: 0xfde68a, trim: 0xd97706, string: 0xfef08a, emissive: 0xb45309 },
    rogue_obsidian_bow: { limb: 0x18181b, trim: 0xa855f7, string: 0xe879f9, emissive: 0x7e22ce },
    rogue_caldera_bow: { limb: 0x7f1d1d, trim: 0xf97316, string: 0xfef08a, emissive: 0xdc2626 },
  };

  const p = bowPalettes[visualStyle] || bowPalettes.rogue_wood_bow;
  const matLimb = makeWeaponMat(p.limb, {
    metalness: visualStyle === 'rogue_wood_bow' ? 0.1 : 0.72,
    roughness: 0.3,
    emissive: p.emissive,
    emissiveIntensity: p.emissive ? 0.35 : 0,
  });
  const matTrim = makeWeaponMat(p.trim, {
    metalness: 0.8,
    roughness: 0.2,
    emissive: p.emissive,
    emissiveIntensity: p.emissive ? 0.75 : 0,
  });
  const matString = new THREE.LineBasicMaterial({ color: p.string });

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.28, 0.065), matTrim);
  handle.userData.isEnhanceTarget = true;
  bow.add(handle);

  const limbTop = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.05), matLimb);
  limbTop.position.set(0, 0.24, -0.06);
  limbTop.rotation.x = -0.45;
  limbTop.userData.isEnhanceTarget = true;

  const limbBottom = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.05), matLimb);
  limbBottom.position.set(0, -0.24, -0.06);
  limbBottom.rotation.x = 0.45;
  limbBottom.userData.isEnhanceTarget = true;

  const tipTop = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.04), matTrim);
  tipTop.position.set(0, 0.44, 0.01);
  tipTop.rotation.x = 0.65;
  tipTop.userData.isEnhanceTarget = true;

  const tipBottom = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.04), matTrim);
  tipBottom.position.set(0, -0.44, 0.01);
  tipBottom.rotation.x = -0.65;
  tipBottom.userData.isEnhanceTarget = true;

  const stringGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0.52, 0.07),
    new THREE.Vector3(0, 0, 0.01),
    new THREE.Vector3(0, -0.52, 0.07),
  ]);
  const bowString = new THREE.Line(stringGeo, matString);
  bow.add(limbTop, limbBottom, tipTop, tipBottom, bowString);

  if (includeArrow) {
    const arrowGroup = new THREE.Group();
    arrowGroup.name = 'BowArrow';
    arrowGroup.visible = false;

    const arrowMatShaft = new THREE.MeshBasicMaterial({ color: p.trim });
    const arrowMatHead = new THREE.MeshBasicMaterial({ color: p.string });
    const arrowShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.66, 6), arrowMatShaft);
    arrowShaft.rotation.x = Math.PI / 2;
    arrowShaft.position.set(0, 0, -0.22);

    const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.1, 4), arrowMatHead);
    arrowHead.rotation.x = -Math.PI / 2;
    arrowHead.position.set(0, 0, -0.58);

    const vortexGroup = new THREE.Group();
    vortexGroup.name = 'ArrowVortex';
    vortexGroup.position.set(0, 0, -0.54);
    vortexGroup.visible = false;

    const vMat = new THREE.MeshBasicMaterial({
      color: p.emissive || p.string,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 16), vMat);
    const ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 6, 12), vMat);
    vortexGroup.add(ringOuter, ringInner);

    arrowGroup.add(arrowShaft, arrowHead, vortexGroup);
    bow.add(arrowGroup);
  }

  applyEnhanceAuraToWeapon(
    bow,
    enhancementLevel,
    getAuraColorForStyle(visualStyle),
    0,
    [0.08, 0.92, 0.65]
  );

  return bow;
}

/**
 * Main factory creating a complete procedural 3D weapon group for any catalog visualStyle.
 */
export function createWeaponMesh(
  visualStyle: string,
  enhancementLevel = 0,
  options?: { includeArrow?: boolean }
): THREE.Group {
  if (visualStyle.startsWith('mage_')) {
    return buildMageStaffMesh(visualStyle, enhancementLevel);
  }
  if (visualStyle.endsWith('_dagger') || visualStyle.includes('kodachi')) {
    return buildDaggerMesh(visualStyle, enhancementLevel);
  }
  if (visualStyle.endsWith('_bow')) {
    return buildBowMesh(visualStyle, enhancementLevel, Boolean(options?.includeArrow));
  }
  return buildKnightSwordMesh(visualStyle, enhancementLevel);
}
