import * as THREE from 'three';
import { WorldCollider } from './world';
import {
  createImperialThroneMesh,
  createImperialKnightStatueMesh,
  createImperialBanquetTableMesh,
  createImperialWarTableMesh,
  createWeaponRackMesh,
  createGrandMageEldrinMesh,
  createSorceressMayaMesh,
  createArchmagePyroMesh,
} from './models';
import { createNpcModel, NpcArchetype } from './npcModels';
import { NpcWorkActivity } from '../data/npcs';
import { soundManager } from '../audio';
import { yieldToMain } from '../utils/asyncLoader';
const _interiorRaycaster = new THREE.Raycaster();
const _interiorRayOrigin = new THREE.Vector3();
const _interiorDownVec = new THREE.Vector3(0, -1, 0);

// ============================================================================
// CENTRAL SHARED INTERIOR MATERIAL PALETTE (0% SHADER COMPILATION ON ENTRY)
// ============================================================================

const sharedStdMatPool = new Map<string, THREE.MeshStandardMaterial>();
const sharedLamMatPool = new Map<string, THREE.MeshLambertMaterial>();
const sharedBasicMatPool = new Map<string, THREE.MeshBasicMaterial>();

function sharedInteriorStdMat(opts: {
  color: number;
  roughness?: number;
  metalness?: number;
  flatShading?: boolean;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
  emissive?: number;
  emissiveIntensity?: number;
}): THREE.MeshStandardMaterial {
  const r = opts.roughness ?? 0.7;
  const m = opts.metalness ?? 0.0;
  const fs = Boolean(opts.flatShading);
  const side = opts.side ?? THREE.FrontSide;
  const tr = Boolean(opts.transparent);
  const op = opts.opacity ?? 1.0;
  const em = opts.emissive ?? -1;
  const ei = opts.emissiveIntensity ?? 0;
  const key = `std:${opts.color.toString(16)}:${r.toFixed(2)}:${m.toFixed(2)}:${fs ? 1 : 0}:${side}:${tr ? 1 : 0}:${op.toFixed(2)}:${em}:${ei.toFixed(2)}`;
  let mat = sharedStdMatPool.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: opts.color,
      roughness: r,
      metalness: m,
      flatShading: fs,
      side,
      transparent: tr,
      opacity: op,
      ...(em >= 0 ? { emissive: em, emissiveIntensity: ei || 1 } : {}),
    });
    sharedStdMatPool.set(key, mat);
  }
  return mat;
}

function sharedInteriorLamMat(opts: {
  color: number;
  flatShading?: boolean;
  side?: THREE.Side;
}): THREE.MeshLambertMaterial {
  const fs = Boolean(opts.flatShading);
  const side = opts.side ?? THREE.FrontSide;
  const key = `lam:${opts.color.toString(16)}:${fs ? 1 : 0}:${side}`;
  let mat = sharedLamMatPool.get(key);
  if (!mat) {
    mat = new THREE.MeshLambertMaterial({
      color: opts.color,
      flatShading: fs,
      side,
    });
    sharedLamMatPool.set(key, mat);
  }
  return mat;
}

function sharedInteriorBasicMat(opts: {
  color: number;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
  depthWrite?: boolean;
}): THREE.MeshBasicMaterial {
  const side = opts.side ?? THREE.FrontSide;
  const tr = Boolean(opts.transparent);
  const op = opts.opacity ?? 1.0;
  const dw = opts.depthWrite ?? true;
  const key = `bas:${opts.color.toString(16)}:${side}:${tr ? 1 : 0}:${op.toFixed(2)}:${dw ? 1 : 0}`;
  let mat = sharedBasicMatPool.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      color: opts.color,
      side,
      transparent: tr,
      opacity: op,
      depthWrite: dw,
    });
    sharedBasicMatPool.set(key, mat);
  }
  return mat;
}

/**
 * Canonical shader-permutation material set compiled during initial LoadingScreen
 * so entering Mage Tower or any Palace compiles 0 new WebGL shader programs.
 */
export function getInteriorShaderWarmupMaterials(): THREE.Material[] {
  return [
    sharedInteriorStdMat({ color: 0x475569, roughness: 0.8, metalness: 0.1, flatShading: true }),
    sharedInteriorStdMat({ color: 0xf8fafc, roughness: 0.25, metalness: 0.1, flatShading: false }),
    sharedInteriorStdMat({ color: 0x2a3252, roughness: 0.75, side: THREE.DoubleSide }),
    sharedInteriorStdMat({ color: 0x38bdf8, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.38 }),
    sharedInteriorStdMat({ color: 0x0284c7, roughness: 0.25, emissive: 0x0369a1, emissiveIntensity: 0.45 }),
    sharedInteriorLamMat({ color: 0x5d3b24, flatShading: true }),
    sharedInteriorLamMat({ color: 0xfef3c7, flatShading: false }),
    sharedInteriorLamMat({ color: 0x991b1b, side: THREE.DoubleSide }),
    sharedInteriorBasicMat({ color: 0x38bdf8 }),
    sharedInteriorBasicMat({ color: 0x263869, side: THREE.DoubleSide }),
    sharedInteriorBasicMat({ color: 0x0f172a, side: THREE.BackSide }),
    sharedInteriorBasicMat({ color: 0xfbbf24, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
  ];
}

export interface Transform {
  x: number;
  y: number;
  z: number;
  rotationY?: number;
}

export interface InteriorNPCData {
  id: string;
  name: string;
  nameId: string;
  role: string;
  archetype?: NpcArchetype;
  interactable?: boolean;
  workActivity?: NpcWorkActivity;
  workTarget?: [number, number];
  shopType?: 'blacksmith' | 'potions' | 'equipment' | 'general' | 'mystic';
  questIds?: string[];
  group: THREE.Group;
  position: [number, number, number];
  dialogueId: string;
  icon?: string;
}

export interface InteriorChestData {
  id: string;
  group: THREE.Group;
  lid: THREE.Group;
  opened: boolean;
  position: [number, number, number];
}

export interface InteriorTrainingDummySpawn {
  id: string;
  name: string;
  nameId: string;
  x: number;
  y: number;
  z: number;
}

export interface InteriorDoor {
  id: string;
  label: string;
  pivot: THREE.Group;
  centerWorldPos: [number, number, number];
  closedAngle: number;
  openAngle: number;
  currentAngle: number;
  isOpen: boolean;
  manualHold?: boolean;
  collider: WorldCollider;
  closedMaxY: number;
}

export type InteriorStairZone =
  | {
      kind: 'linear';
      label?: string;
      minX: number;
      maxX: number;
      minZ: number;
      maxZ: number;
      startY: number;
      endY: number;
      axis: 'x' | 'z';
      startCoord: number;
      endCoord: number;
    }
  | {
      kind: 'spiral';
      label?: string;
      centerX: number;
      centerZ: number;
      minR: number;
      maxR: number;
      startAngle: number;
      endAngle: number;
      startY: number;
      endY: number;
    };

export interface InteriorPortalDef {
  id: string;
  roomId: string;
  kind: 'enter' | 'exit' | 'floor';
  label: string;
  promptText: string;
  toastText: string;
  targetRoomId: string | null; // null = return to exterior
  markerPos: Transform;
  spawnPos: Transform;
  triggerRadius: number;
  autoRadius: number;
  colorHex: number;
  markerMesh: THREE.Group;
  arrowGroup: THREE.Group;
  outerRing: THREE.Mesh;
  innerDisc: THREE.Mesh;
}

export interface InteriorRoomInfoPayload {
  id: string;
  roomName: string;
  floorLabel: string;
  localX: number;
  localZ: number;
  canExit: boolean;
}

export interface InteriorRoom {
  id: string;
  name: string;
  exteriorName: string;
  rootGroup: THREE.Group;
  origin: Transform;
  baseFloorY: number;
  minFloorY: number;
  maxCeilingY: number;
  dimensions: { width: number; depth: number; height: number; radius?: number };
  colliders: WorldCollider[];
  walkableMeshes: THREE.Mesh[];
  npcs: InteriorNPCData[];
  chests: InteriorChestData[];
  doors?: InteriorDoor[];
  stairZones?: InteriorStairZone[];
  trainingDummySpawns?: InteriorTrainingDummySpawn[];
  ambientSkyHex: number;
  ambientGroundHex: number;
  ambientIntensity: number;
  hemiIntensity: number;
  dirIntensity: number;
  bgHex: number;
  fogHex: number;
  animatedParts: Array<{
    mesh: THREE.Object3D;
    mode: 'spinY' | 'bobY' | 'tiltSpin';
    speed: number;
    baseY: number;
    phase: number;
  }>;
  getFallbackFloorY: (worldX: number, worldY: number, worldZ: number) => number;
  getFloorHeight: (worldX: number, currentY: number, worldZ: number) => number;
  getFloorLabel: (worldY: number) => string;
  clampInsideWalls: (worldX: number, worldZ: number, playerRadius: number) => { x: number; z: number };
  clampCameraPosition: (camPos: THREE.Vector3, anchorY?: number) => void;
}

export interface EntrancePortalConfig {
  id: string;
  roomId: string;
  label: string;
  exteriorDoorPos: Transform;
  exteriorReturnSpawn: Transform;
  colorHex?: number;
}

export interface DoorMarkerParts {
  group: THREE.Group;
  arrowGroup: THREE.Group;
  outerRing: THREE.Mesh;
  innerDisc: THREE.Mesh;
}

// ============================================================================
// 1. ICONIC GTA SAN ANDREAS / GTA 3 TELEPORT MARKER BUILDER
// Glowing gold / cyan rotating floor ring + bobbing vertical arrow beacon
// ============================================================================

export function createDoorMarkerMesh(
  label: string,
  colorHex = 0xfbbf24
): DoorMarkerParts {
  const group = new THREE.Group();
  group.name = `gta_marker_${label}`;
  group.userData.nonWalkable = true;

  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const discMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const arrowMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.92,
  });

  // Ground Outer Glowing Ring
  const outerRing = new THREE.Mesh(new THREE.RingGeometry(1.02, 1.45, 28), ringMat);
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.08;
  outerRing.userData.nonWalkable = true;
  group.add(outerRing);

  // Inner Pulsing Beacon Pad
  const innerDisc = new THREE.Mesh(new THREE.CircleGeometry(0.96, 24), discMat);
  innerDisc.rotation.x = -Math.PI / 2;
  innerDisc.position.y = 0.07;
  innerDisc.userData.nonWalkable = true;
  group.add(innerDisc);

  // Floating Inverted Arrow pointing down onto center of marker
  const arrowGroup = new THREE.Group();
  arrowGroup.position.y = 1.65;
  arrowGroup.userData.nonWalkable = true;

  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.85, 6), arrowMat);
  cone.rotation.x = Math.PI;
  cone.position.y = -0.35;
  cone.userData.nonWalkable = true;

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.55, 6), arrowMat);
  shaft.position.y = 0.3;
  shaft.userData.nonWalkable = true;

  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 20), arrowMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.75;
  halo.userData.nonWalkable = true;

  arrowGroup.add(cone, shaft, halo);
  group.add(arrowGroup);

  return { group, arrowGroup, outerRing, innerDisc };
}

// ============================================================================
// 2. REUSABLE ARCHITECTURAL & FURNITURE HELPERS (LOW OVERHEAD, ZERO DYNAMIC POINTLIGHTS)
// ============================================================================

const sharedInvisibleRampMat = new THREE.MeshBasicMaterial({
  transparent: true,
  opacity: 0,
  depthWrite: false,
  colorWrite: false,
  side: THREE.DoubleSide,
});

function addBoxWall(
  parent: THREE.Group,
  colliders: WorldCollider[],
  origin: Transform,
  w: number,
  h: number,
  d: number,
  lx: number,
  ly: number,
  lz: number,
  mat: THREE.Material,
  label: string
): THREE.Mesh {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  wall.position.set(lx, ly, lz);
  wall.receiveShadow = true;
  wall.userData.nonWalkable = true;
  parent.add(wall);
  colliders.push({
    type: 'box',
    minX: origin.x + lx - w * 0.5,
    maxX: origin.x + lx + w * 0.5,
    minZ: origin.z + lz - d * 0.5,
    maxZ: origin.z + lz + d * 0.5,
    minY: origin.y + ly - h * 0.5,
    maxY: origin.y + ly + h * 0.5 + 0.35,
    label,
  });
  return wall;
}

function addWalkableSlab(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  lx: number,
  ly: number,
  lz: number,
  mat: THREE.Material,
  _label: string
): THREE.Mesh {
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  slab.position.set(lx, ly, lz);
  slab.receiveShadow = true;
  slab.userData.walkableSurface = true;
  parent.add(slab);
  return slab;
}

function addStaircase(
  parent: THREE.Group,
  width: number,
  steps: number,
  startY: number,
  endY: number,
  startZ: number,
  endZ: number,
  centerX: number,
  stepMat: THREE.Material,
  trimMat: THREE.Material,
  railMat: THREE.Material,
  solidInfo?: {
    colliders: WorldCollider[];
    origin: Transform;
    label?: string;
    stairZones?: InteriorStairZone[];
    carpetMat?: THREE.Material;
    carpetTrimMat?: THREE.Material;
  }
) {
  const totalRise = endY - startY;
  const totalRun = endZ - startZ;
  const stepRise = totalRise / steps;
  const stepRun = Math.abs(totalRun) / steps;
  const dirZ = totalRun >= 0 ? 1 : -1;

  if (solidInfo?.stairZones) {
    const { origin, label, stairZones } = solidInfo;
    stairZones.push({
      kind: 'linear',
      label: label ?? 'Koridor Tangga Interior',
      minX: origin.x + centerX - width * 0.5,
      maxX: origin.x + centerX + width * 0.5,
      minZ: origin.z + Math.min(startZ, endZ),
      maxZ: origin.z + Math.max(startZ, endZ),
      startY: origin.y + startY,
      endY: origin.y + endY,
      axis: 'z',
      startCoord: origin.z + startZ,
      endCoord: origin.z + endZ,
    });
  }

  for (let i = 0; i < steps; i++) {
    const topY = startY + (i + 1) * stepRise;
    const stepH = topY - startY + 0.35;
    const zCenter = startZ + dirZ * (i + 0.5) * stepRun;

    // Visual treads marked nonWalkable; StairZone + continuous ramp handle movement cleanly
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(width, stepH, stepRun + 0.08), stepMat);
    stepMesh.position.set(centerX, startY - 0.35 + stepH * 0.5, zCenter);
    stepMesh.receiveShadow = true;
    stepMesh.userData.nonWalkable = true;
    parent.add(stepMesh);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.05, 0.14), trimMat);
    trim.position.set(centerX, topY + 0.015, zCenter - dirZ * stepRun * 0.44);
    trim.userData.nonWalkable = true;
    parent.add(trim);

    if (solidInfo?.carpetMat) {
      const carpetW = width * 0.62;
      const treadCarpet = new THREE.Mesh(
        new THREE.BoxGeometry(carpetW, 0.035, stepRun + 0.05),
        solidInfo.carpetMat
      );
      treadCarpet.position.set(centerX, topY + 0.018, zCenter);
      treadCarpet.userData.nonWalkable = true;
      parent.add(treadCarpet);
      if (solidInfo.carpetTrimMat) {
        for (const edge of [-1, 1]) {
          const trimEdge = new THREE.Mesh(
            new THREE.BoxGeometry(0.11, 0.04, stepRun + 0.05),
            solidInfo.carpetTrimMat
          );
          trimEdge.position.set(centerX + edge * (carpetW * 0.5 + 0.05), topY + 0.02, zCenter);
          trimEdge.userData.nonWalkable = true;
          parent.add(trimEdge);
        }
      }
    }

    // Solid under-stair foundation colliders (marked isStairFoundation so StairZone bypasses them smoothly)
    if (solidInfo && topY - startY >= 1.1) {
      const { colliders, origin, label } = solidInfo;
      colliders.push({
        type: 'box',
        minX: origin.x + centerX - width * 0.5 - 0.12,
        maxX: origin.x + centerX + width * 0.5 + 0.12,
        minZ: origin.z + zCenter - stepRun * 0.54,
        maxZ: origin.z + zCenter + stepRun * 0.54,
        minY: origin.y + startY - 0.45,
        maxY: origin.y + topY - 0.65,
        isStairFoundation: true,
        label: label ?? 'Fondasi Bawah Tangga',
      });
    }
  }

  // Smooth continuous walkable ramp slab spanning startY -> endY
  const rampRun = Math.abs(totalRun) + 0.45;
  const rampSlope = Math.atan2(totalRise, rampRun);
  const rampLen = Math.hypot(totalRise, rampRun);
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.14, rampLen), sharedInvisibleRampMat);
  ramp.position.set(centerX, (startY + endY) * 0.5 - 0.05, (startZ + endZ) * 0.5);
  ramp.rotation.x = dirZ > 0 ? -rampSlope : rampSlope;
  ramp.visible = true;
  ramp.userData.walkableSurface = true;
  parent.add(ramp);

  // Decorative side balustrades + ornamental newel posts + clean outer side-edge colliders
  const slopeAngle = Math.atan2(totalRise, Math.abs(totalRun));
  const diagLen = Math.hypot(totalRise, Math.abs(totalRun)) + 0.45;
  const midY = (startY + endY) * 0.5 + 0.72;
  const midZ = (startZ + endZ) * 0.5;
  for (const side of [-width * 0.5 - 0.22, width * 0.5 + 0.22]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, diagLen), railMat);
    rail.position.set(centerX + side, midY, midZ);
    rail.rotation.x = dirZ > 0 ? -slopeAngle : slopeAngle;
    rail.userData.nonWalkable = true;
    parent.add(rail);

    // Sculpted newel posts & finials at foot and head of staircase when grand/trimmed
    if (solidInfo?.carpetMat) {
      for (const [nz, ny] of [[startZ, startY], [endZ, endY]] as [number, number][]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.32, 0.46), railMat);
        post.position.set(centerX + side, ny + 0.66, nz);
        post.userData.nonWalkable = true;
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), trimMat);
        finial.position.set(centerX + side, ny + 1.44, nz);
        finial.userData.nonWalkable = true;
        parent.add(post, finial);
      }
    }

    if (solidInfo) {
      const zMinRail = Math.min(startZ, endZ) + 0.35;
      const zMaxRail = Math.max(startZ, endZ) - 0.35;
      if (zMaxRail > zMinRail) {
        solidInfo.colliders.push({
          type: 'box',
          minX: solidInfo.origin.x + centerX + side - 0.16,
          maxX: solidInfo.origin.x + centerX + side + 0.16,
          minZ: solidInfo.origin.z + zMinRail,
          maxZ: solidInfo.origin.z + zMaxRail,
          minY: solidInfo.origin.y + startY - 0.4,
          maxY: solidInfo.origin.y + endY + 1.4,
          label: 'Pagar Samping Tangga',
        });
      }
    }
  }
}

/** Partition wall along Z or X with an open walkable central archway and height-aware colliders */
function addPartitionWallWithArch(
  parent: THREE.Group,
  colliders: WorldCollider[],
  origin: Transform,
  axis: 'x' | 'z',
  fixedCoord: number,
  spanStart: number,
  spanEnd: number,
  archCenter: number,
  archWidth: number,
  baseY: number,
  wallHeight: number,
  wallThick: number,
  wallMat: THREE.Material,
  trimMat: THREE.Material,
  label: string
) {
  const halfArch = archWidth * 0.5;
  const leftLen = archCenter - halfArch - spanStart;
  const rightLen = spanEnd - (archCenter + halfArch);
  const archTopH = Math.max(0.8, wallHeight - 4.0);
  const archTopY = baseY + 4.0 + archTopH * 0.5;

  const placeSegment = (centerAlong: number, len: number, segLabel: string) => {
    if (len <= 0.1) return;
    if (axis === 'z') {
      addBoxWall(
        parent,
        colliders,
        origin,
        wallThick,
        wallHeight,
        len,
        fixedCoord,
        baseY + wallHeight * 0.5,
        centerAlong,
        wallMat,
        segLabel
      );
    } else {
      addBoxWall(
        parent,
        colliders,
        origin,
        len,
        wallHeight,
        wallThick,
        centerAlong,
        baseY + wallHeight * 0.5,
        fixedCoord,
        wallMat,
        segLabel
      );
    }
  };

  placeSegment(spanStart + leftLen * 0.5, leftLen, label);
  placeSegment(archCenter + halfArch + rightLen * 0.5, rightLen, label);

  // Overhead lintel + ornate jamb pillars framing the doorway (nonWalkable visual)
  const lintelGeo =
    axis === 'z'
      ? new THREE.BoxGeometry(wallThick + 0.14, archTopH, archWidth + 0.35)
      : new THREE.BoxGeometry(archWidth + 0.35, archTopH, wallThick + 0.14);
  const lintel = new THREE.Mesh(lintelGeo, wallMat);
  lintel.position.set(
    axis === 'z' ? fixedCoord : archCenter,
    archTopY,
    axis === 'z' ? archCenter : fixedCoord
  );
  lintel.userData.nonWalkable = true;
  parent.add(lintel);

  const trimGeo =
    axis === 'z'
      ? new THREE.BoxGeometry(wallThick + 0.24, 0.28, archWidth + 0.5)
      : new THREE.BoxGeometry(archWidth + 0.5, 0.28, wallThick + 0.24);
  const trim = new THREE.Mesh(trimGeo, trimMat);
  trim.position.set(
    axis === 'z' ? fixedCoord : archCenter,
    baseY + 4.0,
    axis === 'z' ? archCenter : fixedCoord
  );
  trim.userData.nonWalkable = true;
  parent.add(trim);

  for (const sideSign of [-1, 1]) {
    const jambOffset = archCenter + sideSign * halfArch;
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(wallThick + 0.26, 4.15, wallThick + 0.26), trimMat);
    jamb.position.set(
      axis === 'z' ? fixedCoord : jambOffset,
      baseY + 2.075,
      axis === 'z' ? jambOffset : fixedCoord
    );
    jamb.userData.nonWalkable = true;
    parent.add(jamb);
  }
}

/** Partition wall with framed doorway + hinged carved wood door leaf that swings open/shut smoothly */
function addPartitionWallWithHingedDoor(
  parent: THREE.Group,
  colliders: WorldCollider[],
  doors: InteriorDoor[],
  origin: Transform,
  axis: 'x' | 'z',
  fixedCoord: number,
  spanStart: number,
  spanEnd: number,
  doorCenter: number,
  doorWidth: number,
  baseY: number,
  wallHeight: number,
  wallThick: number,
  wallMat: THREE.Material,
  trimMat: THREE.Material,
  doorWoodMat: THREE.Material,
  handleMat: THREE.Material,
  doorId: string,
  doorLabel: string,
  openDir: 1 | -1 = 1
) {
  addPartitionWallWithArch(
    parent,
    colliders,
    origin,
    axis,
    fixedCoord,
    spanStart,
    spanEnd,
    doorCenter,
    doorWidth,
    baseY,
    wallHeight,
    wallThick,
    wallMat,
    trimMat,
    `Dinding ${doorLabel}`
  );

  const leafW = Math.max(2.2, doorWidth - 0.14);
  const leafH = 3.88;
  const leafT = 0.14;
  const hingeAlong = doorCenter - doorWidth * 0.5 + 0.08;
  const hx = axis === 'z' ? fixedCoord : hingeAlong;
  const hz = axis === 'z' ? hingeAlong : fixedCoord;

  const pivot = new THREE.Group();
  pivot.position.set(hx, baseY, hz);
  pivot.userData.nonWalkable = true;

  // Leaf extends along +Z (when wall axis==='z') or +X (when wall axis==='x') from the hinge
  const leafGroup = new THREE.Group();
  leafGroup.userData.nonWalkable = true;
  if (axis === 'x') {
    leafGroup.rotation.y = -Math.PI * 0.5;
  }

  const panel = new THREE.Mesh(new THREE.BoxGeometry(leafT, leafH, leafW), doorWoodMat);
  panel.position.set(0, leafH * 0.5 + 0.02, leafW * 0.5);
  panel.userData.nonWalkable = true;
  leafGroup.add(panel);

  // Carved frame strips & decorative inset panels
  for (const py of [1.05, 2.75]) {
    const inset = new THREE.Mesh(new THREE.BoxGeometry(leafT + 0.03, 1.15, leafW * 0.68), trimMat);
    inset.position.set(0, py, leafW * 0.5);
    inset.userData.nonWalkable = true;
    leafGroup.add(inset);
  }
  for (const hy of [0.85, 2.95]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(leafT + 0.05, 0.12, leafW * 0.72), handleMat);
    strap.position.set(0, hy, leafW * 0.36);
    strap.userData.nonWalkable = true;
    leafGroup.add(strap);
  }
  // Dual-sided door handles + escutcheon plates near latch edge
  for (const sx of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.12), handleMat);
    plate.position.set(sx * (leafT * 0.5 + 0.01), 1.48, leafW - 0.32);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), handleMat);
    knob.position.set(sx * (leafT * 0.5 + 0.09), 1.48, leafW - 0.32);
    plate.userData.nonWalkable = true;
    knob.userData.nonWalkable = true;
    leafGroup.add(plate, knob);
  }

  pivot.add(leafGroup);
  parent.add(pivot);

  const halfW = doorWidth * 0.5;
  const closedMaxY = origin.y + baseY + 4.1;
  const doorCollider: WorldCollider =
    axis === 'z'
      ? {
          type: 'box',
          minX: origin.x + fixedCoord - Math.max(0.28, wallThick * 0.55),
          maxX: origin.x + fixedCoord + Math.max(0.28, wallThick * 0.55),
          minZ: origin.z + doorCenter - halfW,
          maxZ: origin.z + doorCenter + halfW,
          minY: origin.y + baseY - 0.1,
          maxY: closedMaxY,
          label: `Pintu ${doorLabel}`,
        }
      : {
          type: 'box',
          minX: origin.x + doorCenter - halfW,
          maxX: origin.x + doorCenter + halfW,
          minZ: origin.z + fixedCoord - Math.max(0.28, wallThick * 0.55),
          maxZ: origin.z + fixedCoord + Math.max(0.28, wallThick * 0.55),
          minY: origin.y + baseY - 0.1,
          maxY: closedMaxY,
          label: `Pintu ${doorLabel}`,
        };
  colliders.push(doorCollider);

  const cx = axis === 'z' ? fixedCoord : doorCenter;
  const cz = axis === 'z' ? doorCenter : fixedCoord;

  doors.push({
    id: doorId,
    label: doorLabel,
    pivot,
    centerWorldPos: [origin.x + cx, origin.y + baseY, origin.z + cz],
    closedAngle: 0,
    openAngle: openDir * 1.48,
    currentAngle: 0,
    isOpen: false,
    collider: doorCollider,
    closedMaxY,
  });
}

function createArabicArchGroup(span: number, pillarTopY: number, archMat: THREE.Material, accentMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.userData.nonWalkable = true;
  const half = span * 0.5;
  const archHeight = 2.65;
  const segments = 6;
  // Two symmetric graceful pointed curves meeting at central apex
  for (const side of [-1, 1]) {
    for (let i = 0; i < segments; i++) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;
      const z0 = side * half * (1 - t0);
      const z1 = side * half * (1 - t1);
      const y0 = pillarTopY + Math.sin(t0 * Math.PI * 0.5) * archHeight;
      const y1 = pillarTopY + Math.sin(t1 * Math.PI * 0.5) * archHeight;
      const len = Math.hypot(y1 - y0, z1 - z0) + 0.08;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, len), archMat);
      seg.position.set(0, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
      seg.rotation.x = Math.atan2(y1 - y0, z1 - z0) * -1;
      seg.userData.nonWalkable = true;
      g.add(seg);
    }
  }
  const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), accentMat);
  keystone.position.set(0, pillarTopY + archHeight, 0);
  keystone.userData.nonWalkable = true;
  g.add(keystone);
  return g;
}

function createWallTorchMesh(ironMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.userData.nonWalkable = true;
  const sconce = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.08, 0.65, 6), ironMat);
  sconce.rotation.x = 0.35;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.14, 0.22, 8), ironMat);
  bowl.position.set(0, 0.34, 0.12);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 6), sharedInteriorBasicMat({ color: 0xf97316 }));
  flame.position.set(0, 0.68, 0.12);
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.35, 5), sharedInteriorBasicMat({ color: 0xfef08a }));
  core.position.set(0, 0.62, 0.12);
  g.add(sconce, bowl, flame, core);
  return g;
}

function createCanopyBedMesh(woodMat: THREE.Material, drapeColor: number, trimMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const fabric = sharedInteriorLamMat({ color: drapeColor, side: THREE.DoubleSide });
  const sheet = sharedInteriorLamMat({ color: 0xfef3c7 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.55, 4.4), woodMat);
  frame.position.y = 0.28;
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.45, 4.0), sheet);
  mattress.position.y = 0.68;
  const quilt = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.16, 2.75), fabric);
  quilt.position.set(0, 0.9, 0.6);
  for (const px of [-0.75, 0.75]) {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.7), sheet);
    pillow.position.set(px, 0.98, -1.4);
    g.add(pillow);
  }
  for (const [px, pz] of [[-1.6, -2.1], [1.6, -2.1], [-1.6, 2.1], [1.6, 2.1]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.6, 8), trimMat);
    post.position.set(px, 1.8, pz);
    g.add(post);
  }
  const topCanopy = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.22, 4.5), fabric);
  topCanopy.position.y = 3.6;
  g.add(frame, mattress, quilt, topCanopy);
  return g;
}

function createArmorStandMesh(ironMat: THREE.Material, accentMat: THREE.Material, woodMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.35, 8), woodMat);
  plinth.position.y = 0.18;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.1, 6), woodMat);
  pole.position.y = 1.2;
  const chestPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.85, 8), ironMat);
  chestPlate.position.y = 1.5;
  const pauldronL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 5), accentMat);
  pauldronL.position.set(-0.42, 1.82, 0);
  const pauldronR = pauldronL.clone();
  pauldronR.position.x = 0.42;
  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.42, 8), ironMat);
  helm.position.y = 2.18;
  g.add(plinth, pole, chestPlate, pauldronL, pauldronR, helm);
  return g;
}

function createStudyDeskMesh(woodMat: THREE.Material, trimMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 1.6), woodMat);
  top.position.y = 1.05;
  g.add(top);
  for (const [lx, lz] of [[-1.35, -0.6], [1.35, -0.6], [-1.35, 0.6], [1.35, 0.6]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.18), woodMat);
    leg.position.set(lx, 0.52, lz);
    g.add(leg);
  }
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.42), sharedInteriorLamMat({ color: 0x991b1b }));
  book.position.set(-0.4, 1.2, 0.1);
  const globeStand = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 0.25, 8), trimMat);
  globeStand.position.set(0.95, 1.25, -0.2);
  const globeBall = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), trimMat);
  globeBall.position.set(0.95, 1.6, -0.2);
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.28, 6), sharedInteriorBasicMat({ color: 0xfef08a }));
  candle.position.set(-1.1, 1.28, -0.35);
  g.add(book, globeStand, globeBall, candle);
  return g;
}

function createChairMesh(woodMat: THREE.Material, cushionColor: number): THREE.Group {
  const g = new THREE.Group();
  const cush = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.65), sharedInteriorLamMat({ color: cushionColor }));
  cush.position.y = 0.56;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.12, 0.72), woodMat);
  seat.position.y = 0.44;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.78, 0.12), woodMat);
  back.position.set(0, 0.85, -0.3);
  g.add(seat, cush, back);
  for (const [lx, lz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.1), woodMat);
    leg.position.set(lx, 0.22, lz);
    g.add(leg);
  }
  return g;
}

function createGoldenUrnMesh(goldMat: THREE.Material): THREE.Group {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.45, 0.0),
    new THREE.Vector2(0.28, 0.32),
    new THREE.Vector2(0.68, 0.95),
    new THREE.Vector2(0.58, 1.45),
    new THREE.Vector2(0.32, 1.72),
    new THREE.Vector2(0.48, 1.95),
  ];
  const g = new THREE.Group();
  const urn = new THREE.Mesh(new THREE.LatheGeometry(pts, 12), goldMat);
  g.add(urn);
  return g;
}

function createPalmPlanterMesh(potMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.54, 0.95, 10), potMat);
  pot.position.y = 0.48;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 2.8, 7), sharedInteriorLamMat({ color: 0x78350f }));
  trunk.position.y = 2.1;
  g.add(pot, trunk);
  const frondMat = sharedInteriorLamMat({ color: 0x15803d, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.75, 4), frondMat);
    frond.position.set(Math.cos(a) * 0.72, 3.35, Math.sin(a) * 0.72);
    frond.rotation.z = -Math.cos(a) * 0.95;
    frond.rotation.x = Math.sin(a) * 0.95;
    g.add(frond);
  }
  return g;
}

function createChandelierGroup(radius: number, goldMat: THREE.Material, glowColor = 0xfef08a): THREE.Group {
  const ch = new THREE.Group();
  ch.userData.nonWalkable = true;
  const glowMat = sharedInteriorBasicMat({ color: glowColor });
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6), goldMat);
  chain.position.y = -1.1;
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.08, 8, 22), goldMat);
  ring1.rotation.x = Math.PI / 2;
  ring1.position.y = -2.2;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.58, 0.06, 8, 16), goldMat);
  ring2.rotation.x = Math.PI / 2;
  ring2.position.y = -2.7;
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(radius * 0.25), glowMat);
  orb.position.y = -2.45;
  ch.add(chain, ring1, ring2, orb);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.28, 6), glowMat);
    candle.position.set(Math.cos(a) * radius, -2.02, Math.sin(a) * radius);
    ch.add(candle);
  }
  return ch;
}

function createCarpetMesh(width: number, depth: number, mainHex: number, trimHex: number): THREE.Group {
  const rug = new THREE.Group();
  rug.userData.nonWalkable = true;
  const border = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.22, 0.025, depth + 0.22),
    sharedInteriorLamMat({ color: trimHex, flatShading: true })
  );
  border.position.y = 0.012;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.032, depth),
    sharedInteriorLamMat({ color: mainHex, flatShading: true })
  );
  body.position.y = 0.018;
  rug.add(border, body);
  return rug;
}

function createChestProp(id: string, x: number, y: number, z: number, origin: Transform, colliders: WorldCollider[]): InteriorChestData {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const woodMat = sharedInteriorLamMat({ color: 0x6d4c41, flatShading: true });
  const goldMat = sharedInteriorLamMat({ color: 0xfbbf24, flatShading: true });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.8), woodMat);
  base.position.y = 0.3;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.1, 0.84), goldMat);
  trim.position.y = 0.56;
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.08), goldMat);
  lock.position.set(0, 0.42, 0.42);
  group.add(base, trim, lock);

  const lid = new THREE.Group();
  lid.position.set(0, 0.6, -0.4);
  const lidMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.2, 10, 1, false, 0, Math.PI), woodMat);
  lidMesh.rotation.z = Math.PI / 2;
  lidMesh.position.set(0, 0, 0.4);
  lid.add(lidMesh);
  group.add(lid);

  colliders.push({
    type: 'box',
    minX: origin.x + x - 0.7,
    maxX: origin.x + x + 0.7,
    minZ: origin.z + z - 0.5,
    maxZ: origin.z + z + 0.5,
    minY: origin.y + y,
    maxY: origin.y + y + 1.5,
    label: 'Peti Harta Karun',
  });

  return {
    id,
    group,
    lid,
    opened: false,
    position: [origin.x + x, origin.y + y, origin.z + z],
  };
}

function createFireplaceNoLight(matStone: THREE.Material, matWood: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const breast = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.2, 1.2), matStone);
  breast.position.set(0, 2.6, 0);
  const hearth = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 1.8, 0.4),
    sharedInteriorLamMat({ color: 0x18181b })
  );
  hearth.position.set(0, 0.9, 0.48);
  const mantel = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.22, 1.45), matWood);
  mantel.position.set(0, 2.2, 0.15);
  const coals = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 0.55), sharedInteriorBasicMat({ color: 0xff4500 }));
  coals.position.set(0, 0.12, 0.55);
  const flame1 = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 6), sharedInteriorBasicMat({ color: 0xff7a00 }));
  flame1.position.set(0, 0.65, 0.55);
  const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 6), sharedInteriorBasicMat({ color: 0xfef08a }));
  flame2.position.set(0, 0.52, 0.58);
  g.add(breast, hearth, mantel, coals, flame1, flame2);
  return g;
}

function createLargeBookcase(w: number, h: number, woodMat: THREE.Material, bookColors: number[]): THREE.Group {
  const bc = new THREE.Group();
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.7), woodMat);
  back.position.y = h * 0.5;
  bc.add(back);
  const rows = Math.max(3, Math.floor(h / 1.15));
  for (let r = 0; r < rows; r++) {
    const sy = 0.65 + r * 1.05;
    for (let s = 0; s < 3; s++) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.28, 0.62, 0.4),
        sharedInteriorLamMat({ color: bookColors[(r + s) % bookColors.length] })
      );
      strip.position.set((s - 1) * (w * 0.30), sy, 0.28);
      bc.add(strip);
    }
  }
  return bc;
}

/** Carved legged table (banquet, council map, or low Majlis tea table) — never a solid block */
function createCarvedLeggedTableMesh(
  width: number,
  depth: number,
  woodMat: THREE.Material,
  trimMat: THREE.Material,
  runnerHex: number,
  mode: 'banquet' | 'council' | 'tea'
): THREE.Group {
  const g = new THREE.Group();
  const topY = mode === 'tea' ? 0.56 : 1.02;
  const topThick = mode === 'tea' ? 0.1 : 0.16;

  const top = new THREE.Mesh(new THREE.BoxGeometry(width, topThick, depth), woodMat);
  top.position.y = topY;
  g.add(top);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.06, depth + 0.08), trimMat);
  trim.position.y = topY - topThick * 0.45;
  g.add(trim);

  // Turned legs (4 corner legs, plus 2 mid legs if long)
  const legXs = width > 5.0 ? [-width * 0.44, 0, width * 0.44] : [-width * 0.43, width * 0.43];
  const legZs = [-depth * 0.4, depth * 0.4];
  const legH = topY - topThick * 0.5;
  for (const lx of legXs) {
    for (const lz of legZs) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, legH, 7), woodMat);
      leg.position.set(lx, legH * 0.5, lz);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.24), trimMat);
      foot.position.set(lx, 0.05, lz);
      g.add(leg, foot);
    }
  }

  const propY = topY + topThick * 0.5;
  if (mode === 'tea') {
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.56, 0.05, 12), trimMat);
    tray.position.set(0, propY + 0.025, 0);
    const pot = new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.16, 0),
      new THREE.Vector2(0.22, 0.22),
      new THREE.Vector2(0.08, 0.42),
      new THREE.Vector2(0.14, 0.48),
    ], 10), trimMat);
    pot.position.set(-0.18, propY + 0.05, 0);
    g.add(tray, pot);
    for (let i = 0; i < 3; i++) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.1, 7), sharedInteriorLamMat({ color: runnerHex }));
      cup.position.set(0.22, propY + 0.1, (i - 1) * 0.2);
      g.add(cup);
    }
  } else {
    const runner = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.88, 0.03, depth * 0.42),
      sharedInteriorLamMat({ color: runnerHex, flatShading: true })
    );
    runner.position.set(0, propY + 0.015, 0);
    g.add(runner);

    if (mode === 'banquet') {
      const count = Math.max(3, Math.floor(width / 1.4));
      const plateMat = sharedInteriorLamMat({ color: 0xf1f5f9 });
      const glowMat = sharedInteriorBasicMat({ color: 0xfef08a });
      for (let i = 0; i < count; i++) {
        const px = -width * 0.36 + (i / (count - 1)) * (width * 0.72);
        for (const pz of [-depth * 0.32, depth * 0.32]) {
          const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.04, 10), plateMat);
          plate.position.set(px, propY + 0.035, pz);
          const goblet = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.18, 7), trimMat);
          goblet.position.set(px + 0.24, propY + 0.11, pz * 0.75);
          g.add(plate, goblet);
        }
      }
      // Twin tabletop candelabras
      for (const cx of [-width * 0.2, width * 0.2]) {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.15, 0.42, 7), trimMat);
        stem.position.set(cx, propY + 0.24, 0);
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), glowMat);
        flame.position.set(cx, propY + 0.5, 0);
        g.add(stem, flame);
      }
    } else {
      // Council / strategy parchment map & markers
      const mapSheet = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.56, 0.025, depth * 0.55),
        sharedInteriorLamMat({ color: 0xfef3c7 })
      );
      mapSheet.position.set(0, propY + 0.04, 0);
      g.add(mapSheet);
      const tokenColors = [0xdc2626, 0x2563eb, 0xfbbf24, 0x16a34a];
      for (let i = 0; i < 4; i++) {
        const piece = new THREE.Mesh(
          new THREE.ConeGeometry(0.11, 0.28, 6),
          sharedInteriorLamMat({ color: tokenColors[i] })
        );
        piece.position.set((i - 1.5) * 0.65, propY + 0.18, (i % 2 === 0 ? 1 : -1) * 0.25);
        g.add(piece);
      }
    }
  }
  return g;
}

/** Framed glowing window panel (stained glass / warm palace daylight — zero PointLights) */
function createGlowingWindowMesh(
  w: number,
  h: number,
  glowHex: number,
  frameMat: THREE.Material,
  mullionHex = 0xfbbf24
): THREE.Group {
  const g = new THREE.Group();
  g.userData.nonWalkable = true;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.16, h + 0.35, w + 0.35), frameMat);
  const pane = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, h, w),
    sharedInteriorBasicMat({ color: glowHex })
  );
  pane.position.x = 0.05;
  const mullionMat = sharedInteriorLamMat({ color: mullionHex });
  const barV = new THREE.Mesh(new THREE.BoxGeometry(0.18, h, 0.1), mullionMat);
  barV.position.x = 0.06;
  const barH = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, w), mullionMat);
  barH.position.set(0.06, 0.2, 0);
  g.add(frame, pane, barV, barH);
  return g;
}

/** Framed wall painting (portrait/landscape art) */
function createWallPaintingMesh(
  w: number,
  h: number,
  frameMat: THREE.Material,
  canvasHex: number,
  accentHex: number
): THREE.Group {
  const g = new THREE.Group();
  g.userData.nonWalkable = true;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, h + 0.24, w + 0.24), frameMat);
  const canvas = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, h, w),
    sharedInteriorLamMat({ color: canvasHex })
  );
  canvas.position.x = 0.05;
  const motif = new THREE.Mesh(
    new THREE.OctahedronGeometry(Math.min(w, h) * 0.24),
    sharedInteriorLamMat({ color: accentHex })
  );
  motif.scale.set(0.25, 1.15, 1);
  motif.position.x = 0.08;
  g.add(frame, canvas, motif);
  return g;
}

/** Tall carved wooden wardrobe for Floor 2 Royal Bedrooms */
function createWardrobeMesh(woodMat: THREE.Material, trimMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.4, 1.05), woodMat);
  body.position.y = 1.7;
  const crown = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 1.2), trimMat);
  crown.position.y = 3.45;
  const split = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.0, 0.08), trimMat);
  split.position.set(0, 1.7, 0.54);
  g.add(body, crown, split);
  for (const hx of [-0.18, 0.18]) {
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), trimMat);
    handle.position.set(hx, 1.7, 0.57);
    g.add(handle);
  }
  return g;
}

/** Plush Majlis / Royal Sofa Divan with back & side bolsters */
function createVelvetDivanMesh(
  length: number,
  woodMat: THREE.Material,
  fabricHex: number,
  bolsterHex: number
): THREE.Group {
  const g = new THREE.Group();
  const fabMat = sharedInteriorLamMat({ color: fabricHex });
  const bolMat = sharedInteriorLamMat({ color: bolsterHex });
  const base = new THREE.Mesh(new THREE.BoxGeometry(length, 0.34, 1.45), woodMat);
  base.position.y = 0.17;
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(length - 0.12, 0.26, 1.32), fabMat);
  cushion.position.y = 0.46;
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(length - 0.1, 0.62, 0.28), fabMat);
  backrest.position.set(0, 0.72, -0.56);
  g.add(base, cushion, backrest);
  for (const sx of [-length * 0.42, length * 0.42]) {
    const bolster = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.95, 8), bolMat);
    bolster.rotation.x = Math.PI * 0.5;
    bolster.position.set(sx, 0.66, 0.05);
    g.add(bolster);
  }
  return g;
}

// ============================================================================
// 3. BUILDER FOR ALL 7 EXPANSIVE INTERIORS
// ============================================================================

function enforceDoubleSideMaterial(mat: THREE.Material | THREE.Material[]) {
  const arr = Array.isArray(mat) ? mat : [mat];
  for (let i = 0; i < arr.length; i++) {
    const m = arr[i];
    if (m && m.side !== THREE.DoubleSide) {
      m.side = THREE.DoubleSide;
      m.needsUpdate = true;
    }
  }
}

function finalizeInteriorRoom(room: InteriorRoom): InteriorRoom {
  room.walkableMeshes.length = 0;
  room.rootGroup.frustumCulled = false;
  room.rootGroup.traverse((obj) => {
    obj.frustumCulled = false;
    if (obj instanceof THREE.Mesh) {
      if (obj.material) enforceDoubleSideMaterial(obj.material);
      if (obj.userData && obj.userData.walkableSurface === true && obj.userData.nonWalkable !== true) {
        room.walkableMeshes.push(obj);
      }
    }
  });
  room.rootGroup.updateMatrixWorld(true);
  return room;
}

function sampleStairZoneFloorHeight(
  room: InteriorRoom,
  worldX: number,
  currentY: number,
  worldZ: number
): number | null {
  const zones = room.stairZones;
  if (!zones || zones.length === 0) return null;
  let bestY: number | null = null;
  let bestDiff = Infinity;

  for (let i = 0; i < zones.length; i++) {
    const sz = zones[i];
    const minY = Math.min(sz.startY, sz.endY);
    const maxY = Math.max(sz.startY, sz.endY);
    if (currentY < minY - 1.4 || currentY > maxY + 1.65) continue;

    let candY: number | null = null;
    if (sz.kind === 'linear') {
      const mX = sz.axis === 'x' ? 0.8 : 0.15;
      const mZ = sz.axis === 'z' ? 0.8 : 0.15;
      if (worldX >= sz.minX - mX && worldX <= sz.maxX + mX && worldZ >= sz.minZ - mZ && worldZ <= sz.maxZ + mZ) {
        const coord = sz.axis === 'z' ? worldZ : worldX;
        const denom = sz.endCoord - sz.startCoord;
        const t = Math.abs(denom) > 0.001 ? THREE.MathUtils.clamp((coord - sz.startCoord) / denom, 0, 1) : 0;
        candY = THREE.MathUtils.lerp(sz.startY, sz.endY, t);
      }
    } else {
      const dx = worldX - sz.centerX;
      const dz = worldZ - sz.centerZ;
      const r = Math.hypot(dx, dz);
      if (r >= sz.minR - 0.25 && r <= sz.maxR + 0.25) {
        const ang = Math.atan2(dz, -dx);
        if (ang >= sz.startAngle - 0.18 && ang <= sz.endAngle + 0.18) {
          const t = THREE.MathUtils.clamp((ang - sz.startAngle) / (sz.endAngle - sz.startAngle), 0, 1);
          candY = THREE.MathUtils.lerp(sz.startY, sz.endY, t);
        }
      }
    }

    if (candY !== null) {
      const diff = Math.abs(candY - currentY);
      if (diff <= 1.85 && diff < bestDiff) {
        bestDiff = diff;
        bestY = candY;
      }
    }
  }

  return bestY !== null ? Math.max(room.minFloorY, bestY) : null;
}

function sampleRoomFloorHeight(room: InteriorRoom, worldX: number, currentY: number, worldZ: number): number {
  // Smooth continuous StairZone slope takes priority inside stairways so movement never snags on steps/lips
  const stairY = sampleStairZoneFloorHeight(room, worldX, currentY, worldZ);
  if (stairY !== null) return stairY;

  const fallback = Math.max(room.minFloorY, room.getFallbackFloorY(worldX, currentY, worldZ));
  if (room.walkableMeshes.length === 0) return fallback;

  _interiorRayOrigin.set(worldX, currentY + 1.15, worldZ);
  _interiorRaycaster.set(_interiorRayOrigin, _interiorDownVec);
  _interiorRaycaster.near = 0.01;
  _interiorRaycaster.far = 24.0;

  const hits = _interiorRaycaster.intersectObjects(room.walkableMeshes, false);
  for (let i = 0; i < hits.length; i++) {
    const hitY = hits[i].point.y;
    if (hitY <= currentY + 0.85 && hitY >= room.minFloorY - 0.5) {
      return Math.max(room.minFloorY, hitY);
    }
  }
  return fallback;
}

function clampShellRoomCamera(room: InteriorRoom, camPos: THREE.Vector3): void {
  const halfW = room.dimensions.width * 0.5;
  const halfD = room.dimensions.depth * 0.5;
  camPos.x = THREE.MathUtils.clamp(camPos.x, room.origin.x - halfW + 1.0, room.origin.x + halfW - 1.0);
  camPos.z = THREE.MathUtils.clamp(camPos.z, room.origin.z - halfD + 1.0, room.origin.z + halfD - 1.0);
  camPos.y = THREE.MathUtils.clamp(camPos.y, room.minFloorY + 0.65, room.maxCeilingY - 0.85);
}

function createSlottedTowerFloorGeometry(
  outerR: number,
  holeInnerR: number,
  holeOuterR: number,
  holeStartAngle: number,
  holeEndAngle: number,
  thickness: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);

  const hole = new THREE.Path();
  const segs = 24;
  for (let i = 0; i <= segs; i++) {
    const ang = Math.PI + holeStartAngle + (i / segs) * (holeEndAngle - holeStartAngle);
    const px = Math.cos(ang) * holeOuterR;
    const py = Math.sin(ang) * holeOuterR;
    if (i === 0) hole.moveTo(px, py);
    else hole.lineTo(px, py);
  }
  for (let i = segs; i >= 0; i--) {
    const ang = Math.PI + holeStartAngle + (i / segs) * (holeEndAngle - holeStartAngle);
    hole.lineTo(Math.cos(ang) * holeInnerR, Math.sin(ang) * holeInnerR);
  }
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 32 });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function addTowerSpiralStairs(
  rootGroup: THREE.Group,
  colliders: WorldCollider[],
  origin: Transform,
  fromY: number,
  toY: number,
  rInner: number,
  rOuter: number,
  angleStart: number,
  angleEnd: number,
  steps: number,
  stepMat: THREE.Material,
  trimMat: THREE.Material,
  stairZones?: InteriorStairZone[]
) {
  if (stairZones) {
    stairZones.push({
      kind: 'spiral',
      label: 'Tangga Spiral Menara Sihir',
      centerX: origin.x,
      centerZ: origin.z,
      minR: rInner,
      maxR: rOuter,
      startAngle: angleStart,
      endAngle: angleEnd,
      startY: origin.y + fromY,
      endY: origin.y + toY,
    });
  }
  const rMid = (rInner + rOuter) * 0.5;
  const stairW = rOuter - rInner;
  const treadDepth = 1.68;
  const thickness = 0.54;

  for (let i = 0; i < steps; i++) {
    const frac = (i + 0.5) / steps;
    const stepTopY = fromY + ((i + 1) / steps) * (toY - fromY);
    const t = angleStart + frac * (angleEnd - angleStart);
    const cx = -Math.cos(t) * rMid;
    const cz = Math.sin(t) * rMid;

    // Visual treads marked nonWalkable so continuous smooth helical ramp handles walking smoothly
    const step = new THREE.Mesh(new THREE.BoxGeometry(stairW, thickness, treadDepth), stepMat);
    step.position.set(cx, stepTopY - thickness * 0.5, cz);
    step.rotation.y = t;
    step.receiveShadow = true;
    step.userData.nonWalkable = true;
    rootGroup.add(step);

    if (i % 3 === 0 || i === steps - 1) {
      const innerPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.05, 6), trimMat);
      innerPost.position.set(-Math.cos(t) * (rInner + 0.12), stepTopY + 0.52, Math.sin(t) * (rInner + 0.12));
      innerPost.userData.nonWalkable = true;
      rootGroup.add(innerPost);
    }
  }

  // Smooth continuous helical invisible walkable ramp covering mouth transitions + full staircase arc
  const arcSegs = 40;
  const rampVerts: number[] = [];
  const rampIndices: number[] = [];
  const rampInner = rInner - 0.25;
  const rampOuter = rOuter + 0.25;
  const extStart = angleStart - 0.14;
  const extEnd = angleEnd + 0.14;
  for (let s = 0; s <= arcSegs; s++) {
    const u = s / arcSegs;
    const ang = extStart + u * (extEnd - extStart);
    const stairFrac = THREE.MathUtils.clamp((ang - angleStart) / (angleEnd - angleStart), 0, 1);
    const ry = THREE.MathUtils.lerp(fromY, toY, stairFrac) + 0.015;
    const ix = -Math.cos(ang) * rampInner;
    const iz = Math.sin(ang) * rampInner;
    const ox = -Math.cos(ang) * rampOuter;
    const oz = Math.sin(ang) * rampOuter;
    rampVerts.push(ix, ry, iz, ox, ry, oz);
    if (s < arcSegs) {
      const base = s * 2;
      rampIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const rampGeo = new THREE.BufferGeometry();
  rampGeo.setAttribute('position', new THREE.Float32BufferAttribute(rampVerts, 3));
  rampGeo.setIndex(rampIndices);
  rampGeo.computeVertexNormals();
  const rampMesh = new THREE.Mesh(rampGeo, sharedInvisibleRampMat);
  rampMesh.visible = true;
  rampMesh.userData.walkableSurface = true;
  rootGroup.add(rampMesh);

  // Upper floor stairwell guardrails so player uses stair mouths cleanly without walking off the side edge
  const guardSteps = 7;
  for (let i = 0; i <= guardSteps; i++) {
    const t = angleStart + 0.12 + (i / guardSteps) * (angleEnd - angleStart - 0.24);
    const gx = -Math.cos(t) * (rInner - 0.25);
    const gz = Math.sin(t) * (rInner - 0.25);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.15, 6), trimMat);
    post.position.set(gx, toY + 0.58, gz);
    post.userData.nonWalkable = true;
    rootGroup.add(post);

    if (i < guardSteps) {
      const tNext = angleStart + 0.12 + ((i + 1) / guardSteps) * (angleEnd - angleStart - 0.24);
      const gx2 = -Math.cos(tNext) * (rInner - 0.25);
      const gz2 = Math.sin(tNext) * (rInner - 0.25);
      const segLen = Math.hypot(gx2 - gx, gz2 - gz);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, segLen + 0.1), trimMat);
      rail.position.set((gx + gx2) * 0.5, toY + 1.08, (gz + gz2) * 0.5);
      rail.rotation.y = Math.atan2(gx2 - gx, gz2 - gz);
      rail.userData.nonWalkable = true;
      rootGroup.add(rail);
    }

    colliders.push({
      type: 'circle',
      x: origin.x + gx,
      z: origin.z + gz,
      radius: 0.45,
      minY: origin.y + toY - 0.5,
      maxY: origin.y + toY + 2.5,
      label: 'Pagar Pembatas Tangga Spiral',
    });
  }
}

function buildShellRoom(
  id: string,
  name: string,
  exteriorName: string,
  origin: Transform,
  w: number,
  d: number,
  h: number,
  floorMat: THREE.Material,
  wallMat: THREE.Material,
  ceilMat: THREE.Material,
  doorWidth = 3.2
): {
  rootGroup: THREE.Group;
  colliders: WorldCollider[];
  halfW: number;
  halfD: number;
} {
  const rootGroup = new THREE.Group();
  rootGroup.name = `interior_${id}`;
  rootGroup.position.set(origin.x, origin.y, origin.z);
  rootGroup.visible = false;

  const colliders: WorldCollider[] = [];
  const halfW = w * 0.5;
  const halfD = d * 0.5;
  const wallT = 0.7;

  // Walkable Main Floor
  addWalkableSlab(rootGroup, w, 0.4, d, 0, -0.2, 0, floorMat, `Lantai ${name}`);

  // Ceiling slab
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), ceilMat);
  ceil.position.y = h + 0.175;
  ceil.userData.nonWalkable = true;
  rootGroup.add(ceil);

  // North, West, East solid walls
  addBoxWall(rootGroup, colliders, origin, w, h, wallT, 0, h * 0.5, -halfD, wallMat, `Dinding Utara ${id}`);
  addBoxWall(rootGroup, colliders, origin, wallT, h, d, -halfW, h * 0.5, 0, wallMat, `Dinding Barat ${id}`);
  addBoxWall(rootGroup, colliders, origin, wallT, h, d, halfW, h * 0.5, 0, wallMat, `Dinding Timur ${id}`);

  // South wall split for Doorway
  const sideW = (w - doorWidth) * 0.5;
  addBoxWall(rootGroup, colliders, origin, sideW, h, wallT, -halfW + sideW * 0.5, h * 0.5, halfD, wallMat, `Dinding Selatan Kiri ${id}`);
  addBoxWall(rootGroup, colliders, origin, sideW, h, wallT, halfW - sideW * 0.5, h * 0.5, halfD, wallMat, `Dinding Selatan Kanan ${id}`);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, Math.max(0.8, h - 4.2), wallT), wallMat);
  lintel.position.set(0, 4.2 + Math.max(0.8, h - 4.2) * 0.5, halfD);
  lintel.userData.nonWalkable = true;
  rootGroup.add(lintel);

  return { rootGroup, colliders, halfW, halfD };
}

/** Clamp world XZ inside a Cross/Multi-Wing floorplan (Central Hall + outer Left/Right Wings) */
function clampCrossWingXZ(
  wx: number,
  wz: number,
  pad: number,
  origin: Transform,
  hallHalfW: number,
  hallHalfD: number,
  wingOuterX: number,
  wingMinZ: number,
  wingMaxZ: number
): { x: number; z: number } {
  let lx = wx - origin.x;
  let lz = THREE.MathUtils.clamp(wz - origin.z, -hallHalfD + pad, hallHalfD - pad);
  const inWingZ = lz >= wingMinZ + pad && lz <= wingMaxZ - pad;
  if (inWingZ) {
    lx = THREE.MathUtils.clamp(lx, -wingOuterX + pad, wingOuterX - pad);
  } else {
    lx = THREE.MathUtils.clamp(lx, -hallHalfW + pad, hallHalfW - pad);
  }
  return { x: origin.x + lx, z: origin.z + lz };
}

/** Build a seamless ceiling slab with a circular dome aperture (zero clipping triangles) */
function createPerforatedCeiling(
  cw: number,
  cd: number,
  holeLocalX: number,
  holeLocalZ: number,
  holeRadius: number,
  mat: THREE.Material
): THREE.Mesh {
  const hw = cw * 0.5;
  const hd = cd * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hd);
  shape.lineTo(hw, -hd);
  shape.lineTo(hw, hd);
  shape.lineTo(-hw, hd);
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(holeLocalX, -holeLocalZ, holeRadius, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.4, bevelEnabled: false, curveSegments: 28 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = Math.PI * 0.5;
  mesh.userData.nonWalkable = true;
  return mesh;
}

/** 3A. AULA KOMANDAN BENTENG VAL-KRAGOR (Multi-Sayap Luas + Kamar Tertutup + Pintu Berengsel) */
function createValKragorCommandHall(origin: Transform): { room: InteriorRoom; exitPos: Transform; spawnInPos: Transform } {
  const hallHalfW = 14.0; // Central Hall X: -14 .. +14 (width 28)
  const hallHalfD = 17.0; // Central Hall Z: -17 .. +17 (depth 34)
  const wingOuterX = 32.0; // Outer wings X: -32..-14 & +14..+32 (each 18 wide)
  const wingMinZ = -17.0;
  const wingMaxZ = 5.0; // Wing depth = 22
  const wingW = wingOuterX - hallHalfW; // 18
  const wingD = wingMaxZ - wingMinZ; // 22
  const wingCenterZ = (wingMinZ + wingMaxZ) * 0.5; // -6.0
  const upperY = 6.5;
  const h = 13.5;
  const wallT = 0.65;
  const doorWidth = 4.2;

  const floorMat = sharedInteriorStdMat({ color: 0x475569, roughness: 0.8, flatShading: true });
  const wingFloorMat = sharedInteriorStdMat({ color: 0x3b4252, roughness: 0.82, flatShading: true });
  const upperFloorMat = sharedInteriorStdMat({ color: 0x5c3d28, roughness: 0.85, flatShading: true });
  const wallMat = sharedInteriorStdMat({ color: 0x3b4859, roughness: 0.84, flatShading: true });
  const ceilMat = sharedInteriorStdMat({ color: 0x2c221c, roughness: 0.9 });
  const woodMat = sharedInteriorLamMat({ color: 0x5d3b24, flatShading: true });
  const doorWoodMat = sharedInteriorLamMat({ color: 0x4a2e1b, flatShading: true });
  const ironMat = sharedInteriorStdMat({ color: 0x1e293b, metalness: 0.85, roughness: 0.35 });
  const bannerMat = sharedInteriorLamMat({ color: 0x991b1b, side: THREE.DoubleSide });
  const goldMat = sharedInteriorStdMat({ color: 0xf59e0b, metalness: 0.8, roughness: 0.25 });

  const rootGroup = new THREE.Group();
  rootGroup.name = 'interior_room_valkragor_command_hall';
  rootGroup.position.set(origin.x, origin.y, origin.z);
  const colliders: WorldCollider[] = [];
  const doors: InteriorDoor[] = [];
  const stairZones: InteriorStairZone[] = [];

  // Floor 1 Slabs (Central Hall + Left Wing + Right Wing)
  addWalkableSlab(rootGroup, hallHalfW * 2, 0.4, hallHalfD * 2, 0, -0.2, 0, floorMat, 'Lantai Aula Pusat Val-Kragor');
  addWalkableSlab(rootGroup, wingW, 0.4, wingD, -hallHalfW - wingW * 0.5, -0.2, wingCenterZ, wingFloorMat, 'Lantai Sayap Barat Val-Kragor');
  addWalkableSlab(rootGroup, wingW, 0.4, wingD, hallHalfW + wingW * 0.5, -0.2, wingCenterZ, wingFloorMat, 'Lantai Sayap Timur Val-Kragor');

  // Ceilings (Central Hall roof at h, Left & Right Wing roofs at h)
  const addCeil = (cw: number, cd: number, cx: number, cy: number, cz: number) => {
    const c = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.35, cd), ceilMat);
    c.position.set(cx, cy + 0.175, cz);
    c.userData.nonWalkable = true;
    rootGroup.add(c);
  };
  addCeil(hallHalfW * 2, hallHalfD * 2, 0, h, 0);
  addCeil(wingW, wingD, -hallHalfW - wingW * 0.5, h, wingCenterZ);
  addCeil(wingW, wingD, hallHalfW + wingW * 0.5, h, wingCenterZ);

  // Outer Envelope Solid Walls
  // North wall spanning entire -32 .. +32
  addBoxWall(rootGroup, colliders, origin, wingOuterX * 2, h, wallT, 0, h * 0.5, -hallHalfD, wallMat, 'Dinding Utara Benteng');
  // South Entrance wall for Central Hall (-14 .. +14) with 4.2u doorway
  const southSideW = (hallHalfW * 2 - doorWidth) * 0.5;
  addBoxWall(rootGroup, colliders, origin, southSideW, h, wallT, -hallHalfW + southSideW * 0.5, h * 0.5, hallHalfD, wallMat, 'Dinding Selatan Kiri');
  addBoxWall(rootGroup, colliders, origin, southSideW, h, wallT, hallHalfW - southSideW * 0.5, h * 0.5, hallHalfD, wallMat, 'Dinding Selatan Kanan');
  const southLintel = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, h - 4.2, wallT), wallMat);
  southLintel.position.set(0, 4.2 + (h - 4.2) * 0.5, hallHalfD);
  southLintel.userData.nonWalkable = true;
  rootGroup.add(southLintel);

  // Outer West & East Wing walls + South wing closures + Central South-flank walls (Z: +5 .. +17)
  addBoxWall(rootGroup, colliders, origin, wallT, h, wingD, -wingOuterX, h * 0.5, wingCenterZ, wallMat, 'Dinding Barat Luar Sayap');
  addBoxWall(rootGroup, colliders, origin, wallT, h, wingD, wingOuterX, h * 0.5, wingCenterZ, wallMat, 'Dinding Timur Luar Sayap');
  addBoxWall(rootGroup, colliders, origin, wingW, h, wallT, -hallHalfW - wingW * 0.5, h * 0.5, wingMaxZ, wallMat, 'Dinding Selatan Sayap Barat');
  addBoxWall(rootGroup, colliders, origin, wingW, h, wallT, hallHalfW + wingW * 0.5, h * 0.5, wingMaxZ, wallMat, 'Dinding Selatan Sayap Timur');
  const frontFlankD = hallHalfD - wingMaxZ; // 12
  addBoxWall(rootGroup, colliders, origin, wallT, h, frontFlankD, -hallHalfW, h * 0.5, wingMaxZ + frontFlankD * 0.5, wallMat, 'Dinding Depan Kiri Aula');
  addBoxWall(rootGroup, colliders, origin, wallT, h, frontFlankD, hallHalfW, h * 0.5, wingMaxZ + frontFlankD * 0.5, wallMat, 'Dinding Depan Kanan Aula');

  // Inner Partition Walls between Central Hall & Wings (X = ±14, Z: -17 .. +5) WITH HINGED DOORS on Both Floors!
  // Floor 1 Hinged Doors (0 .. upperY)
  addPartitionWallWithHingedDoor(
    rootGroup, colliders, doors, origin, 'z', -hallHalfW, wingMinZ + 0.3, wingMaxZ - 0.3, -4.5, 4.0,
    0, upperY, 0.6, wallMat, woodMat, doorWoodMat, goldMat,
    'vk_f1_west_door', 'Gudang Senjata', -1
  );
  addPartitionWallWithHingedDoor(
    rootGroup, colliders, doors, origin, 'z', hallHalfW, wingMinZ + 0.3, wingMaxZ - 0.3, -4.5, 4.0,
    0, upperY, 0.6, wallMat, woodMat, doorWoodMat, goldMat,
    'vk_f1_east_door', 'Ruang Makan Perwira', 1
  );
  // Floor 2 Hinged Doors (upperY .. h) — 100% Enclosed Upper Chambers!
  addPartitionWallWithHingedDoor(
    rootGroup, colliders, doors, origin, 'z', -hallHalfW, wingMinZ + 0.3, wingMaxZ - 0.3, -5.5, 3.8,
    upperY, h - upperY, 0.6, wallMat, woodMat, doorWoodMat, goldMat,
    'vk_f2_west_door', 'Kamar Pribadi Komandan', -1
  );
  addPartitionWallWithHingedDoor(
    rootGroup, colliders, doors, origin, 'z', hallHalfW, wingMinZ + 0.3, wingMaxZ - 0.3, -5.5, 3.8,
    upperY, h - upperY, 0.6, wallMat, woodMat, doorWoodMat, goldMat,
    'vk_f2_east_door', 'Ruang Strategi Perwira', 1
  );

  // Heavy Timber Ceiling Beams in Central Hall
  for (let z = -hallHalfD + 4; z <= hallHalfD - 4; z += 5.5) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(hallHalfW * 2 - 1, 0.5, 0.6), woodMat);
    beam.position.set(0, h - 0.25, z);
    beam.userData.nonWalkable = true;
    rootGroup.add(beam);
  }

  // CENTRAL THRONE / TACTICAL WAR HALL (Strictly Ceremonial + Tactical Core, ZERO Beds/Kitchen)
  const carpet = createCarpetMesh(6.0, 23.0, 0x7f1d1d, 0xd97706);
  carpet.position.set(0, 0, -1.5);
  rootGroup.add(carpet);

  const warTable = createImperialWarTableMesh();
  warTable.scale.set(1.28, 1.05, 1.28);
  warTable.position.set(0, 0, -1.5);
  rootGroup.add(warTable);
  colliders.push({
    type: 'box',
    minX: origin.x - 2.4,
    maxX: origin.x + 2.4,
    minZ: origin.z - 3.6,
    maxZ: origin.z + 0.6,
    minY: origin.y,
    maxY: origin.y + 2.6,
    label: 'Meja Peta Taktik Perang',
  });
  for (const [cx, cz, ry] of [[-2.9, -1.5, Math.PI / 2], [2.9, -1.5, -Math.PI / 2], [0, 1.3, 0]] as [number, number, number][]) {
    const ch = createChairMesh(woodMat, 0x7f1d1d);
    ch.position.set(cx, 0, cz);
    ch.rotation.y = ry;
    rootGroup.add(ch);
  }

  // Flanking Stone Pillars along Central Aisle with Hanging War Banners
  for (const px of [-8.2, 8.2]) {
    for (const pz of [-9.5, 1.0, 10.5]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, h, 1.1), wallMat);
      col.position.set(px, h * 0.5, pz);
      col.userData.nonWalkable = true;
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 3.8), bannerMat);
      banner.position.set(px + (px < 0 ? 0.62 : -0.62), 4.4, pz);
      banner.rotation.y = Math.PI / 2;
      rootGroup.add(col, banner);
      colliders.push({
        type: 'circle',
        x: origin.x + px,
        z: origin.z + pz,
        radius: 0.78,
        minY: origin.y,
        maxY: origin.y + h,
        label: 'Pilar Aula Benteng',
      });
    }
  }

  // Roaring Stone Fireplace, Wall War Map & Scroll Cabinet on Central North Wall
  const fire = createFireplaceNoLight(wallMat, woodMat);
  fire.position.set(-5.6, 0, -hallHalfD + 0.9);
  rootGroup.add(fire);
  colliders.push({
    type: 'box',
    minX: origin.x - 7.4,
    maxX: origin.x - 3.8,
    minZ: origin.z - hallHalfD,
    maxZ: origin.z - hallHalfD + 1.9,
    minY: origin.y,
    maxY: origin.y + 5.2,
    label: 'Perapian Batu Komandan',
  });

  const mapBoardFrame = new THREE.Mesh(new THREE.BoxGeometry(5.4, 3.2, 0.16), woodMat);
  mapBoardFrame.position.set(0, 3.1, -hallHalfD + 0.48);
  const mapBoardCanvas = new THREE.Mesh(
    new THREE.BoxGeometry(4.9, 2.7, 0.2),
    new THREE.MeshLambertMaterial({ color: 0xe7d3a7 })
  );
  mapBoardCanvas.position.set(0, 3.1, -hallHalfD + 0.52);
  rootGroup.add(mapBoardFrame, mapBoardCanvas);

  const scrollCab = createLargeBookcase(3.2, 4.4, woodMat, [0xd97706, 0x991b1b, 0xb45309]);
  scrollCab.position.set(5.6, 0, -hallHalfD + 0.85);
  rootGroup.add(scrollCab);
  colliders.push({
    type: 'box',
    minX: origin.x + 3.9,
    maxX: origin.x + 7.3,
    minZ: origin.z - hallHalfD,
    maxZ: origin.z - hallHalfD + 1.4,
    minY: origin.y,
    maxY: origin.y + 4.8,
    label: 'Lemari Gulungan Perang',
  });

  // Glowing Perimeter Torches
  for (const tx of [-hallHalfW + 0.55, hallHalfW - 0.55, -wingOuterX + 0.55, wingOuterX - 0.55]) {
    for (const tz of [-12.5, 0.5]) {
      const torch = createWallTorchMesh(ironMat);
      torch.position.set(tx, 3.4, tz);
      torch.rotation.y = tx < 0 && tx > -hallHalfW ? -Math.PI / 2 : tx <= -wingOuterX + 1 || tx === -hallHalfW + 0.55 ? Math.PI / 2 : -Math.PI / 2;
      rootGroup.add(torch);
    }
  }

  // FLOOR 1 LEFT WING (-32 .. -14): GUDANG SENJATA & BAJA (Armory & Workbench)
  const armoryRug = createCarpetMesh(11.0, 14.0, 0x334155, 0x64748b);
  armoryRug.position.set(-23.0, 0, -5.5);
  rootGroup.add(armoryRug);
  for (const wz of [-12.5, -5.5, 1.5]) {
    const rack = createWeaponRackMesh();
    rack.position.set(-wingOuterX + 1.4, 0, wz);
    rack.rotation.y = Math.PI / 2;
    rootGroup.add(rack);
    colliders.push({
      type: 'circle',
      x: origin.x - wingOuterX + 1.4,
      z: origin.z + wz,
      radius: 1.0,
      minY: origin.y,
      maxY: origin.y + 3.5,
      label: 'Rak Senjata Perang',
    });
  }
  for (const az of [-12.5, 1.0]) {
    const stand = createArmorStandMesh(ironMat, goldMat, woodMat);
    stand.position.set(-21.5, 0, az);
    stand.rotation.y = Math.PI / 2;
    rootGroup.add(stand);
    colliders.push({
      type: 'circle',
      x: origin.x - 21.5,
      z: origin.z + az,
      radius: 0.9,
      minY: origin.y,
      maxY: origin.y + 3.2,
      label: 'Manekin Armor Baja',
    });
  }
  const armoryBench = createCarvedLeggedTableMesh(3.6, 1.8, woodMat, ironMat, 0x475569, 'council');
  armoryBench.position.set(-24.8, 0, -5.5);
  armoryBench.rotation.y = Math.PI * 0.5;
  const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.6), ironMat);
  anvil.position.set(-24.8, 1.38, -5.5);
  rootGroup.add(armoryBench, anvil);
  colliders.push({
    type: 'box',
    minX: origin.x - 25.9,
    maxX: origin.x - 23.7,
    minZ: origin.z - 7.5,
    maxZ: origin.z - 3.5,
    minY: origin.y,
    maxY: origin.y + 2.4,
    label: 'Meja Perawatan Senjata',
  });

  // FLOOR 1 RIGHT WING (+14 .. +32): RUANG MAKAN & PERAPIAN PERWIRA (Officers' Mess)
  const messRug = createCarpetMesh(12.0, 15.0, 0x7f1d1d, 0xf59e0b);
  messRug.position.set(23.0, 0, -5.5);
  rootGroup.add(messRug);

  const messTable = createCarvedLeggedTableMesh(7.6, 2.3, woodMat, goldMat, 0x991b1b, 'banquet');
  messTable.position.set(23.0, 0, -5.5);
  messTable.rotation.y = Math.PI * 0.5;
  rootGroup.add(messTable);
  colliders.push({
    type: 'box',
    minX: origin.x + 21.7,
    maxX: origin.x + 24.3,
    minZ: origin.z - 9.4,
    maxZ: origin.z - 1.6,
    minY: origin.y,
    maxY: origin.y + 2.2,
    label: 'Meja Makan Perwira',
  });
  for (const cx of [21.1, 24.9]) {
    for (const cz of [-8.0, -5.5, -3.0]) {
      const ch = createChairMesh(woodMat, 0x7f1d1d);
      ch.position.set(cx, 0, cz);
      ch.rotation.y = cx < 23 ? Math.PI * 0.5 : -Math.PI * 0.5;
      rootGroup.add(ch);
    }
  }
  const messHearth = createFireplaceNoLight(wallMat, woodMat);
  messHearth.position.set(wingOuterX - 0.9, 0, -5.5);
  messHearth.rotation.y = -Math.PI * 0.5;
  rootGroup.add(messHearth);
  colliders.push({
    type: 'box',
    minX: origin.x + wingOuterX - 1.9,
    maxX: origin.x + wingOuterX,
    minZ: origin.z - 7.3,
    maxZ: origin.z - 3.7,
    minY: origin.y,
    maxY: origin.y + 5.2,
    label: 'Perapian Ruang Perwira',
  });
  for (const [bx, by, bz] of [[25.5, 0.65, -15.0], [27.2, 0.65, -15.0], [26.35, 1.85, -15.0]] as [number, number, number][]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.56, 1.3, 10), woodMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(bx, by, bz);
    rootGroup.add(barrel);
  }
  colliders.push({
    type: 'box',
    minX: origin.x + 24.6,
    maxX: origin.x + 28.1,
    minZ: origin.z - 16.0,
    maxZ: origin.z - 13.8,
    minY: origin.y,
    maxY: origin.y + 3.0,
    label: 'Rak Tong Persediaan',
  });

  // FLOOR 2 (upperY = 6.5): U-BALCONY CORRIDOR + BOTH FULLY ENCLOSED OUTER WING CHAMBERS
  // Outer Left Wing Floor 2 Slab + Outer Right Wing Floor 2 Slab (full closed room footprints)
  addWalkableSlab(rootGroup, wingW, 0.45, wingD, -hallHalfW - wingW * 0.5, upperY - 0.225, wingCenterZ, upperFloorMat, 'Lantai 2 Kamar Komandan');
  addWalkableSlab(rootGroup, wingW, 0.45, wingD, hallHalfW + wingW * 0.5, upperY - 0.225, wingCenterZ, upperFloorMat, 'Lantai 2 Ruang Strategi Perwira');
  // Central Hall Clean U-Balcony Corridor Slabs (X: -14..-9.4, +9.4..+14, & North bridge -17..-11.2)
  addWalkableSlab(rootGroup, 4.6, 0.45, 22.0, -11.7, upperY - 0.225, -4.0, upperFloorMat, 'Koridor Balkon Atas Barat');
  addWalkableSlab(rootGroup, 4.6, 0.45, 22.0, 11.7, upperY - 0.225, -4.0, upperFloorMat, 'Koridor Balkon Atas Timur');
  addWalkableSlab(rootGroup, 18.8, 0.45, 5.8, 0, upperY - 0.225, -14.1, upperFloorMat, 'Jembatan Balkon Atas Utara');

  // Staircase ascending along East Balcony Corridor edge from Z=+14.5 (Y=0) to Z=+6.5 (Y=upperY)
  addStaircase(rootGroup, 3.8, 16, 0, upperY, 14.5, 6.5, 11.6, woodMat, goldMat, ironMat, {
    colliders,
    origin,
    label: 'Fondasi Tangga Aula Val-Kragor',
    stairZones,
    carpetMat: bannerMat,
    carpetTrimMat: goldMat,
  });

  // Clean U-Balcony Guardrails overlooking Central War Hall (height-aware: Y >= upperY - 0.3)
  const addUpperRail = (rw: number, rd: number, rx: number, rz: number) => {
    const rMesh = new THREE.Mesh(new THREE.BoxGeometry(rw, 1.0, rd), woodMat);
    rMesh.position.set(rx, upperY + 0.5, rz);
    rMesh.userData.nonWalkable = true;
    rootGroup.add(rMesh);
    colliders.push({
      type: 'box',
      minX: origin.x + rx - rw * 0.5 - 0.1,
      maxX: origin.x + rx + rw * 0.5 + 0.1,
      minZ: origin.z + rz - rd * 0.5 - 0.1,
      maxZ: origin.z + rz + rd * 0.5 + 0.1,
      minY: origin.y + upperY - 0.3,
      maxY: origin.y + upperY + 3.0,
      label: 'Pagar Balkon Atas Benteng',
    });
  };
  addUpperRail(0.32, 18.0, 9.4, -2.2);
  addUpperRail(0.32, 18.0, -9.4, -2.2);
  addUpperRail(18.8, 0.32, 0, -11.2);
  addUpperRail(4.6, 0.32, -11.7, 6.8);

  // FLOOR 2 LEFT CHAMBER (-32..-14, -17..+5): KAMAR TIDUR KOMANDAN (100% 4-Wall Closed)
  const bedRug = createCarpetMesh(9.5, 12.0, 0x7f1d1d, 0xd97706);
  bedRug.position.set(-23.0, upperY, -5.5);
  rootGroup.add(bedRug);

  const cmdBed = createCanopyBedMesh(woodMat, 0x7f1d1d, woodMat);
  cmdBed.position.set(-27.2, upperY, -5.5);
  cmdBed.rotation.y = Math.PI * 0.5;
  rootGroup.add(cmdBed);
  colliders.push({
    type: 'box',
    minX: origin.x - 29.6,
    maxX: origin.x - 24.8,
    minZ: origin.z - 7.4,
    maxZ: origin.z - 3.6,
    minY: origin.y + upperY,
    maxY: origin.y + upperY + 3.8,
    label: 'Ranjang Komandan Benteng',
  });

  const cmdDesk = createStudyDeskMesh(woodMat, goldMat);
  cmdDesk.position.set(-21.5, upperY, -13.6);
  const cmdChair = createChairMesh(woodMat, 0x7f1d1d);
  cmdChair.position.set(-21.5, upperY, -12.1);
  rootGroup.add(cmdDesk, cmdChair);
  colliders.push({
    type: 'box',
    minX: origin.x - 23.3,
    maxX: origin.x - 19.7,
    minZ: origin.z - 14.6,
    maxZ: origin.z - 12.5,
    minY: origin.y + upperY,
    maxY: origin.y + upperY + 2.4,
    label: 'Meja Tulis Komandan',
  });

  const cmdWardrobe = createWardrobeMesh(woodMat, goldMat);
  cmdWardrobe.position.set(-28.5, upperY, 3.3);
  cmdWardrobe.rotation.y = Math.PI;
  rootGroup.add(cmdWardrobe);
  colliders.push({
    type: 'box',
    minX: origin.x - 30.0,
    maxX: origin.x - 27.0,
    minZ: origin.z + 2.5,
    maxZ: origin.z + 4.3,
    minY: origin.y + upperY,
    maxY: origin.y + upperY + 3.8,
    label: 'Lemari Pakaian Komandan',
  });

  const cmdBooks = createLargeBookcase(3.4, 4.4, woodMat, [0x991b1b, 0xd97706, 0x1e3a8a]);
  cmdBooks.position.set(-30.9, upperY, -12.5);
  cmdBooks.rotation.y = Math.PI * 0.5;
  rootGroup.add(cmdBooks);
  colliders.push({
    type: 'box',
    minX: origin.x - 31.6,
    maxX: origin.x - 30.1,
    minZ: origin.z - 14.4,
    maxZ: origin.z - 10.6,
    minY: origin.y + upperY,
    maxY: origin.y + upperY + 4.8,
    label: 'Rak Buku Strategi Komandan',
  });

  const westWin = createGlowingWindowMesh(4.0, 3.2, 0xbae6fd, woodMat, 0x475569);
  westWin.position.set(-wingOuterX + 0.42, upperY + 3.2, -5.5);
  rootGroup.add(westWin);

  const chest = createChestProp('chest_vk_command', -28.0, upperY, -14.8, origin, colliders);
  rootGroup.add(chest.group);

  // FLOOR 2 RIGHT CHAMBER (+14..+32, -17..+5): RUANG STRATEGI & ZIRAH PERWIRA (100% 4-Wall Closed)
  const stratRug = createCarpetMesh(10.0, 13.0, 0x1e3a8a, 0xd97706);
  stratRug.position.set(23.0, upperY, -5.5);
  rootGroup.add(stratRug);

  const stratTable = createCarvedLeggedTableMesh(5.2, 2.5, woodMat, goldMat, 0xb45309, 'council');
  stratTable.position.set(23.0, upperY, -5.5);
  rootGroup.add(stratTable);
  colliders.push({
    type: 'box',
    minX: origin.x + 20.2,
    maxX: origin.x + 25.8,
    minZ: origin.z - 7.0,
    maxZ: origin.z - 4.0,
    minY: origin.y + upperY,
    maxY: origin.y + upperY + 2.2,
    label: 'Meja Strategi Perwira',
  });
  for (const [cx, cz, ry] of [[21.5, -3.5, Math.PI], [24.5, -3.5, Math.PI], [21.5, -7.5, 0], [24.5, -7.5, 0]] as [number, number, number][]) {
    const ch = createChairMesh(woodMat, 0x1e3a8a);
    ch.position.set(cx, upperY, cz);
    ch.rotation.y = ry;
    rootGroup.add(ch);
  }
  for (const az of [-12.0, 1.0]) {
    const stand = createArmorStandMesh(ironMat, goldMat, woodMat);
    stand.position.set(29.8, upperY, az);
    stand.rotation.y = -Math.PI * 0.5;
    rootGroup.add(stand);
    colliders.push({
      type: 'circle',
      x: origin.x + 29.8,
      z: origin.z + az,
      radius: 0.9,
      minY: origin.y + upperY,
      maxY: origin.y + upperY + 3.2,
      label: 'Zirah Kehormatan Perwira',
    });
  }
  const stratBooks = createLargeBookcase(3.8, 4.4, woodMat, [0xd97706, 0x991b1b, 0x1e3a8a]);
  stratBooks.position.set(23.0, upperY, -15.8);
  rootGroup.add(stratBooks);
  const eastWin = createGlowingWindowMesh(4.0, 3.2, 0xbae6fd, woodMat, 0x475569);
  eastWin.position.set(wingOuterX - 0.42, upperY + 3.2, -5.5);
  eastWin.rotation.y = Math.PI;
  rootGroup.add(eastWin);

  // Chandeliers in Central Hall & Wing Rooms
  const chFront = createChandelierGroup(1.8, ironMat, 0xffa726);
  chFront.position.set(0, h - 0.2, 4.5);
  const chBack = createChandelierGroup(1.8, ironMat, 0xffa726);
  chBack.position.set(0, h - 0.2, -6.5);
  const chLeft2 = createChandelierGroup(1.3, ironMat, 0xfef08a);
  chLeft2.position.set(-23.0, h - 0.2, -5.5);
  const chRight2 = createChandelierGroup(1.3, ironMat, 0xfef08a);
  chRight2.position.set(23.0, h - 0.2, -5.5);
  rootGroup.add(chFront, chBack, chLeft2, chRight2);

  // NPCs positioned safely in updated wing/hall coords
  const captainGroup = createNpcModel({
    archetype: 'commander',
    theme: 'valkragor',
    indicator: 'quest_avail',
  });
  captainGroup.position.set(0, 0, -7.2);
  captainGroup.rotation.y = 0;

  const indoorGuard1 = createNpcModel({
    archetype: 'guard',
    theme: 'valkragor',
    indicator: 'none',
  });
  indoorGuard1.position.set(-7.5, 0, -4.5);
  indoorGuard1.rotation.y = -Math.PI / 2;

  const messCook = createNpcModel({
    archetype: 'cook',
    theme: 'valkragor',
    workProp: 'ladle',
    indicator: 'none',
  });
  messCook.position.set(26.5, 0, -11.0);
  messCook.rotation.y = -Math.PI / 2;

  rootGroup.add(captainGroup, indoorGuard1, messCook);

  const room: InteriorRoom = {
    id: 'valkragor_command_hall',
    name: 'Aula Komandan Val-Kragor',
    exteriorName: 'Desa Benteng Val-Kragor',
    rootGroup,
    origin,
    baseFloorY: origin.y,
    minFloorY: origin.y,
    maxCeilingY: origin.y + h,
    dimensions: { width: wingOuterX * 2, depth: hallHalfD * 2, height: h },
    colliders,
    walkableMeshes: [],
    chests: [chest],
    doors,
    stairZones,
    npcs: [
      {
        id: 'vk_command_officer',
        name: 'Tactician Haldor',
        nameId: 'Komandan Taktik Benteng',
        role: 'Panglima Meja Perang',
        archetype: 'commander',
        interactable: true,
        questIds: ['quest_frostpeak_wolves', 'side_brann_wolves'],
        group: captainGroup,
        position: [origin.x, origin.y, origin.z - 7.2],
        dialogueId: 'commander_brann',
        icon: '⚔️',
      },
      {
        id: 'vk_indoor_guard_1',
        name: 'Penjaga Gudang Senjata',
        nameId: 'Garda Dalam Val-Kragor',
        role: 'Pengawal Gudang Senjata',
        archetype: 'guard',
        interactable: false,
        group: indoorGuard1,
        position: [origin.x - 7.5, origin.y, origin.z - 4.5],
        dialogueId: 'guard_valkragor',
      },
      {
        id: 'vk_indoor_mess_cook',
        name: 'Koki Asrama Perwira',
        nameId: 'Juru Masak Benteng',
        role: 'Koki Ruang Makan Perwira',
        archetype: 'cook',
        interactable: false,
        workActivity: 'cooking',
        group: messCook,
        position: [origin.x + 26.5, origin.y, origin.z - 11.0],
        dialogueId: 'guard_valkragor',
      },
    ],
    ambientSkyHex: 0xfef3c7,
    ambientGroundHex: 0x475569,
    ambientIntensity: 1.05,
    hemiIntensity: 1.25,
    dirIntensity: 1.05,
    bgHex: 0x1e293b,
    fogHex: 0x1e293b,
    animatedParts: [],
    getFallbackFloorY: (_wx, wy) => (wy - origin.y >= 4.8 ? origin.y + upperY : origin.y),
    getFloorHeight: (wx, wy, wz) => sampleRoomFloorHeight(room, wx, wy, wz),
    getFloorLabel: (wy) =>
      wy - origin.y >= 4.8
        ? 'Lantai 2: Kamar Komandan & Ruang Strategi'
        : 'Lantai 1: Aula Taktik, Gudang & Perwira',
    clampInsideWalls: (wx, wz, r) => clampCrossWingXZ(wx, wz, 0.8 + r, origin, hallHalfW, hallHalfD, wingOuterX, wingMinZ, wingMaxZ),
    clampCameraPosition: (camPos) => {
      const clamped = clampCrossWingXZ(camPos.x, camPos.z, 1.0, origin, hallHalfW, hallHalfD, wingOuterX, wingMinZ, wingMaxZ);
      camPos.x = clamped.x;
      camPos.z = clamped.z;
      camPos.y = THREE.MathUtils.clamp(camPos.y, room.minFloorY + 0.65, room.maxCeilingY - 0.85);
    },
  };

  finalizeInteriorRoom(room);

  return {
    room,
    exitPos: { x: origin.x, y: origin.y, z: origin.z + hallHalfD - 1.6 },
    spawnInPos: { x: origin.x, y: origin.y + 0.05, z: origin.z + hallHalfD - 3.6, rotationY: Math.PI },
  };
}

/** 3B. BENGKEL PANDAI BESI VAL-KRAGOR (22 x 20 x 6.8) */
function createValKragorBlacksmith(origin: Transform): { room: InteriorRoom; exitPos: Transform; spawnInPos: Transform } {
  const w = 22;
  const d = 20;
  const h = 11.0;
  const floorMat = sharedInteriorStdMat({ color: 0x334155, roughness: 0.92, flatShading: true });
  const wallMat = sharedInteriorStdMat({ color: 0x475569, roughness: 0.9, flatShading: true });
  const ceilMat = sharedInteriorStdMat({ color: 0x291c15, roughness: 0.9 });
  const woodMat = sharedInteriorLamMat({ color: 0x5d4037, flatShading: true });
  const ironMat = sharedInteriorStdMat({ color: 0x1e293b, metalness: 0.88, roughness: 0.3 });
  const emberMat = sharedInteriorBasicMat({ color: 0xff5722 });
  const waterMat = sharedInteriorBasicMat({ color: 0x0284c7 });

  const { rootGroup, colliders, halfW, halfD } = buildShellRoom(
    'valkragor_blacksmith',
    'Bengkel Pandai Besi Val-Kragor',
    'Desa Benteng Val-Kragor',
    origin,
    w,
    d,
    h,
    floorMat,
    wallMat,
    ceilMat,
    3.2
  );

  // Blazing Forge Furnace at North End
  const hearthBase = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.2, 2.8), wallMat);
  hearthBase.position.set(0, 1.1, -halfD + 1.8);
  const chimneyHood = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.6, 4.4, 4), wallMat);
  chimneyHood.rotation.y = Math.PI / 4;
  chimneyHood.position.set(0, 4.3, -halfD + 1.8);
  const glowingCoal = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 1.4), emberMat);
  glowingCoal.position.set(0, 1.3, -halfD + 2.4);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.4, 6), new THREE.MeshBasicMaterial({ color: 0xff9800 }));
  flame.position.set(0, 2.0, -halfD + 2.4);
  rootGroup.add(hearthBase, chimneyHood, glowingCoal, flame);
  colliders.push({
    type: 'box',
    minX: origin.x - 3.0,
    maxX: origin.x + 3.0,
    minZ: origin.z - halfD,
    maxZ: origin.z - halfD + 3.4,
    label: 'Tungku Tempa Api',
  });

  // Twin Iron Anvils & Water Quenching Trough
  for (const ax of [-3.2, 3.2]) {
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.75, 8), woodMat);
    stump.position.set(ax, 0.37, -2.5);
    const anvil = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.45, 0.65), ironMat);
    anvil.position.set(ax, 0.96, -2.5);
    rootGroup.add(stump, anvil);
    colliders.push({ type: 'circle', x: origin.x + ax, z: origin.z - 2.5, radius: 0.9, label: 'Paron Tempa' });
  }

  const trough = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.75, 1.2), woodMat);
  trough.position.set(0, 0.37, -1.8);
  const troughWater = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.95), waterMat);
  troughWater.position.set(0, 0.72, -1.8);
  rootGroup.add(trough, troughWater);
  colliders.push({
    type: 'box',
    minX: origin.x - 1.3,
    maxX: origin.x + 1.3,
    minZ: origin.z - 2.5,
    maxZ: origin.z - 1.1,
    label: 'Bak Pendingin Baja',
  });

  // Sword & Armor Display Racks along East & West Walls
  for (const [rx, rz, rot] of [
    [-halfW + 1.3, -3.5, Math.PI / 2],
    [-halfW + 1.3, 2.5, Math.PI / 2],
    [halfW - 1.3, -3.5, -Math.PI / 2],
    [halfW - 1.3, 2.5, -Math.PI / 2],
  ] as [number, number, number][]) {
    const rack = createWeaponRackMesh();
    rack.position.set(rx, 0, rz);
    rack.rotation.y = rot;
    rootGroup.add(rack);
    colliders.push({ type: 'circle', x: origin.x + rx, z: origin.z + rz, radius: 1.0, label: 'Rak Pedang & Zirah' });
  }

  // Steel Armor Mannequins
  for (const mx of [-6.5, 6.5]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.25, 1.8, 6), woodMat);
    post.position.set(mx, 0.9, -6.5);
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.9, 0.52), ironMat);
    chestPlate.position.set(mx, 1.45, -6.5);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), ironMat);
    helm.position.set(mx, 2.15, -6.5);
    rootGroup.add(post, chestPlate, helm);
    colliders.push({ type: 'circle', x: origin.x + mx, z: origin.z - 6.5, radius: 0.7, label: 'Stand Zirah Baja' });
  }

  // Chandelier + Forge Smith NPC
  const ch = createChandelierGroup(1.3, ironMat, 0xff8a00);
  ch.position.set(0, h - 0.2, 0.5);
  rootGroup.add(ch);

  const smithGroup = createNpcModel({
    archetype: 'blacksmith',
    theme: 'valkragor',
    workProp: 'hammer',
    indicator: 'trader',
  });
  smithGroup.position.set(-1.6, 0, -4.4);
  smithGroup.rotation.y = -0.35;
  rootGroup.add(smithGroup);

  const chest = createChestProp('chest_vk_smith', 7.5, 0, -6.8, origin, colliders);
  rootGroup.add(chest.group);

  const room: InteriorRoom = {
    id: 'valkragor_blacksmith',
    name: 'Bengkel Pandai Besi Val-Kragor',
    exteriorName: 'Desa Benteng Val-Kragor',
    rootGroup,
    origin,
    baseFloorY: origin.y,
    minFloorY: origin.y,
    maxCeilingY: origin.y + h,
    dimensions: { width: w, depth: d, height: h },
    colliders,
    walkableMeshes: [],
    npcs: [
      {
        id: 'vk_indoor_smith',
        name: 'Master Smith Goran',
        nameId: 'Goran Pandai Besi Baja Val-Kragor',
        role: 'Pandai Besi Baja Benteng Perbatasan Hutan',
        archetype: 'blacksmith',
        interactable: true,
        workActivity: 'smithing',
        shopType: 'blacksmith',
        group: smithGroup,
        position: [origin.x - 1.6, origin.y, origin.z - 4.4],
        dialogueId: 'frostsmith_goran',
        icon: '🔨',
      },
    ],
    chests: [chest],
    ambientSkyHex: 0xffedd5,
    ambientGroundHex: 0x432818,
    ambientIntensity: 0.92,
    hemiIntensity: 1.15,
    dirIntensity: 1.0,
    bgHex: 0x261611,
    fogHex: 0x261611,
    animatedParts: [
      { mesh: flame, mode: 'bobY', speed: 8.0, baseY: 2.0, phase: 0 },
    ],
    getFallbackFloorY: () => origin.y,
    getFloorHeight: (wx, wy, wz) => sampleRoomFloorHeight(room, wx, wy, wz),
    getFloorLabel: () => 'Lantai 1: Bengkel Pandai Besi',
    clampInsideWalls: (wx, wz, r) => ({
      x: THREE.MathUtils.clamp(wx, origin.x - halfW + 0.8 + r, origin.x + halfW - 0.8 - r),
      z: THREE.MathUtils.clamp(wz, origin.z - halfD + 0.8 + r, origin.z + halfD - 0.8 - r),
    }),
    clampCameraPosition: (camPos) => clampShellRoomCamera(room, camPos),
  };

  finalizeInteriorRoom(room);

  return {
    room,
    exitPos: { x: origin.x, y: origin.y, z: origin.z + halfD - 1.6 },
    spawnInPos: { x: origin.x, y: origin.y + 0.05, z: origin.z + halfD - 3.4, rotationY: Math.PI },
  };
}

/** 3C. ISTANA KAISAR ASTRAEA (Multi-Sayap Megah + Kamar Kaisar Tertutup + Meja Berkaki Berukir) */
function createAstraeaImperialPalaceInterior(origin: Transform): { room: InteriorRoom; exitPos: Transform; spawnInPos: Transform } {
  const hallHalfW = 18.0; // Central Grand Nave X: -18 .. +18 (width 36)
  const hallHalfD = 32.0; // Central Grand Nave Z: -32 .. +32 (depth 64)
  const wingOuterX = 39.0; // Outer Wings X: -39..-18 & +18..+39 (each 21 wide)
  const wingMinZ = -20.0;
  const wingMaxZ = 6.0; // Wing depth = 26
  const wingW = wingOuterX - hallHalfW; // 21
  const wingD = wingMaxZ - wingMinZ; // 26
  const wingCenterZ = (wingMinZ + wingMaxZ) * 0.5; // -7.0
  const balcY = 7.0;
  const wingRoofY = 14.2;
  const h = 20.0;
  const wallT = 0.7;
  const doorWidth = 5.4;

  const whiteMarble = sharedInteriorStdMat({ color: 0xf8fafc, roughness: 0.2, metalness: 0.08 });
  const wingFloorMat = sharedInteriorStdMat({ color: 0xf1f5f9, roughness: 0.24, metalness: 0.06 });
  const blueMarble = sharedInteriorStdMat({ color: 0x1e3a8a, roughness: 0.25, metalness: 0.14 });
  const goldTrim = sharedInteriorStdMat({ color: 0xf59e0b, roughness: 0.22, metalness: 0.88 });
  const wallMat = sharedInteriorStdMat({ color: 0xf8fafc, roughness: 0.32 });
  const ceilMat = sharedInteriorStdMat({ color: 0xe2e8f0, roughness: 0.4 });
  const bannerBlue = sharedInteriorLamMat({ color: 0x1d4ed8, side: THREE.DoubleSide });
  const velvetRed = sharedInteriorLamMat({ color: 0x991b1b, side: THREE.DoubleSide });
  const woodMat = sharedInteriorLamMat({ color: 0x5d4037, flatShading: true });
  const doorWoodMat = sharedInteriorLamMat({ color: 0x4e342e, flatShading: true });
  const steelMat = sharedInteriorStdMat({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 });
  const sunGlow = sharedInteriorBasicMat({ color: 0xfef08a });

  const rootGroup = new THREE.Group();
  rootGroup.name = 'interior_room_astraea_imperial_palace';
  rootGroup.position.set(origin.x, origin.y, origin.z);
  const colliders: WorldCollider[] = [];
  const doors: InteriorDoor[] = [];
  const stairZones: InteriorStairZone[] = [];

  // Floor 1 Slabs (Central Nave + Left Library Wing + Right Banquet Wing)
  addWalkableSlab(rootGroup, hallHalfW * 2, 0.4, hallHalfD * 2, 0, -0.2, 0, whiteMarble, 'Lantai Nave Utama Astraea');
  addWalkableSlab(rootGroup, wingW, 0.4, wingD, -hallHalfW - wingW * 0.5, -0.2, wingCenterZ, wingFloorMat, 'Lantai Sayap Barat Perpustakaan');
  addWalkableSlab(rootGroup, wingW, 0.4, wingD, hallHalfW + wingW * 0.5, -0.2, wingCenterZ, wingFloorMat, 'Lantai Sayap Timur Perjamuan');

  // Wing Roofs at wingRoofY=14.2 + Central Nave Ceiling with circular Dome Aperture (Z=-4, R=12.6)
  for (const wx of [-hallHalfW - wingW * 0.5, hallHalfW + wingW * 0.5]) {
    const wingCeil = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.4, wingD), ceilMat);
    wingCeil.position.set(wx, wingRoofY + 0.2, wingCenterZ);
    wingCeil.userData.nonWalkable = true;
    rootGroup.add(wingCeil);
  }
  const astraeaCeil = createPerforatedCeiling(hallHalfW * 2, hallHalfD * 2, 0, -4.0, 12.6, ceilMat);
  astraeaCeil.position.set(0, h + 0.4, 0);
  rootGroup.add(astraeaCeil);

  // Vaulted Golden Coffered Dome Overhead (matching circular aperture seamlessly)
  const domeRing = new THREE.Mesh(new THREE.TorusGeometry(12.65, 0.65, 10, 32), goldTrim);
  domeRing.rotation.x = Math.PI / 2;
  domeRing.position.set(0, h + 0.05, -4.0);
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(12.65, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xfef9c3, side: THREE.BackSide })
  );
  skyDome.position.set(0, h + 0.4, -4.0);
  skyDome.scale.set(1, 0.48, 1);
  rootGroup.add(domeRing, skyDome);

  // Outer Perimeter Solid Walls (Central Hall reaches h=20, Outer Wings reach wingRoofY=14.2)
  addBoxWall(rootGroup, colliders, origin, hallHalfW * 2, h, wallT, 0, h * 0.5, -hallHalfD, wallMat, 'Dinding Utara Singgasana');
  const southSideW = (hallHalfW * 2 - doorWidth) * 0.5;
  addBoxWall(rootGroup, colliders, origin, southSideW, h, wallT, -hallHalfW + southSideW * 0.5, h * 0.5, hallHalfD, wallMat, 'Dinding Selatan Kiri');
  addBoxWall(rootGroup, colliders, origin, southSideW, h, wallT, hallHalfW - southSideW * 0.5, h * 0.5, hallHalfD, wallMat, 'Dinding Selatan Kanan');
  const southLintel = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, h - 4.4, wallT), wallMat);
  southLintel.position.set(0, 4.4 + (h - 4.4) * 0.5, hallHalfD);
  southLintel.userData.nonWalkable = true;
  rootGroup.add(southLintel);

  // Central Nave North & South outer walls outside the wing band (X = ±18, Z < -20 & Z > +6)
  addBoxWall(rootGroup, colliders, origin, wallT, h, 12.0, -hallHalfW, h * 0.5, -26.0, wallMat, 'Dinding Barat Utara Nave');
  addBoxWall(rootGroup, colliders, origin, wallT, h, 12.0, hallHalfW, h * 0.5, -26.0, wallMat, 'Dinding Timur Utara Nave');
  addBoxWall(rootGroup, colliders, origin, wallT, h, 26.0, -hallHalfW, h * 0.5, 19.0, wallMat, 'Dinding Barat Selatan Nave');
  addBoxWall(rootGroup, colliders, origin, wallT, h, 26.0, hallHalfW, h * 0.5, 19.0, wallMat, 'Dinding Timur Selatan Nave');
  // Upper Nave side walls above Wing Roof (Y: wingRoofY..h along X=±18, Z: -20..+6) so upper Nave never opens to void
  addBoxWall(rootGroup, colliders, origin, wallT, h - wingRoofY, wingD, -hallHalfW, wingRoofY + (h - wingRoofY) * 0.5, wingCenterZ, wallMat, 'Dinding Atas Barat Nave');
  addBoxWall(rootGroup, colliders, origin, wallT, h - wingRoofY, wingD, hallHalfW, wingRoofY + (h - wingRoofY) * 0.5, wingCenterZ, wallMat, 'Dinding Atas Timur Nave');

  // Outer Wing Solid Envelopes (X = ±39, North Z = -20, South Z = +6, height wingRoofY = 14.2)
  addBoxWall(rootGroup, colliders, origin, wallT, wingRoofY, wingD, -wingOuterX, wingRoofY * 0.5, wingCenterZ, wallMat, 'Dinding Barat Luar Sayap');
  addBoxWall(rootGroup, colliders, origin, wallT, wingRoofY, wingD, wingOuterX, wingRoofY * 0.5, wingCenterZ, wallMat, 'Dinding Timur Luar Sayap');
  addBoxWall(rootGroup, colliders, origin, wingW, wingRoofY, wallT, -hallHalfW - wingW * 0.5, wingRoofY * 0.5, wingMinZ, wallMat, 'Dinding Utara Sayap Barat');
  addBoxWall(rootGroup, colliders, origin, wingW, wingRoofY, wallT, -hallHalfW - wingW * 0.5, wingRoofY * 0.5, wingMaxZ, wallMat, 'Dinding Selatan Sayap Barat');
  addBoxWall(rootGroup, colliders, origin, wingW, wingRoofY, wallT, hallHalfW + wingW * 0.5, wingRoofY * 0.5, wingMinZ, wallMat, 'Dinding Utara Sayap Timur');
  addBoxWall(rootGroup, colliders, origin, wingW, wingRoofY, wallT, hallHalfW + wingW * 0.5, wingRoofY * 0.5, wingMaxZ, wallMat, 'Dinding Selatan Sayap Timur');

  // INNER PARTITION WALLS WITH HINGED DOORS BETWEEN CENTRAL HALL & WINGS (Floor 1 & Floor 2)
  addPartitionWallWithHingedDoor(
    rootGroup, colliders, doors, origin, 'z', -hallHalfW, wingMinZ + 0.3, wingMaxZ - 0.3, -7.0, 4.4,
    0, balcY, 0.65, wallMat, goldTrim, doorWoodMat, goldTrim,
    'astraea_f1_west_door', 'Perpustakaan Kerajaan', -1
  );
  addPartitionWallWithHingedDoor(
    rootGroup, colliders, doors, origin, 'z', hallHalfW, wingMinZ + 0.3, wingMaxZ - 0.3, -7.0, 4.4,
    0, balcY, 0.65, wallMat, goldTrim, doorWoodMat, goldTrim,
    'astraea_f1_east_door', 'Ruang Perjamuan Dewan', 1
  );
  addPartitionWallWithHingedDoor(
    rootGroup, colliders, doors, origin, 'z', -hallHalfW, wingMinZ + 0.3, wingMaxZ - 0.3, -7.0, 4.2,
    balcY, wingRoofY - balcY, 0.65, wallMat, goldTrim, doorWoodMat, goldTrim,
    'astraea_f2_west_door', 'Kamar Tidur Kaisar', -1
  );
  addPartitionWallWithHingedDoor(
    rootGroup, colliders, doors, origin, 'z', hallHalfW, wingMinZ + 0.3, wingMaxZ - 0.3, -7.0, 4.2,
    balcY, wingRoofY - balcY, 0.65, wallMat, goldTrim, doorWoodMat, goldTrim,
    'astraea_f2_east_door', 'Ruang Mahkota & Zirah', 1
  );

  // Gleaming White-Blue Checkered Marble Floor Inlay along Central Nave
  for (let ix = -8; ix <= 8; ix += 4) {
    for (let iz = -16; iz <= 24; iz += 4) {
      if ((Math.abs(ix / 4) + Math.abs(iz / 4)) % 2 === 1) {
        const inlay = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.025, 3.85), blueMarble);
        inlay.position.set(ix, 0.014, iz);
        inlay.userData.nonWalkable = true;
        rootGroup.add(inlay);
      }
    }
  }

  // Grand Crimson-and-Gold Ceremonial Runner (Central Nave Strictly Ceremonial)
  const runner = createCarpetMesh(5.8, 42.0, 0x991b1b, 0xf59e0b);
  runner.position.set(0, 0, 5.0);
  rootGroup.add(runner);

  // Stepped Throne Dais at North End (Z: -29 .. -18) + Canopy Pavilion + Solid Under-Podium Colliders
  addStaircase(rootGroup, 13.0, 4, 0, 1.4, -17.5, -21.5, 0, whiteMarble, goldTrim, goldTrim);
  addWalkableSlab(rootGroup, 18.0, 1.4, 9.5, 0, 0.7, -26.25, whiteMarble, 'Podium Singgasana Kaisar');
  colliders.push(
    {
      type: 'box',
      minX: origin.x - 9.0,
      maxX: origin.x - 6.6,
      minZ: origin.z - 31.0,
      maxZ: origin.z - 21.5,
      minY: origin.y - 0.4,
      maxY: origin.y + 1.05,
      label: 'Fondasi Kiri Podium Singgasana Kaisar',
    },
    {
      type: 'box',
      minX: origin.x + 6.6,
      maxX: origin.x + 9.0,
      minZ: origin.z - 31.0,
      maxZ: origin.z - 21.5,
      minY: origin.y - 0.4,
      maxY: origin.y + 1.05,
      label: 'Fondasi Kanan Podium Singgasana Kaisar',
    },
    {
      type: 'box',
      minX: origin.x - 6.7,
      maxX: origin.x + 6.7,
      minZ: origin.z - 31.0,
      maxZ: origin.z - 22.0,
      minY: origin.y - 0.4,
      maxY: origin.y + 1.05,
      label: 'Fondasi Belakang Podium Singgasana Kaisar',
    }
  );

  const throne = createImperialThroneMesh();
  throne.scale.set(1.35, 1.35, 1.35);
  throne.position.set(0, 1.4, -28.6);
  rootGroup.add(throne);
  for (const [cx, cz] of [[-3.1, -27.0], [3.1, -27.0], [-3.1, -30.2], [3.1, -30.2]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.8, 8), goldTrim);
    post.position.set(cx, 3.8, cz);
    post.userData.nonWalkable = true;
    rootGroup.add(post);
  }
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.35, 4.0), velvetRed);
  canopyRoof.position.set(0, 6.25, -28.6);
  const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.25, 4.2), goldTrim);
  canopyTrim.position.set(0, 6.05, -28.6);
  rootGroup.add(canopyRoof, canopyTrim);
  colliders.push({
    type: 'box',
    minX: origin.x - 2.0,
    maxX: origin.x + 2.0,
    minZ: origin.z - 30.6,
    maxZ: origin.z - 27.2,
    minY: origin.y,
    maxY: origin.y + 6.5,
    label: 'Takhta Kaisar Aurelius',
  });

  // Glowing Golden Sun Rose Window behind Throne
  const sunWin = new THREE.Mesh(new THREE.CircleGeometry(4.2, 24), sunGlow);
  sunWin.position.set(0, 10.4, -hallHalfD + 0.45);
  const sunRing = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.35, 8, 24), goldTrim);
  sunRing.position.set(0, 10.4, -hallHalfD + 0.48);
  rootGroup.add(sunWin, sunRing);

  // Colossal Fluted Marble Pillars along Central Nave (clear of Z > +6 Front Grand Stair Atrium)
  for (const cx of [-10.2, 10.2]) {
    for (const cz of [-15, -5, 5]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.7, 1.85), blueMarble);
      base.position.set(cx, 0.35, cz);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.85, h - 1.2, 14), whiteMarble);
      col.position.set(cx, h * 0.5, cz);
      col.userData.nonWalkable = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.7, 2.05), goldTrim);
      cap.position.set(cx, h - 0.5, cz);
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 5.0), bannerBlue);
      banner.position.set(cx + (cx < 0 ? 0.88 : -0.88), 7.8, cz);
      banner.rotation.y = Math.PI / 2;
      rootGroup.add(base, col, cap, banner);
      colliders.push({
        type: 'circle',
        x: origin.x + cx,
        z: origin.z + cz,
        radius: 1.0,
        minY: origin.y,
        maxY: origin.y + h,
        label: 'Pilar Marmer Agung',
      });
    }
  }

  // FLOOR 1 LEFT WING (-39..-18, -20..+6): PERPUSTAKAAN AGUNG KERAJAAN (Grand Royal Library)
  const libRug = createCarpetMesh(13.5, 19.5, 0x1e3a8a, 0xf59e0b);
  libRug.position.set(-28.5, 0, -7.0);
  rootGroup.add(libRug);
  const libColors = [0x991b1b, 0x1d4ed8, 0x059669, 0xd97706];
  for (const lz of [-16.5, -10.5, -3.5, 2.5]) {
    const bc = createLargeBookcase(3.8, 5.2, woodMat, libColors);
    bc.position.set(-wingOuterX + 1.0, 0, lz);
    bc.rotation.y = Math.PI / 2;
    rootGroup.add(bc);
    colliders.push({
      type: 'box',
      minX: origin.x - wingOuterX + 0.3,
      maxX: origin.x - wingOuterX + 1.8,
      minZ: origin.z + lz - 2.1,
      maxZ: origin.z + lz + 2.1,
      minY: origin.y,
      maxY: origin.y + 5.4,
      label: 'Rak Buku Perpustakaan Kerajaan',
    });
  }
  for (const lx of [-31.0, -24.5]) {
    const northBc = createLargeBookcase(4.2, 5.2, woodMat, libColors);
    northBc.position.set(lx, 0, wingMinZ + 0.9);
    rootGroup.add(northBc);
    colliders.push({
      type: 'box',
      minX: origin.x + lx - 2.3,
      maxX: origin.x + lx + 2.3,
      minZ: origin.z + wingMinZ,
      maxZ: origin.z + wingMinZ + 1.5,
      minY: origin.y,
      maxY: origin.y + 5.4,
      label: 'Rak Arsip Utara',
    });
  }
  const scholarDesk = createStudyDeskMesh(woodMat, goldTrim);
  scholarDesk.position.set(-28.5, 0, -7.0);
  scholarDesk.rotation.y = Math.PI / 2;
  const scholarChair = createChairMesh(woodMat, 0x1d4ed8);
  scholarChair.position.set(-26.9, 0, -7.0);
  scholarChair.rotation.y = -Math.PI / 2;
  rootGroup.add(scholarDesk, scholarChair);
  colliders.push({
    type: 'box',
    minX: origin.x - 29.8,
    maxX: origin.x - 27.2,
    minZ: origin.z - 9.0,
    maxZ: origin.z - 5.0,
    minY: origin.y,
    maxY: origin.y + 2.4,
    label: 'Meja Baca & Bola Dunia',
  });
  for (const wz of [-13.5, 0.0]) {
    const winF1 = createGlowingWindowMesh(2.8, 3.4, 0xbfdbfe, goldTrim, 0x1e3a8a);
    winF1.position.set(-wingOuterX + 0.45, 3.6, wz);
    rootGroup.add(winF1);
  }

  // FLOOR 1 RIGHT WING (+18..+39, -20..+6): RUANG PERJAMUAN & DEWAN BANGSAWAN (Legged Banquet Table — NO solid blocks!)
  const banquetRug = createCarpetMesh(13.5, 20.0, 0x7f1d1d, 0xf59e0b);
  banquetRug.position.set(28.5, 0, -7.0);
  rootGroup.add(banquetRug);

  const royalBanquetTable = createCarvedLeggedTableMesh(12.2, 2.8, woodMat, goldTrim, 0x991b1b, 'banquet');
  royalBanquetTable.position.set(28.5, 0, -6.5);
  royalBanquetTable.rotation.y = Math.PI * 0.5;
  rootGroup.add(royalBanquetTable);
  colliders.push({
    type: 'box',
    minX: origin.x + 26.9,
    maxX: origin.x + 30.1,
    minZ: origin.z - 12.8,
    maxZ: origin.z - 0.2,
    minY: origin.y,
    maxY: origin.y + 2.4,
    label: 'Meja Perjamuan Agung Kerajaan',
  });
  for (const cz of [-10.5, -6.5, -2.5]) {
    for (const sideSign of [-1, 1]) {
      const nc = createChairMesh(woodMat, 0x991b1b);
      nc.position.set(28.5 + sideSign * 2.25, 0, cz);
      nc.rotation.y = sideSign < 0 ? -Math.PI / 2 : Math.PI / 2;
      rootGroup.add(nc);
    }
  }
  const eastFire = createFireplaceNoLight(wallMat, goldTrim);
  eastFire.position.set(28.5, 0, wingMinZ + 0.9);
  rootGroup.add(eastFire);
  colliders.push({
    type: 'box',
    minX: origin.x + 26.6,
    maxX: origin.x + 30.4,
    minZ: origin.z + wingMinZ,
    maxZ: origin.z + wingMinZ + 1.9,
    minY: origin.y,
    maxY: origin.y + 5.2,
    label: 'Perapian Marmer Perjamuan',
  });
  for (const pz of [-13.5, -7.0, -0.5]) {
    const winF1E = createGlowingWindowMesh(2.8, 3.4, 0xfef3c7, goldTrim, 0xb45309);
    winF1E.position.set(wingOuterX - 0.45, 3.6, pz);
    winF1E.rotation.y = Math.PI;
    rootGroup.add(winF1E);
  }
  const councilPainting = createWallPaintingMesh(3.4, 2.2, goldTrim, 0x1e3a8a, 0xfbbf24);
  councilPainting.position.set(wingOuterX - 0.45, 3.6, 3.2);
  councilPainting.rotation.y = Math.PI;
  rootGroup.add(councilPainting);

  // FLOOR 2 (balcY = 7.0): CLEAN U-BALCONY CORRIDOR + BOTH FULLY ENCLOSED LUXURY WING CHAMBERS
  // Wing Floor 2 Slabs (X: -39..-18 & +18..+39)
  addWalkableSlab(rootGroup, wingW, 0.45, wingD, -hallHalfW - wingW * 0.5, balcY - 0.225, wingCenterZ, wingFloorMat, 'Lantai 2 Kamar Tidur Kaisar');
  addWalkableSlab(rootGroup, wingW, 0.45, wingD, hallHalfW + wingW * 0.5, balcY - 0.225, wingCenterZ, wingFloorMat, 'Lantai 2 Ruang Mahkota Kaisar');
  // Clean U-Shaped Balcony Walkways + Upper Stair Landing Decks (X=±10.2, Z=+5..+10.5)
  addWalkableSlab(rootGroup, 5.2, 0.45, 64.0, -15.4, balcY - 0.225, 0, whiteMarble, 'Balkon Koridor Barat Istana');
  addWalkableSlab(rootGroup, 5.2, 0.45, 64.0, 15.4, balcY - 0.225, 0, whiteMarble, 'Balkon Koridor Timur Istana');
  addWalkableSlab(rootGroup, 5.3, 0.45, 5.5, -10.35, balcY - 0.225, 7.75, whiteMarble, 'Balkon Pendaratan Tangga Barat Astraea');
  addWalkableSlab(rootGroup, 5.3, 0.45, 5.5, 10.35, balcY - 0.225, 7.75, whiteMarble, 'Balkon Pendaratan Tangga Timur Astraea');
  // South Connecting Balcony across back entrance
  addWalkableSlab(rootGroup, 25.6, 0.45, 5.0, 0, balcY - 0.225, 29.5, whiteMarble, 'Balkon Penghubung Selatan Istana');

  // Guardrails strictly height-aware (Y >= balcY - 0.4), leaving stair top mouths open (Z=+10.5, X=±7.7..±13.0)
  const addAstraeaBalconyRail = (rw: number, rd: number, rx: number, rz: number, label: string) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, 1.05, rd), goldTrim);
    rail.position.set(rx, balcY + 0.55, rz);
    rail.userData.nonWalkable = true;
    rootGroup.add(rail);
    colliders.push({
      type: 'box',
      minX: origin.x + rx - rw * 0.5 - 0.1,
      maxX: origin.x + rx + rw * 0.5 + 0.1,
      minZ: origin.z + rz - rd * 0.5 - 0.1,
      maxZ: origin.z + rz + rd * 0.5 + 0.1,
      minY: origin.y + balcY - 0.4,
      maxY: origin.y + balcY + 3.0,
      label,
    });
  };
  addAstraeaBalconyRail(0.35, 36.7, -12.8, -13.35, 'Pagar Balkon Barat Utara Istana');
  addAstraeaBalconyRail(0.35, 36.7, 12.8, -13.35, 'Pagar Balkon Timur Utara Istana');
  addAstraeaBalconyRail(0.35, 16.5, -12.8, 18.75, 'Pagar Balkon Barat Selatan Istana');
  addAstraeaBalconyRail(0.35, 16.5, 12.8, 18.75, 'Pagar Balkon Timur Selatan Istana');
  addAstraeaBalconyRail(0.35, 5.5, -7.75, 7.75, 'Pagar Dalam Pendaratan Barat Istana');
  addAstraeaBalconyRail(0.35, 5.5, 7.75, 7.75, 'Pagar Dalam Pendaratan Timur Istana');
  addAstraeaBalconyRail(5.05, 0.35, -10.28, 5.0, 'Pagar Utara Pendaratan Barat Istana');
  addAstraeaBalconyRail(5.05, 0.35, 10.28, 5.0, 'Pagar Utara Pendaratan Timur Istana');
  addAstraeaBalconyRail(25.6, 0.35, 0, 27.0, 'Pagar Balkon Selatan Istana');
  addAstraeaBalconyRail(5.2, 0.35, -15.4, -31.7, 'Pagar Utara Balkon Barat');
  addAstraeaBalconyRail(5.2, 0.35, 15.4, -31.7, 'Pagar Utara Balkon Timur');

  // Grand Focal Ceremonial Twin Marble Staircases prominently open in front Nave (Z=+23.5 -> +10.0, X=±10.2)
  addStaircase(rootGroup, 4.6, 18, 0, balcY, 23.5, 10.0, -10.2, whiteMarble, goldTrim, whiteMarble, {
    colliders,
    origin,
    label: 'Fondasi Tangga Agung Barat Astraea',
    stairZones,
    carpetMat: velvetRed,
    carpetTrimMat: goldTrim,
  });
  addStaircase(rootGroup, 4.6, 18, 0, balcY, 23.5, 10.0, 10.2, whiteMarble, goldTrim, whiteMarble, {
    colliders,
    origin,
    label: 'Fondasi Tangga Agung Timur Astraea',
    stairZones,
    carpetMat: velvetRed,
    carpetTrimMat: goldTrim,
  });

  // FLOOR 2 LEFT CHAMBER (-39..-18, -20..+6): KAMAR TIDUR UTAMA KAISAR (100% 4-Wall Closed)
  const bedRug = createCarpetMesh(12.5, 16.5, 0x991b1b, 0xf59e0b);
  bedRug.position.set(-28.5, balcY, -7.0);
  rootGroup.add(bedRug);
  const royalBed = createCanopyBedMesh(woodMat, 0x991b1b, goldTrim);
  royalBed.position.set(-34.2, balcY, -7.0);
  royalBed.rotation.y = Math.PI * 0.5;
  rootGroup.add(royalBed);
  colliders.push({
    type: 'box',
    minX: origin.x - 36.6,
    maxX: origin.x - 31.8,
    minZ: origin.z - 8.9,
    maxZ: origin.z - 5.1,
    minY: origin.y + balcY,
    maxY: origin.y + balcY + 4.0,
    label: 'Ranjang Kanopi Kaisar',
  });
  const wardrobe = createWardrobeMesh(woodMat, goldTrim);
  wardrobe.position.set(-35.2, balcY, 4.2);
  wardrobe.rotation.y = Math.PI;
  const deskF2 = createStudyDeskMesh(woodMat, goldTrim);
  deskF2.position.set(-27.0, balcY, -17.5);
  const chairF2 = createChairMesh(woodMat, 0x991b1b);
  chairF2.position.set(-27.0, balcY, -16.0);
  rootGroup.add(wardrobe, deskF2, chairF2);
  colliders.push(
    {
      type: 'box',
      minX: origin.x - 36.8,
      maxX: origin.x - 33.6,
      minZ: origin.z + 3.4,
      maxZ: origin.z + 5.2,
      minY: origin.y + balcY,
      maxY: origin.y + balcY + 3.8,
      label: 'Lemari Pakaian Kerajaan',
    },
    {
      type: 'box',
      minX: origin.x - 28.8,
      maxX: origin.x - 25.2,
      minZ: origin.z - 18.5,
      maxZ: origin.z - 16.5,
      minY: origin.y + balcY,
      maxY: origin.y + balcY + 2.4,
      label: 'Meja Tulis Pribadi',
    }
  );
  for (const wz of [-13.5, 0.0]) {
    const winF2W = createGlowingWindowMesh(2.8, 3.2, 0xfef08a, goldTrim, 0x1e3a8a);
    winF2W.position.set(-wingOuterX + 0.45, balcY + 3.5, wz);
    rootGroup.add(winF2W);
  }
  const empPaint = createWallPaintingMesh(3.4, 2.2, goldTrim, 0x991b1b, 0xfbbf24);
  empPaint.position.set(-31.0, balcY + 3.5, wingMinZ + 0.48);
  empPaint.rotation.y = Math.PI * 0.5;
  rootGroup.add(empPaint);

  // FLOOR 2 RIGHT CHAMBER (+18..+39, -20..+6): RUANG MAHKOTA, ZIRAH & HARTA KERAJAAN (100% 4-Wall Closed)
  const treasRug = createCarpetMesh(12.5, 16.5, 0x1d4ed8, 0xf59e0b);
  treasRug.position.set(28.5, balcY, -7.0);
  rootGroup.add(treasRug);
  for (const az of [-13.0, -7.0, -1.0]) {
    const armor = createArmorStandMesh(steelMat, goldTrim, whiteMarble);
    armor.position.set(23.5, balcY, az);
    armor.rotation.y = Math.PI / 2;
    const casePed = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.3, 2.2), blueMarble);
    casePed.position.set(34.5, balcY + 0.65, az);
    const swordBlade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.6, 0.22), goldTrim);
    swordBlade.position.set(34.5, balcY + 2.1, az);
    rootGroup.add(armor, casePed, swordBlade);
    colliders.push(
      {
        type: 'circle',
        x: origin.x + 23.5,
        z: origin.z + az,
        radius: 0.9,
        minY: origin.y + balcY,
        maxY: origin.y + balcY + 3.2,
        label: 'Manekin Baju Zirah Kerajaan',
      },
      {
        type: 'box',
        minX: origin.x + 33.6,
        maxX: origin.x + 35.4,
        minZ: origin.z + az - 1.3,
        maxZ: origin.z + az + 1.3,
        minY: origin.y + balcY,
        maxY: origin.y + balcY + 3.0,
        label: 'Etalase Pusaka Kerajaan',
      }
    );
  }
  const crownDisplayTable = createCarvedLeggedTableMesh(3.6, 2.0, woodMat, goldTrim, 0x1d4ed8, 'council');
  crownDisplayTable.position.set(28.5, balcY, -7.0);
  rootGroup.add(crownDisplayTable);
  colliders.push({
    type: 'box',
    minX: origin.x + 26.5,
    maxX: origin.x + 30.5,
    minZ: origin.z - 8.1,
    maxZ: origin.z - 5.9,
    minY: origin.y + balcY,
    maxY: origin.y + balcY + 2.2,
    label: 'Meja Artefak Kerajaan',
  });
  for (const wz of [-13.5, 0.0]) {
    const winF2E = createGlowingWindowMesh(2.8, 3.2, 0xfef08a, goldTrim, 0x1e3a8a);
    winF2E.position.set(wingOuterX - 0.45, balcY + 3.5, wz);
    winF2E.rotation.y = Math.PI;
    rootGroup.add(winF2E);
  }

  // Hanging Chandeliers: Central Grand Nave + Wing Chambers
  for (const cz of [-14, 0, 14]) {
    const ch = createChandelierGroup(2.6, goldTrim, 0xfffbeb);
    ch.position.set(0, h - 0.2, cz);
    rootGroup.add(ch);
  }
  for (const wx of [-28.5, 28.5]) {
    const chW = createChandelierGroup(1.6, goldTrim, 0xfffbeb);
    chW.position.set(wx, wingRoofY - 0.2, -7.0);
    rootGroup.add(chW);
  }

  // Knight Honor Guard Statues flanking Dais
  for (const [kx, rot] of [[-6.8, Math.PI / 4], [6.8, -Math.PI / 4]] as [number, number][]) {
    const ks = createImperialKnightStatueMesh();
    ks.scale.setScalar(1.3);
    ks.position.set(kx, 0, -17.5);
    ks.rotation.y = rot;
    rootGroup.add(ks);
    colliders.push({
      type: 'circle',
      x: origin.x + kx,
      z: origin.z - 17.5,
      radius: 1.2,
      minY: origin.y,
      maxY: origin.y + 4.8,
      label: 'Patung Ksatria Pengawal',
    });
  }

  // Royal Treasury Chest inside enclosed Floor 2 Crown & Armor Room + NPCs
  const chest = createChestProp('chest_astraea_palace', 28.5, balcY, -17.2, origin, colliders);
  rootGroup.add(chest.group);

  const emperorNPC = createNpcModel({
    archetype: 'royalty',
    theme: 'astraea',
    indicator: 'quest_avail',
  });
  emperorNPC.position.set(0, 1.4, -25.4);
  emperorNPC.rotation.y = 0;

  const stewardNPC = createNpcModel({
    archetype: 'commander',
    theme: 'astraea',
    indicator: 'dialogue',
  });
  stewardNPC.position.set(5.2, 0, 14.0);
  stewardNPC.rotation.y = -Math.PI / 4;

  const palGuardL = createNpcModel({ archetype: 'guard', theme: 'astraea', indicator: 'none' });
  palGuardL.position.set(-4.8, 1.4, -24.2);
  const palGuardR = createNpcModel({ archetype: 'guard', theme: 'astraea', indicator: 'none' });
  palGuardR.position.set(4.8, 1.4, -24.2);

  const libScholar = createNpcModel({
    archetype: 'scholar_mage',
    theme: 'astraea',
    hatStyle: 'hood',
    indicator: 'none',
  });
  libScholar.position.set(-24.8, 0, -9.5);
  libScholar.rotation.y = -Math.PI / 2;

  rootGroup.add(emperorNPC, stewardNPC, palGuardL, palGuardR, libScholar);

  const room: InteriorRoom = {
    id: 'astraea_imperial_palace',
    name: 'Istana Kaisar Astraea',
    exteriorName: 'Ibukota Kerajaan Emas Astraea',
    rootGroup,
    origin,
    baseFloorY: origin.y,
    minFloorY: origin.y,
    maxCeilingY: origin.y + h,
    dimensions: { width: wingOuterX * 2, depth: hallHalfD * 2, height: h },
    colliders,
    walkableMeshes: [],
    chests: [chest],
    doors,
    stairZones,
    npcs: [
      {
        id: 'astraea_indoor_emperor',
        name: 'Emperor Aurelius',
        nameId: 'Paduka Kaisar Aurelius Astraea',
        role: 'Kaisar Kekaisaran Astraea',
        archetype: 'royalty',
        interactable: true,
        questIds: ['side_astraea_chronicle'],
        group: emperorNPC,
        position: [origin.x, origin.y + 1.4, origin.z - 25.4],
        dialogueId: 'emperor_aurelius',
        icon: '👑',
      },
      {
        id: 'astraea_indoor_steward',
        name: 'Marshal Vane',
        nameId: 'Panglima Perang Vane',
        role: 'Panglima Legiun Istana',
        archetype: 'commander',
        interactable: true,
        group: stewardNPC,
        position: [origin.x + 5.2, origin.y, origin.z + 14.0],
        dialogueId: 'marshal_vane',
        icon: '⚔️',
      },
      {
        id: 'astraea_palace_guard_l',
        name: 'Pengawal Singgasana Barat',
        nameId: 'Garda Emas Istana',
        role: 'Pengawal Kaisar',
        archetype: 'guard',
        interactable: false,
        group: palGuardL,
        position: [origin.x - 4.8, origin.y + 1.4, origin.z - 24.2],
        dialogueId: 'guard_astraea',
      },
      {
        id: 'astraea_palace_guard_r',
        name: 'Pengawal Singgasana Timur',
        nameId: 'Garda Emas Istana',
        role: 'Pengawal Kaisar',
        archetype: 'guard',
        interactable: false,
        group: palGuardR,
        position: [origin.x + 4.8, origin.y + 1.4, origin.z - 24.2],
        dialogueId: 'guard_astraea',
      },
      {
        id: 'astraea_palace_scholar',
        name: 'Arsiparis Istana',
        nameId: 'Cendekiawan Perpustakaan Istana',
        role: 'Pengkaji Arsip Kerajaan',
        archetype: 'scholar_mage',
        interactable: false,
        group: libScholar,
        position: [origin.x - 24.8, origin.y, origin.z - 9.5],
        dialogueId: 'astraea_herald_lore',
      },
    ],
    ambientSkyHex: 0xfef3c7,
    ambientGroundHex: 0x475569,
    ambientIntensity: 1.05,
    hemiIntensity: 1.25,
    dirIntensity: 1.08,
    bgHex: 0x1e293b,
    fogHex: 0x1e293b,
    animatedParts: [],
    getFallbackFloorY: (_wx, wy) => (wy - origin.y >= 5.2 ? origin.y + balcY : origin.y),
    getFloorHeight: (wx, wy, wz) => sampleRoomFloorHeight(room, wx, wy, wz),
    getFloorLabel: (wy) =>
      wy - origin.y >= 5.2
        ? 'Lantai 2: Kamar Kaisar & Ruang Mahkota'
        : 'Lantai 1: Singgasana, Perpustakaan & Perjamuan',
    clampInsideWalls: (wx, wz, r) => clampCrossWingXZ(wx, wz, 0.9 + r, origin, hallHalfW, hallHalfD, wingOuterX, wingMinZ, wingMaxZ),
    clampCameraPosition: (camPos) => {
      const clamped = clampCrossWingXZ(camPos.x, camPos.z, 1.0, origin, hallHalfW, hallHalfD, wingOuterX, wingMinZ, wingMaxZ);
      camPos.x = clamped.x;
      camPos.z = clamped.z;
      camPos.y = THREE.MathUtils.clamp(camPos.y, room.minFloorY + 0.65, room.maxCeilingY - 0.85);
    },
  };

  finalizeInteriorRoom(room);

  return {
    room,
    exitPos: { x: origin.x, y: origin.y, z: origin.z + hallHalfD - 2.0 },
    spawnInPos: { x: origin.x, y: origin.y + 0.05, z: origin.z + hallHalfD - 4.8, rotationY: Math.PI },
  };
}

/** 3D. TAVERN & TOKO IBUKOTA ASTRAEA (26 x 22 x 7.2) */
function createAstraeaTavernInterior(origin: Transform): { room: InteriorRoom; exitPos: Transform; spawnInPos: Transform } {
  const w = 26;
  const d = 22;
  const h = 11.5;
  const floorMat = sharedInteriorLamMat({ color: 0x5c3d28, flatShading: true });
  const wallMat = sharedInteriorLamMat({ color: 0xe7dfd5, flatShading: true });
  const timberMat = sharedInteriorLamMat({ color: 0x3e2723, flatShading: true });
  const ceilMat = sharedInteriorLamMat({ color: 0x2c1b12, flatShading: true });
  const brassMat = sharedInteriorStdMat({ color: 0xd97706, metalness: 0.8, roughness: 0.3 });

  const { rootGroup, colliders, halfW, halfD } = buildShellRoom(
    'astraea_tavern',
    'Tavern & Toko Ibukota Astraea',
    'Ibukota Kerajaan Emas Astraea',
    origin,
    w,
    d,
    h,
    floorMat,
    wallMat,
    ceilMat,
    3.2
  );

  // Timber Wall Pillars & Ceiling Rafters
  for (let z = -halfD + 4; z <= halfD - 4; z += 5.5) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w - 1, 0.38, 0.45), timberMat);
    beam.position.set(0, h - 0.2, z);
    beam.userData.nonWalkable = true;
    rootGroup.add(beam);
  }

  // Long Curved Bar Counter on North Side
  const barBody = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.25, 1.5), timberMat);
  barBody.position.set(0, 0.62, -6.2);
  const barSide = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.25, 4.2), timberMat);
  barSide.position.set(-4.5, 0.62, -8.2);
  rootGroup.add(barBody, barSide);
  colliders.push({
    type: 'box',
    minX: origin.x - 5.4,
    maxX: origin.x + 5.4,
    minZ: origin.z - 9.2,
    maxZ: origin.z - 5.3,
    label: 'Meja Bar Tavern Astraea',
  });

  // Giant Wine & Ale Barrels stacked behind bar
  for (let b = -3.6; b <= 3.6; b += 1.8) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 1.35, 12), timberMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(b, 0.85, -halfD + 1.2);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.12, 12), brassMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(b, 0.85, -halfD + 1.2);
    rootGroup.add(barrel, band);
  }

  // Potion & Merchandise Shelves along East Wall (Shop Section!)
  const potColors = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b];
  for (const sz of [-5.5, 0.5, 5.5]) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 3.8), timberMat);
    shelf.position.set(halfW - 1.1, 1.6, sz);
    rootGroup.add(shelf);
    for (let r = 0; r < 3; r++) {
      for (let p = -1; p <= 1; p++) {
        const bottle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.18, 0.36, 8),
          sharedInteriorBasicMat({ color: potColors[(r + p + 3) % potColors.length] })
        );
        bottle.position.set(halfW - 1.3, 0.8 + r * 0.9, sz + p * 0.95);
        rootGroup.add(bottle);
      }
    }
    colliders.push({
      type: 'box',
      minX: origin.x + halfW - 1.8,
      maxX: origin.x + halfW,
      minZ: origin.z + sz - 2.0,
      maxZ: origin.z + sz + 2.0,
      label: 'Rak Barang & Ramuan Toko',
    });
  }

  // Warm Dining Tables with Glowing Candles
  for (const [tx, tz] of [[-7.0, 2.0], [5.5, 2.0], [-7.0, -2.5]]) {
    const tbl = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.14, 12), timberMat);
    tbl.position.set(tx, 0.95, tz);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 0.9, 8), timberMat);
    leg.position.set(tx, 0.45, tz);
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.25, 6), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    candle.position.set(tx, 1.14, tz);
    rootGroup.add(tbl, leg, candle);
    colliders.push({ type: 'circle', x: origin.x + tx, z: origin.z + tz, radius: 1.5, label: 'Meja Tamu Tavern' });
  }

  const rug = createCarpetMesh(6.0, 8.5, 0x7f1d1d, 0xfbbf24);
  rug.position.set(0, 0, 2.0);
  rootGroup.add(rug);

  const fire = createFireplaceNoLight(new THREE.MeshLambertMaterial({ color: 0x475569 }), timberMat);
  fire.position.set(-halfW + 1.1, 0, 0);
  fire.rotation.y = Math.PI / 2;
  rootGroup.add(fire);
  colliders.push({
    type: 'box',
    minX: origin.x - halfW,
    maxX: origin.x - halfW + 1.9,
    minZ: origin.z - 1.8,
    maxZ: origin.z + 1.8,
    label: 'Perapian Tavern',
  });

  const ch = createChandelierGroup(1.7, brassMat, 0xffd54f);
  ch.position.set(0, h - 0.2, 0.5);
  rootGroup.add(ch);

  const barkeep = createNpcModel({
    archetype: 'merchant',
    theme: 'astraea',
    variantSeed: 3,
    indicator: 'trader',
  });
  barkeep.position.set(0, 0, -7.8);
  barkeep.rotation.y = 0;

  const tavCook = createNpcModel({
    archetype: 'cook',
    theme: 'astraea',
    workProp: 'ladle',
    indicator: 'none',
  });
  tavCook.position.set(-halfW + 2.5, 0, -1.2);
  tavCook.rotation.y = -Math.PI / 2;

  const tavGuest = createNpcModel({
    archetype: 'villager',
    theme: 'astraea',
    variantSeed: 5,
    indicator: 'none',
  });
  tavGuest.position.set(-5.0, 0, 2.0);
  tavGuest.rotation.y = -Math.PI / 2;

  rootGroup.add(barkeep, tavCook, tavGuest);

  const chest = createChestProp('chest_astraea_tavern', 9.2, 0, -8.5, origin, colliders);
  rootGroup.add(chest.group);

  const room: InteriorRoom = {
    id: 'astraea_tavern',
    name: 'Tavern & Toko Ibukota Astraea',
    exteriorName: 'Ibukota Kerajaan Emas Astraea',
    rootGroup,
    origin,
    baseFloorY: origin.y,
    minFloorY: origin.y,
    maxCeilingY: origin.y + h,
    dimensions: { width: w, depth: d, height: h },
    colliders,
    walkableMeshes: [],
    npcs: [
      {
        id: 'astraea_tavern_keeper',
        name: 'Saudagar Lyra Tavern',
        nameId: 'Saudagar & Pengelola Tavern Lyra',
        role: 'Saudagar Pusaka & Tavern',
        archetype: 'merchant',
        interactable: true,
        shopType: 'mystic',
        group: barkeep,
        position: [origin.x, origin.y, origin.z - 7.8],
        dialogueId: 'merchant_lyra',
        icon: '🍺',
      },
      {
        id: 'astraea_tavern_chef',
        name: 'Koki Tavern Astraea',
        nameId: 'Juru Masak Perapian Tavern',
        role: 'Koki Penginapan',
        archetype: 'cook',
        interactable: false,
        workActivity: 'cooking',
        group: tavCook,
        position: [origin.x - halfW + 2.5, origin.y, origin.z - 1.2],
        dialogueId: 'merchant_lyra',
      },
      {
        id: 'astraea_tavern_guest',
        name: 'Tamu Tavern',
        nameId: 'Petualang Beristirahat',
        role: 'Tamu Penginapan',
        archetype: 'villager',
        interactable: false,
        group: tavGuest,
        position: [origin.x - 5.0, origin.y, origin.z + 2.0],
        dialogueId: 'merchant_lyra',
      },
    ],
    chests: [chest],
    ambientSkyHex: 0xfef3c7,
    ambientGroundHex: 0x57534e,
    ambientIntensity: 0.95,
    hemiIntensity: 1.15,
    dirIntensity: 1.0,
    bgHex: 0x261a11,
    fogHex: 0x261a11,
    animatedParts: [],
    getFallbackFloorY: () => origin.y,
    getFloorHeight: (wx, wy, wz) => sampleRoomFloorHeight(room, wx, wy, wz),
    getFloorLabel: () => 'Lantai 1: Tavern & Toko Ibukota',
    clampInsideWalls: (wx, wz, r) => ({
      x: THREE.MathUtils.clamp(wx, origin.x - halfW + 0.8 + r, origin.x + halfW - 0.8 - r),
      z: THREE.MathUtils.clamp(wz, origin.z - halfD + 0.8 + r, origin.z + halfD - 0.8 - r),
    }),
    clampCameraPosition: (camPos) => clampShellRoomCamera(room, camPos),
  };

  finalizeInteriorRoom(room);

  return {
    room,
    exitPos: { x: origin.x, y: origin.y, z: origin.z + halfD - 1.6 },
    spawnInPos: { x: origin.x, y: origin.y + 0.05, z: origin.z + halfD - 3.6, rotationY: Math.PI },
  };
}

/** 3E. ISTANA SULTAN SOLARIA (Multi-Sayap Luas + Kamar Tertutup + Kubah Bersih Tanpa Potongan Segitiga) */
function createSolariaSultanPalaceInterior(origin: Transform): { room: InteriorRoom; exitPos: Transform; spawnInPos: Transform } {
  const hallHalfW = 18.0; // Central Hall X: -18 .. +18 (width 36)
  const hallHalfD = 32.0; // Central Hall Z: -32 .. +32 (depth 64)
  const wingOuterX = 39.0; // Outer Wings X: -39..-18 & +18..+39 (each 21 wide)
  const wingMinZ = -20.0;
  const wingMaxZ = 6.0; // Wing depth 26
  const wingW = wingOuterX - hallHalfW; // 21
  const wingD = wingMaxZ - wingMinZ; // 26
  const wingCenterZ = (wingMinZ + wingMaxZ) * 0.5; // -7.0
  const galY = 7.0;
  const wingRoofY = 14.2;
  const h = 21.0;
  const wallT = 0.7;
  const doorWidth = 5.4;

  const ivoryMarble = sharedInteriorStdMat({ color: 0xfef9c3, roughness: 0.24, metalness: 0.06 });
  const wingFloorMat = sharedInteriorStdMat({ color: 0xfef3c7, roughness: 0.28, metalness: 0.05 });
  const warmSandstone = sharedInteriorStdMat({ color: 0xf5deb3, roughness: 0.45 });
  const turquoiseTile = sharedInteriorStdMat({ color: 0x0d9488, roughness: 0.22, metalness: 0.25 });
  const lapisAccent = sharedInteriorStdMat({ color: 0x0369a1, roughness: 0.28, metalness: 0.35 });
  const goldMat = sharedInteriorStdMat({ color: 0xfbbf24, roughness: 0.18, metalness: 0.9 });
  const ceilMat = sharedInteriorStdMat({ color: 0xfef3c7, roughness: 0.4 });
  const woodMat = sharedInteriorLamMat({ color: 0x6b3e1b, flatShading: true });
  const doorWoodMat = sharedInteriorLamMat({ color: 0x542e12, flatShading: true });
  const silkRed = sharedInteriorLamMat({ color: 0x991b1b, side: THREE.DoubleSide });
  const silkTeal = sharedInteriorLamMat({ color: 0x0f766e, side: THREE.DoubleSide });
  const poolWaterMat = sharedInteriorStdMat({
    color: 0x22d3ee,
    roughness: 0.08,
    metalness: 0.25,
    transparent: true,
    opacity: 0.85,
  });
  const lanternGlow = sharedInteriorBasicMat({ color: 0xfde047 });

  const rootGroup = new THREE.Group();
  rootGroup.name = 'interior_room_solaria_sultan_palace';
  rootGroup.position.set(origin.x, origin.y, origin.z);
  const colliders: WorldCollider[] = [];
  const doors: InteriorDoor[] = [];
  const stairZones: InteriorStairZone[] = [];

  // Floor 1 Slabs (Central Hall + Left Majlis Wing + Right Treasury Wing)
  addWalkableSlab(rootGroup, hallHalfW * 2, 0.4, hallHalfD * 2, 0, -0.2, 0, ivoryMarble, 'Lantai Utama Istana Sultan');
  addWalkableSlab(rootGroup, wingW, 0.4, wingD, -hallHalfW - wingW * 0.5, -0.2, wingCenterZ, wingFloorMat, 'Lantai Sayap Barat Majlis');
  addWalkableSlab(rootGroup, wingW, 0.4, wingD, hallHalfW + wingW * 0.5, -0.2, wingCenterZ, wingFloorMat, 'Lantai Sayap Timur Harta Gurun');

  // Central Hall Ceiling with Circular Dome Aperture centered at (0, -2.0), Radius 12.8
  const centralCeil = createPerforatedCeiling(hallHalfW * 2, hallHalfD * 2, 0, -2.0, 12.8, ceilMat);
  centralCeil.position.set(0, h + 0.4, 0);
  rootGroup.add(centralCeil);

  // Clean Drum Collar + Gold Ring + Arabian Onion Dome rising purely ABOVE y = h (0% flat slab slicing through dome!)
  const drumCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(12.85, 12.85, 1.1, 32, 1, true),
    turquoiseTile
  );
  drumCollar.position.set(0, h + 0.55, -2.0);
  const domeHalo = new THREE.Mesh(new THREE.TorusGeometry(12.85, 0.58, 10, 32), goldMat);
  domeHalo.rotation.x = Math.PI / 2;
  domeHalo.position.set(0, h + 0.05, -2.0);
  const arabDome = new THREE.Mesh(
    new THREE.SphereGeometry(12.85, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x0f766e, side: THREE.BackSide })
  );
  arabDome.position.set(0, h + 1.05, -2.0);
  arabDome.scale.set(1, 0.52, 1);
  rootGroup.add(drumCollar, domeHalo, arabDome);

  // Left Wing Ceiling (solid flat at wingRoofY=14.2) + Right Observatory Wing Ceiling (with starry oculus opening)
  const leftWingCeil = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.4, wingD), ceilMat);
  leftWingCeil.position.set(-hallHalfW - wingW * 0.5, wingRoofY + 0.2, wingCenterZ);
  leftWingCeil.userData.nonWalkable = true;
  rootGroup.add(leftWingCeil);

  const obsWingCeil = createPerforatedCeiling(wingW, wingD, 0, 0, 5.2, ceilMat);
  obsWingCeil.position.set(hallHalfW + wingW * 0.5, wingRoofY + 0.4, wingCenterZ);
  const obsOculusRing = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.35, 8, 28), goldMat);
  obsOculusRing.rotation.x = Math.PI / 2;
  obsOculusRing.position.set(hallHalfW + wingW * 0.5, wingRoofY + 0.05, wingCenterZ);
  const obsStarDome = new THREE.Mesh(
    new THREE.SphereGeometry(5.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.BackSide })
  );
  obsStarDome.position.set(hallHalfW + wingW * 0.5, wingRoofY + 0.35, wingCenterZ);
  obsStarDome.scale.set(1, 0.65, 1);
  rootGroup.add(obsWingCeil, obsOculusRing, obsStarDome);

  // Outer Perimeter Solid Walls
  addBoxWall(rootGroup, colliders, origin, hallHalfW * 2, h, wallT, 0, h * 0.5, -hallHalfD, warmSandstone, 'Dinding Utara Singgasana Sultan');
  const southSideW = (hallHalfW * 2 - doorWidth) * 0.5;
  addBoxWall(rootGroup, colliders, origin, southSideW, h, wallT, -hallHalfW + southSideW * 0.5, h * 0.5, hallHalfD, warmSandstone, 'Dinding Selatan Kiri');
  addBoxWall(rootGroup, colliders, origin, southSideW, h, wallT, hallHalfW - southSideW * 0.5, h * 0.5, hallHalfD, warmSandstone, 'Dinding Selatan Kanan');
  const southLintel = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, h - 4.4, wallT), warmSandstone);
  southLintel.position.set(0, 4.4 + (h - 4.4) * 0.5, hallHalfD);
  southLintel.userData.nonWalkable = true;
  rootGroup.add(southLintel);

  // Central Hall Side walls outside the wing band + Clerestory wall above wings
  addBoxWall(rootGroup, colliders, origin, wallT, h, 12.0, -hallHalfW, h * 0.5, -26.0, warmSandstone, 'Dinding Barat Utara Aula Sultan');
  addBoxWall(rootGroup, colliders, origin, wallT, h, 12.0, hallHalfW, h * 0.5, -26.0, warmSandstone, 'Dinding Timur Utara Aula Sultan');
  addBoxWall(rootGroup, colliders, origin, wallT, h, 26.0, -hallHalfW, h * 0.5, 19.0, warmSandstone, 'Dinding Barat Selatan Aula Sultan');
  addBoxWall(rootGroup, colliders, origin, wallT, h, 26.0, hallHalfW, h * 0.5, 19.0, warmSandstone, 'Dinding Timur Selatan Aula Sultan');
  addBoxWall(rootGroup, colliders, origin, wallT, h - wingRoofY, wingD, -hallHalfW, wingRoofY + (h - wingRoofY) * 0.5, wingCenterZ, warmSandstone, 'Dinding Atas Barat Aula Sultan');
  addBoxWall(rootGroup, colliders, origin, wallT, h - wingRoofY, wingD, hallHalfW, wingRoofY + (h - wingRoofY) * 0.5, wingCenterZ, warmSandstone, 'Dinding Atas Timur Aula Sultan');

  // Outer Wing Solid Envelopes (X = ±39, Z = -20 & +6)
  addBoxWall(rootGroup, colliders, origin, wallT, wingRoofY, wingD, -wingOuterX, wingRoofY * 0.5, wingCenterZ, warmSandstone, 'Dinding Barat Luar Sayap');
  addBoxWall(rootGroup, colliders, origin, wallT, wingRoofY, wingD, wingOuterX, wingRoofY * 0.5, wingCenterZ, warmSandstone, 'Dinding Timur Luar Sayap');
  addBoxWall(rootGroup, colliders, origin, wingW, wingRoofY, wallT, -hallHalfW - wingW * 0.5, wingRoofY * 0.5, wingMinZ, warmSandstone, 'Dinding Utara Sayap Barat');
  addBoxWall(rootGroup, colliders, origin, wingW, wingRoofY, wallT, -hallHalfW - wingW * 0.5, wingRoofY * 0.5, wingMaxZ, warmSandstone, 'Dinding Selatan Sayap Barat');
  addBoxWall(rootGroup, colliders, origin, wingW, wingRoofY, wallT, hallHalfW + wingW * 0.5, wingRoofY * 0.5, wingMinZ, warmSandstone, 'Dinding Utara Sayap Timur');
  addBoxWall(rootGroup, colliders, origin, wingW, wingRoofY, wallT, hallHalfW + wingW * 0.5, wingRoofY * 0.5, wingMaxZ, warmSandstone, 'Dinding Selatan Sayap Timur');

  // INNER PARTITION WALLS WITH HINGED DOORS BETWEEN CENTRAL HALL & WINGS (Floor 1 & Floor 2)
  addPartitionWallWithHingedDoor(
    rootGroup, colliders, doors, origin, 'z', -hallHalfW, wingMinZ + 0.3, wingMaxZ - 0.3, -7.0, 4.4,
    0, galY, 0.65, warmSandstone, goldMat, doorWoodMat, goldMat,
    'solaria_f1_west_door', 'Ruang Majlis Sultan', -1
  );
  addPartitionWallWithHingedDoor(
    rootGroup, colliders, doors, origin, 'z', hallHalfW, wingMinZ + 0.3, wingMaxZ - 0.3, -7.0, 4.4,
    0, galY, 0.65, warmSandstone, goldMat, doorWoodMat, goldMat,
    'solaria_f1_east_door', 'Gudang Harta Gurun', 1
  );
  addPartitionWallWithHingedDoor(
    rootGroup, colliders, doors, origin, 'z', -hallHalfW, wingMinZ + 0.3, wingMaxZ - 0.3, -7.0, 4.2,
    galY, wingRoofY - galY, 0.65, warmSandstone, goldMat, doorWoodMat, goldMat,
    'solaria_f2_west_door', 'Kamar Tidur Sultan', -1
  );
  addPartitionWallWithHingedDoor(
    rootGroup, colliders, doors, origin, 'z', hallHalfW, wingMinZ + 0.3, wingMaxZ - 0.3, -7.0, 4.2,
    galY, wingRoofY - galY, 0.65, warmSandstone, goldMat, doorWoodMat, goldMat,
    'solaria_f2_east_door', 'Observatorium Bintang', 1
  );

  // Exotic Turquoise Mosaic & Reflecting Pool centered at Z=0.5 (-9.5 .. +10.5) so Front Stair Court stays open
  const mosaicFrame = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.04, 21.6), turquoiseTile);
  mosaicFrame.position.set(0, 0.02, 0.5);
  mosaicFrame.userData.nonWalkable = true;
  rootGroup.add(mosaicFrame);

  const poolBasin = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.28, 19.6), goldMat);
  poolBasin.position.set(0, 0.14, 0.5);
  const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 19.0), poolWaterMat);
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(0, 0.30, 0.5);
  rootGroup.add(poolBasin, poolWater);

  // Walkable Marble Bridge crossing Pool Center (Z = -1.0..+2.0)
  addWalkableSlab(rootGroup, 7.6, 0.36, 3.0, 0, 0.22, 0.5, ivoryMarble, 'Jembatan Marmer Kolam Refleksi');
  for (const rz of [-0.85, 1.85]) {
    const bRail = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.62, 0.16), goldMat);
    bRail.position.set(0, 0.7, rz);
    bRail.userData.nonWalkable = true;
    rootGroup.add(bRail);
  }
  colliders.push(
    {
      type: 'box',
      minX: origin.x - 3.1,
      maxX: origin.x + 3.1,
      minZ: origin.z - 9.5,
      maxZ: origin.z - 1.2,
      minY: origin.y,
      maxY: origin.y + 1.5,
      label: 'Kolam Refleksi Utara',
    },
    {
      type: 'box',
      minX: origin.x - 3.1,
      maxX: origin.x + 3.1,
      minZ: origin.z + 2.2,
      maxZ: origin.z + 10.5,
      minY: origin.y,
      maxY: origin.y + 1.5,
      label: 'Kolam Refleksi Selatan',
    }
  );

  // Persian Carpets flanking Pool, Entrance Court, & Throne Procession
  const carpetNorth = createCarpetMesh(7.2, 7.6, 0x991b1b, 0xfbbf24);
  carpetNorth.position.set(0, 0, -13.6);
  const carpetEntry = createCarpetMesh(6.8, 18.0, 0x991b1b, 0xfbbf24);
  carpetEntry.position.set(0, 0, 20.5);
  const carpetEast = createCarpetMesh(3.4, 19.6, 0x0f766e, 0xfbbf24);
  carpetEast.position.set(7.2, 0, 0.5);
  const carpetWest = createCarpetMesh(3.4, 19.6, 0x991b1b, 0xfbbf24);
  carpetWest.position.set(-7.2, 0, 0.5);
  rootGroup.add(carpetNorth, carpetEntry, carpetEast, carpetWest);

  // Desert Palm Planters & Embossed Golden Urns bordering Pool
  for (const [px, pz] of [[-5.0, -9.0], [5.0, -9.0], [-5.0, 10.0], [5.0, 10.0]]) {
    const palm = createPalmPlanterMesh(ivoryMarble);
    palm.position.set(px, 0, pz);
    rootGroup.add(palm);
    colliders.push({
      type: 'circle',
      x: origin.x + px,
      z: origin.z + pz,
      radius: 0.85,
      minY: origin.y,
      maxY: origin.y + 4.2,
      label: 'Pot Palem Istana',
    });
  }
  for (const ux of [-4.8, 4.8]) {
    const urn = createGoldenUrnMesh(goldMat);
    urn.position.set(ux, 0, -3.5);
    rootGroup.add(urn);
    colliders.push({
      type: 'circle',
      x: origin.x + ux,
      z: origin.z - 3.5,
      radius: 0.72,
      minY: origin.y,
      maxY: origin.y + 2.4,
      label: 'Guci Emas Kebesaran',
    });
  }

  // Stepped Sultan Dais at North End (Z: -31 .. -17.5) + Canopy Throne + Solid Foundations
  addStaircase(rootGroup, 14.0, 4, 0, 1.5, -17.5, -21.5, 0, ivoryMarble, goldMat, goldMat);
  addWalkableSlab(rootGroup, 19.0, 1.5, 9.5, 0, 0.75, -26.25, ivoryMarble, 'Podium Singgasana Sultan');
  colliders.push(
    {
      type: 'box',
      minX: origin.x - 9.5,
      maxX: origin.x - 7.1,
      minZ: origin.z - 31.0,
      maxZ: origin.z - 21.5,
      minY: origin.y - 0.4,
      maxY: origin.y + 1.12,
      label: 'Fondasi Kiri Podium Singgasana Sultan',
    },
    {
      type: 'box',
      minX: origin.x + 7.1,
      maxX: origin.x + 9.5,
      minZ: origin.z - 31.0,
      maxZ: origin.z - 21.5,
      minY: origin.y - 0.4,
      maxY: origin.y + 1.12,
      label: 'Fondasi Kanan Podium Singgasana Sultan',
    },
    {
      type: 'box',
      minX: origin.x - 7.2,
      maxX: origin.x + 7.2,
      minZ: origin.z - 31.0,
      maxZ: origin.z - 22.0,
      minY: origin.y - 0.4,
      maxY: origin.y + 1.12,
      label: 'Fondasi Belakang Podium Singgasana Sultan',
    }
  );

  const sultanThrone = createImperialThroneMesh();
  sultanThrone.scale.set(1.4, 1.35, 1.4);
  sultanThrone.position.set(0, 1.5, -28.4);
  rootGroup.add(sultanThrone);
  for (const [cx, cz] of [[-3.3, -26.8], [3.3, -26.8], [-3.3, -30.0], [3.3, -30.0]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 4.9, 8), goldMat);
    p.position.set(cx, 3.95, cz);
    p.userData.nonWalkable = true;
    rootGroup.add(p);
  }
  const sultanCanopy = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.36, 4.0), silkTeal);
  sultanCanopy.position.set(0, 6.4, -28.4);
  const sultanCanopyTrim = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.24, 4.2), goldMat);
  sultanCanopyTrim.position.set(0, 6.2, -28.4);
  rootGroup.add(sultanCanopy, sultanCanopyTrim);
  colliders.push({
    type: 'box',
    minX: origin.x - 2.0,
    maxX: origin.x + 2.0,
    minZ: origin.z - 30.4,
    maxZ: origin.z - 26.8,
    minY: origin.y,
    maxY: origin.y + 6.8,
    label: 'Singgasana Emas Sultan Malik',
  });

  // Colonnade with True Sculpted Ivory Marble & Gold Pointed Islamic Archways (X = ±10.4, Z <= +5 so front stairs stay open)
  for (const ax of [-10.4, 10.4]) {
    const colZs = [-15, -5, 5];
    colZs.forEach((cz, idx) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.75, h - 1.5, 12), ivoryMarble);
      col.position.set(ax, h * 0.5, cz);
      col.userData.nonWalkable = true;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.66, 0.85, 8), turquoiseTile);
      cap.position.set(ax, h - 1.5, cz);
      rootGroup.add(col, cap);
      colliders.push({
        type: 'circle',
        x: origin.x + ax,
        z: origin.z + cz,
        radius: 0.9,
        minY: origin.y,
        maxY: origin.y + h,
        label: 'Pilar Lengkung Istana Sultan',
      });

      if (idx < colZs.length - 1) {
        const midZ = (cz + colZs[idx + 1]) * 0.5;
        const arch = createArabicArchGroup(10.0, 5.8, warmSandstone, lapisAccent);
        arch.position.set(ax, 0, midZ);
        rootGroup.add(arch);
      }
    });
  }

  // Hanging Golden Arabesque Moroccan Lanterns down Nave & Wings
  for (const lz of [-12, -2, 8, 18]) {
    for (const lx of [-6.0, 6.0]) {
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.8, 5), goldMat);
      chain.position.set(lx, h - 2.1, lz);
      const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.58), lanternGlow);
      lamp.position.set(lx, h - 4.2, lz);
      const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.44, 1.0, 6, 1, true), goldMat);
      cage.position.set(lx, h - 4.2, lz);
      rootGroup.add(chain, lamp, cage);
    }
  }

  // FLOOR 1 LEFT WING (-39..-18, -20..+6): RUANG MAJLIS & JAMUAN SULTAN (Silk Divans + Legged Tea Table)
  const majlisRug = createCarpetMesh(13.5, 19.5, 0x991b1b, 0xfbbf24);
  majlisRug.position.set(-28.5, 0, -7.0);
  rootGroup.add(majlisRug);

  const teaTable = createCarvedLeggedTableMesh(3.4, 2.2, woodMat, goldMat, 0x0d9488, 'tea');
  teaTable.position.set(-28.5, 0, -7.0);
  rootGroup.add(teaTable);
  colliders.push({
    type: 'box',
    minX: origin.x - 30.3,
    maxX: origin.x - 26.7,
    minZ: origin.z - 8.2,
    maxZ: origin.z - 5.8,
    minY: origin.y,
    maxY: origin.y + 1.8,
    label: 'Meja Teh & Jamuan Sultan',
  });

  // U-Shaped Cushioned Silk Divans flanking the low brass tea table
  const divanSpecs: Array<{ x: number; z: number; ry: number; len: number; fabric: number; bolster: number; w: number; d: number }> = [
    { x: -28.5, z: -11.4, ry: 0, len: 7.4, fabric: 0x0f766e, bolster: 0xfbbf24, w: 7.4, d: 1.5 },
    { x: -28.5, z: -2.6, ry: Math.PI, len: 7.4, fabric: 0x0f766e, bolster: 0xfbbf24, w: 7.4, d: 1.5 },
    { x: -33.8, z: -7.0, ry: Math.PI * 0.5, len: 7.2, fabric: 0x991b1b, bolster: 0xfbbf24, w: 1.5, d: 7.2 },
  ];
  for (const dv of divanSpecs) {
    const divanMesh = createVelvetDivanMesh(dv.len, woodMat, dv.fabric, dv.bolster);
    divanMesh.position.set(dv.x, 0, dv.z);
    divanMesh.rotation.y = dv.ry;
    rootGroup.add(divanMesh);
    colliders.push({
      type: 'box',
      minX: origin.x + dv.x - dv.w * 0.5,
      maxX: origin.x + dv.x + dv.w * 0.5,
      minZ: origin.z + dv.z - dv.d * 0.5,
      maxZ: origin.z + dv.z + dv.d * 0.5,
      minY: origin.y,
      maxY: origin.y + 1.6,
      label: 'Sofa Bantal Sutra Majlis',
    });
  }
  for (const wz of [-14.0, 0.0]) {
    const winW1 = createGlowingWindowMesh(2.8, 3.6, 0xfef08a, goldMat, 0x0f766e);
    winW1.position.set(-wingOuterX + 0.45, 3.6, wz);
    rootGroup.add(winW1);
  }
  const majlisLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), lanternGlow);
  majlisLantern.position.set(-28.5, galY - 1.2, -7.0);
  rootGroup.add(majlisLantern);

  // FLOOR 1 RIGHT WING (+18..+39, -20..+6): GUDANG HARTA KARUN & SUTRA GURUN
  const treasDesertRug = createCarpetMesh(13.5, 19.5, 0x0f766e, 0xfbbf24);
  treasDesertRug.position.set(28.5, 0, -7.0);
  rootGroup.add(treasDesertRug);
  for (const tz of [-13.5, -7.0, -0.5]) {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 2.2), ivoryMarble);
    ped.position.set(28.5, 0.45, tz);
    const urn = createGoldenUrnMesh(goldMat);
    urn.position.set(28.5, 0.9, tz);
    rootGroup.add(ped, urn);
    colliders.push({
      type: 'box',
      minX: origin.x + 27.3,
      maxX: origin.x + 29.7,
      minZ: origin.z + tz - 1.2,
      maxZ: origin.z + tz + 1.2,
      minY: origin.y,
      maxY: origin.y + 3.2,
      label: 'Guci Emas & Permata Gurun',
    });
  }
  for (let i = 0; i < 4; i++) {
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 3.4, 10),
      i % 2 === 0 ? silkRed : lapisAccent
    );
    roll.rotation.x = Math.PI / 2;
    roll.position.set(36.2 - (i % 2) * 0.72, 0.4 + Math.floor(i / 2) * 0.65, -13.0);
    rootGroup.add(roll);
  }
  colliders.push({
    type: 'box',
    minX: origin.x + 34.8,
    maxX: origin.x + 37.2,
    minZ: origin.z - 14.9,
    maxZ: origin.z - 11.1,
    minY: origin.y,
    maxY: origin.y + 2.0,
    label: 'Gulungan Karpet Sutra Mewah',
  });
  const eastScrollShelf = createLargeBookcase(3.8, 4.8, woodMat, [0xd97706, 0x0f766e, 0x991b1b]);
  eastScrollShelf.position.set(wingOuterX - 1.0, 0, -3.5);
  eastScrollShelf.rotation.y = -Math.PI / 2;
  rootGroup.add(eastScrollShelf);
  for (const wz of [-14.0, 0.0]) {
    const winE1 = createGlowingWindowMesh(2.8, 3.6, 0xfef08a, goldMat, 0x0f766e);
    winE1.position.set(wingOuterX - 0.45, 3.6, wz);
    winE1.rotation.y = Math.PI;
    rootGroup.add(winE1);
  }

  // FLOOR 2 (galY = 7.0): CLEAN U-BALCONY CORRIDOR + BOTH FULLY ENCLOSED LUXURY CHAMBERS
  addWalkableSlab(rootGroup, wingW, 0.45, wingD, -hallHalfW - wingW * 0.5, galY - 0.225, wingCenterZ, wingFloorMat, 'Lantai 2 Kamar Sultan');
  addWalkableSlab(rootGroup, wingW, 0.45, wingD, hallHalfW + wingW * 0.5, galY - 0.225, wingCenterZ, wingFloorMat, 'Lantai 2 Observatorium Sultan');

  // Clean U-Shaped Gallery Corridor + Upper Stair Landing Decks (X=±10.2, Z=+5..+10.5)
  addWalkableSlab(rootGroup, 5.2, 0.45, 64.0, -15.4, galY - 0.225, 0, warmSandstone, 'Galeri Koridor Barat Sultan');
  addWalkableSlab(rootGroup, 5.2, 0.45, 64.0, 15.4, galY - 0.225, 0, warmSandstone, 'Galeri Koridor Timur Sultan');
  addWalkableSlab(rootGroup, 5.3, 0.45, 5.5, -10.35, galY - 0.225, 7.75, warmSandstone, 'Galeri Pendaratan Tangga Barat Sultan');
  addWalkableSlab(rootGroup, 5.3, 0.45, 5.5, 10.35, galY - 0.225, 7.75, warmSandstone, 'Galeri Pendaratan Tangga Timur Sultan');
  addWalkableSlab(rootGroup, 25.6, 0.45, 5.0, 0, galY - 0.225, 29.5, warmSandstone, 'Galeri Penghubung Selatan Sultan');

  const addSultanGalRail = (rw: number, rd: number, rx: number, rz: number, label: string) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, 1.0, rd), goldMat);
    rail.position.set(rx, galY + 0.5, rz);
    rail.userData.nonWalkable = true;
    rootGroup.add(rail);
    colliders.push({
      type: 'box',
      minX: origin.x + rx - rw * 0.5 - 0.1,
      maxX: origin.x + rx + rw * 0.5 + 0.1,
      minZ: origin.z + rz - rd * 0.5 - 0.1,
      maxZ: origin.z + rz + rd * 0.5 + 0.1,
      minY: origin.y + galY - 0.4,
      maxY: origin.y + galY + 3.0,
      label,
    });
  };
  addSultanGalRail(0.35, 36.7, -12.8, -13.35, 'Pagar Galeri Barat Utara Istana');
  addSultanGalRail(0.35, 36.7, 12.8, -13.35, 'Pagar Galeri Timur Utara Istana');
  addSultanGalRail(0.35, 16.5, -12.8, 18.75, 'Pagar Galeri Barat Selatan Istana');
  addSultanGalRail(0.35, 16.5, 12.8, 18.75, 'Pagar Galeri Timur Selatan Istana');
  addSultanGalRail(0.35, 5.5, -7.75, 7.75, 'Pagar Dalam Pendaratan Barat Sultan');
  addSultanGalRail(0.35, 5.5, 7.75, 7.75, 'Pagar Dalam Pendaratan Timur Sultan');
  addSultanGalRail(5.05, 0.35, -10.28, 5.0, 'Pagar Utara Pendaratan Barat Sultan');
  addSultanGalRail(5.05, 0.35, 10.28, 5.0, 'Pagar Utara Pendaratan Timur Sultan');
  addSultanGalRail(25.6, 0.35, 0, 27.0, 'Pagar Galeri Selatan Istana');
  addSultanGalRail(5.2, 0.35, -15.4, -31.7, 'Pagar Utara Galeri Barat');
  addSultanGalRail(5.2, 0.35, 15.4, -31.7, 'Pagar Utara Galeri Timur');

  // Grand Focal Ceremonial Twin Ivory Marble Staircases in front Court (Z=+23.5 -> +10.0, X=±10.2)
  addStaircase(rootGroup, 4.6, 18, 0, galY, 23.5, 10.0, -10.2, ivoryMarble, goldMat, ivoryMarble, {
    colliders,
    origin,
    label: 'Fondasi Tangga Agung Barat Istana Sultan',
    stairZones,
    carpetMat: silkRed,
    carpetTrimMat: goldMat,
  });
  addStaircase(rootGroup, 4.6, 18, 0, galY, 23.5, 10.0, 10.2, ivoryMarble, goldMat, ivoryMarble, {
    colliders,
    origin,
    label: 'Fondasi Tangga Agung Timur Istana Sultan',
    stairZones,
    carpetMat: silkRed,
    carpetTrimMat: goldMat,
  });

  // FLOOR 2 LEFT CHAMBER (-39..-18, -20..+6): KAMAR TIDUR SULTAN (100% 4-Wall Closed)
  const sultanBedRug = createCarpetMesh(12.5, 16.5, 0x0f766e, 0xfbbf24);
  sultanBedRug.position.set(-28.5, galY, -7.0);
  rootGroup.add(sultanBedRug);
  const sultanBed = createCanopyBedMesh(woodMat, 0x0d9488, goldMat);
  sultanBed.position.set(-34.2, galY, -7.0);
  sultanBed.rotation.y = Math.PI * 0.5;
  const sultanWardrobe = createWardrobeMesh(woodMat, goldMat);
  sultanWardrobe.position.set(-35.2, galY, 4.2);
  sultanWardrobe.rotation.y = Math.PI;
  const sultanDesk = createStudyDeskMesh(woodMat, goldMat);
  sultanDesk.position.set(-27.0, galY, -17.5);
  const sultanChair = createChairMesh(woodMat, 0x0d9488);
  sultanChair.position.set(-27.0, galY, -16.0);
  rootGroup.add(sultanBed, sultanWardrobe, sultanDesk, sultanChair);
  colliders.push(
    {
      type: 'box',
      minX: origin.x - 36.6,
      maxX: origin.x - 31.8,
      minZ: origin.z - 8.9,
      maxZ: origin.z - 5.1,
      minY: origin.y + galY,
      maxY: origin.y + galY + 4.0,
      label: 'Ranjang Sutra Sultan',
    },
    {
      type: 'box',
      minX: origin.x - 36.8,
      maxX: origin.x - 33.6,
      minZ: origin.z + 3.4,
      maxZ: origin.z + 5.2,
      minY: origin.y + galY,
      maxY: origin.y + galY + 3.8,
      label: 'Lemari Busana Sultan',
    },
    {
      type: 'box',
      minX: origin.x - 28.8,
      maxX: origin.x - 25.2,
      minZ: origin.z - 18.5,
      maxZ: origin.z - 16.5,
      minY: origin.y + galY,
      maxY: origin.y + galY + 2.4,
      label: 'Meja Rias Sultan',
    }
  );
  for (const wz of [-13.5, 0.0]) {
    const winW2 = createGlowingWindowMesh(2.8, 3.2, 0xfef08a, goldMat, 0x0f766e);
    winW2.position.set(-wingOuterX + 0.45, galY + 3.5, wz);
    rootGroup.add(winW2);
  }
  const chSultanBed = createChandelierGroup(1.5, goldMat, 0xfde047);
  chSultanBed.position.set(-28.5, wingRoofY - 0.2, -7.0);
  rootGroup.add(chSultanBed);

  // FLOOR 2 RIGHT CHAMBER (+18..+39, -20..+6): OBSERVATORIUM & PERPUSTAKAAN BINTANG GURUN (100% 4-Wall Closed)
  const obsRug = createCarpetMesh(12.5, 16.5, 0x991b1b, 0xfbbf24);
  obsRug.position.set(28.5, galY, -7.0);
  rootGroup.add(obsRug);
  const astroBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 1.1, 10), ivoryMarble);
  astroBase.position.set(28.5, galY + 0.55, -7.0);
  const astroRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.09, 8, 24), goldMat);
  astroRing1.position.set(28.5, galY + 2.55, -7.0);
  const astroRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.08, 8, 20), lapisAccent);
  astroRing2.position.set(28.5, galY + 2.55, -7.0);
  astroRing2.rotation.x = Math.PI / 3;
  rootGroup.add(astroBase, astroRing1, astroRing2);
  colliders.push({
    type: 'circle',
    x: origin.x + 28.5,
    z: origin.z - 7.0,
    radius: 1.55,
    minY: origin.y + galY,
    maxY: origin.y + galY + 4.5,
    label: 'Astrolab Bintang Gurun',
  });
  for (const sz of [-14.0, -7.0, 0.0]) {
    const desertShelf = createLargeBookcase(3.4, 4.6, woodMat, [0xd97706, 0x0d9488, 0x991b1b]);
    desertShelf.position.set(wingOuterX - 1.0, galY, sz);
    desertShelf.rotation.y = -Math.PI / 2;
    rootGroup.add(desertShelf);
    colliders.push({
      type: 'box',
      minX: origin.x + wingOuterX - 1.8,
      maxX: origin.x + wingOuterX - 0.2,
      minZ: origin.z + sz - 1.9,
      maxZ: origin.z + sz + 1.9,
      minY: origin.y + galY,
      maxY: origin.y + galY + 4.8,
      label: 'Rak Kitab Bintang Gurun',
    });
  }
  const obsDesk = createStudyDeskMesh(woodMat, goldMat);
  obsDesk.position.set(24.5, galY, -17.0);
  rootGroup.add(obsDesk);
  colliders.push({
    type: 'box',
    minX: origin.x + 22.7,
    maxX: origin.x + 26.3,
    minZ: origin.z - 18.0,
    maxZ: origin.z - 16.0,
    minY: origin.y + galY,
    maxY: origin.y + galY + 2.4,
    label: 'Meja Astronomi Gurun',
  });

  // Chest & NPCs inside Sultan Palace (Chest inside closed Floor 2 Observatory)
  const chest = createChestProp('chest_sultan_interior', 33.8, galY, -17.2, origin, colliders);
  rootGroup.add(chest.group);

  const sultanNPC = createNpcModel({
    archetype: 'royalty',
    theme: 'desert',
    isSultan: true,
    indicator: 'dialogue',
  });
  sultanNPC.position.set(0, 1.5, -25.2);
  sultanNPC.rotation.y = 0;

  const guard1 = createNpcModel({ archetype: 'guard', theme: 'desert', indicator: 'none' });
  guard1.position.set(-4.0, 1.5, -24.2);
  guard1.rotation.y = 0.2;
  const guard2 = createNpcModel({ archetype: 'guard', theme: 'desert', indicator: 'none' });
  guard2.position.set(4.0, 1.5, -24.2);
  guard2.rotation.y = -0.2;

  const majlisServant = createNpcModel({
    archetype: 'villager',
    theme: 'desert',
    hatStyle: 'turban',
    workProp: 'basket',
    indicator: 'none',
  });
  majlisServant.position.set(-24.2, 0, -9.5);
  majlisServant.rotation.y = -Math.PI / 2;

  rootGroup.add(sultanNPC, guard1, guard2, majlisServant);

  const room: InteriorRoom = {
    id: 'solaria_sultan_palace',
    name: 'Istana Sultan Solaria',
    exteriorName: 'Kota Kerajaan Padang Pasir Solaria',
    rootGroup,
    origin,
    baseFloorY: origin.y,
    minFloorY: origin.y,
    maxCeilingY: origin.y + h,
    dimensions: { width: wingOuterX * 2, depth: hallHalfD * 2, height: h },
    colliders,
    walkableMeshes: [],
    chests: [chest],
    doors,
    stairZones,
    npcs: [
      {
        id: 'sultan_indoor_malik',
        name: 'Sultan Malik al-Solaria',
        nameId: 'Paduka Sultan Malik al-Solaria',
        role: 'Penguasa Gurun Pasir Emas',
        archetype: 'royalty',
        interactable: true,
        group: sultanNPC,
        position: [origin.x, origin.y + 1.5, origin.z - 25.2],
        dialogueId: 'sultan_malik',
        icon: '👑',
      },
      {
        id: 'solaria_palace_guard_1',
        name: 'Pengawal Sultan Kiri',
        nameId: 'Pengawal Emas Istana Sultan',
        role: 'Garda Singgasana Gurun',
        archetype: 'guard',
        interactable: false,
        group: guard1,
        position: [origin.x - 4.0, origin.y + 1.5, origin.z - 24.2],
        dialogueId: 'guard_solaria',
      },
      {
        id: 'solaria_palace_guard_2',
        name: 'Pengawal Sultan Kanan',
        nameId: 'Pengawal Emas Istana Sultan',
        role: 'Garda Singgasana Gurun',
        archetype: 'guard',
        interactable: false,
        group: guard2,
        position: [origin.x + 4.0, origin.y + 1.5, origin.z - 24.2],
        dialogueId: 'guard_solaria',
      },
      {
        id: 'solaria_majlis_servant',
        name: 'Pelayan Jamuan Majlis',
        nameId: 'Pelayan Teh & Majlis',
        role: 'Pelayan Ruang Majlis',
        archetype: 'villager',
        interactable: false,
        group: majlisServant,
        position: [origin.x - 24.2, origin.y, origin.z - 9.5],
        dialogueId: 'oasis_amina',
      },
    ],
    ambientSkyHex: 0xfef3c7,
    ambientGroundHex: 0x115e59,
    ambientIntensity: 1.05,
    hemiIntensity: 1.25,
    dirIntensity: 1.08,
    bgHex: 0x162438,
    fogHex: 0x162438,
    animatedParts: [
      { mesh: astroRing1, mode: 'spinY', speed: 0.85, baseY: galY + 2.55, phase: 0 },
      { mesh: astroRing2, mode: 'tiltSpin', speed: 0.65, baseY: galY + 2.55, phase: 1.0 },
    ],
    getFallbackFloorY: (_wx, wy) => (wy - origin.y >= 5.2 ? origin.y + galY : origin.y),
    getFloorHeight: (wx, wy, wz) => sampleRoomFloorHeight(room, wx, wy, wz),
    getFloorLabel: (wy) =>
      wy - origin.y >= 5.2
        ? 'Lantai 2: Kamar Sultan & Observatorium'
        : 'Lantai 1: Kolam Refleksi, Majlis & Harta Gurun',
    clampInsideWalls: (wx, wz, r) => clampCrossWingXZ(wx, wz, 0.9 + r, origin, hallHalfW, hallHalfD, wingOuterX, wingMinZ, wingMaxZ),
    clampCameraPosition: (camPos) => {
      const clamped = clampCrossWingXZ(camPos.x, camPos.z, 1.0, origin, hallHalfW, hallHalfD, wingOuterX, wingMinZ, wingMaxZ);
      camPos.x = clamped.x;
      camPos.z = clamped.z;
      camPos.y = THREE.MathUtils.clamp(camPos.y, room.minFloorY + 0.65, room.maxCeilingY - 0.85);
    },
  };

  finalizeInteriorRoom(room);

  return {
    room,
    exitPos: { x: origin.x, y: origin.y, z: origin.z + hallHalfD - 2.0 },
    spawnInPos: { x: origin.x, y: origin.y + 0.05, z: origin.z + hallHalfD - 4.8, rotationY: Math.PI },
  };
}

function whiteRim(mat: THREE.Material): THREE.Material {
  return mat;
}

/** 3F. BAZAR & RUMAH SAUDAGAR GURUN SOLARIA (24 x 20 x 6.8) */
function createSolariaMerchantBazaarInterior(origin: Transform): { room: InteriorRoom; exitPos: Transform; spawnInPos: Transform } {
  const w = 24;
  const d = 20;
  const h = 11.5;
  const floorMat = sharedInteriorLamMat({ color: 0xe7c687, flatShading: true });
  const wallMat = sharedInteriorLamMat({ color: 0xf3e5ab, flatShading: true });
  const ceilMat = sharedInteriorLamMat({ color: 0x6b3a1f, flatShading: true });
  const goldMat = sharedInteriorStdMat({ color: 0xf59e0b, metalness: 0.88, roughness: 0.22 });
  const rugColors = [0x991b1b, 0x0d9488, 0x7c2d12, 0xd97706];

  const { rootGroup, colliders, halfW, halfD } = buildShellRoom(
    'solaria_merchant_bazaar',
    'Bazar & Rumah Saudagar Gurun',
    'Kota Kerajaan Padang Pasir Solaria',
    origin,
    w,
    d,
    h,
    floorMat,
    wallMat,
    ceilMat,
    3.2
  );

  // Main Ornate Persian Rugs layered on floor
  const rugMain = createCarpetMesh(9.0, 12.0, 0x991b1b, 0xfbbf24);
  rugMain.position.set(0, 0, -0.5);
  rootGroup.add(rugMain);

  // Hanging Persian Carpets mounted along West & East Walls
  for (let i = 0; i < 3; i++) {
    const cz = -5.5 + i * 5.0;
    const tapL = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 3.6, 2.8),
      new THREE.MeshLambertMaterial({ color: rugColors[i % rugColors.length] })
    );
    tapL.position.set(-halfW + 0.45, 3.3, cz);
    const tapR = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 3.6, 2.8),
      new THREE.MeshLambertMaterial({ color: rugColors[(i + 1) % rugColors.length] })
    );
    tapR.position.set(halfW - 0.45, 3.3, cz);
    rootGroup.add(tapL, tapR);
  }

  // Ornate Trading Counter at North End
  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 1.2, 1.5),
    new THREE.MeshLambertMaterial({ color: 0x78350f, flatShading: true })
  );
  counter.position.set(0, 0.6, -5.8);
  rootGroup.add(counter);
  colliders.push({
    type: 'box',
    minX: origin.x - 4.4,
    maxX: origin.x + 4.4,
    minZ: origin.z - 6.7,
    maxZ: origin.z - 4.9,
    label: 'Meja Dagang Rempah & Sutra',
  });

  // Golden Urns (Guci Emas) & Silk Rolls arranged neatly around hall
  for (const [ux, uz] of [[-7.8, -6.5], [-6.4, -7.2], [7.8, -6.5], [6.4, -7.2], [-8.0, 5.2], [8.0, 5.2]]) {
    const urnBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.35, 10), goldMat);
    urnBase.position.set(ux, 0.18, uz);
    const urnBelly = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), goldMat);
    urnBelly.scale.set(1, 1.35, 1);
    urnBelly.position.set(ux, 0.72, uz);
    const urnNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.3, 10), goldMat);
    urnNeck.position.set(ux, 1.32, uz);
    rootGroup.add(urnBase, urnBelly, urnNeck);
    colliders.push({ type: 'circle', x: origin.x + ux, z: origin.z + uz, radius: 0.65, label: 'Guci Emas Saudagar' });
  }

  // Plush Cushion Divan Seating Corner
  const divan = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 0.55, 2.2),
    new THREE.MeshLambertMaterial({ color: 0x0f766e, flatShading: true })
  );
  divan.position.set(-6.5, 0.28, 1.2);
  rootGroup.add(divan);
  colliders.push({
    type: 'box',
    minX: origin.x - 9.4,
    maxX: origin.x - 3.6,
    minZ: origin.z,
    maxZ: origin.z + 2.4,
    label: 'Dipan Tamu Saudagar',
  });

  const ch = createChandelierGroup(1.5, goldMat, 0xfef08a);
  ch.position.set(0, h - 0.2, 0);
  rootGroup.add(ch);

  const merchantNPC = createNpcModel({
    archetype: 'merchant',
    theme: 'desert',
    hatStyle: 'turban',
    indicator: 'trader',
  });
  merchantNPC.position.set(0, 0, -7.2);
  merchantNPC.rotation.y = 0;
  rootGroup.add(merchantNPC);

  const chest = createChestProp('chest_solaria_bazaar', 8.5, 0, 1.5, origin, colliders);
  rootGroup.add(chest.group);

  const room: InteriorRoom = {
    id: 'solaria_merchant_bazaar',
    name: 'Bazar & Rumah Saudagar Gurun',
    exteriorName: 'Kota Kerajaan Padang Pasir Solaria',
    rootGroup,
    origin,
    baseFloorY: origin.y,
    minFloorY: origin.y,
    maxCeilingY: origin.y + h,
    dimensions: { width: w, depth: d, height: h },
    colliders,
    walkableMeshes: [],
    npcs: [
      {
        id: 'solaria_indoor_merchant',
        name: 'Penenun Sutra Zahra',
        nameId: 'Zahra Penenun Sutra Solaria',
        role: 'Pedagang Permadani, Emas, & Zirah',
        archetype: 'merchant',
        interactable: true,
        shopType: 'equipment',
        group: merchantNPC,
        position: [origin.x, origin.y, origin.z - 7.2],
        dialogueId: 'weaver_zahra',
        icon: '🏺',
      },
    ],
    chests: [chest],
    ambientSkyHex: 0xfef3c7,
    ambientGroundHex: 0x78350f,
    ambientIntensity: 0.95,
    hemiIntensity: 1.15,
    dirIntensity: 1.0,
    bgHex: 0x2c1e16,
    fogHex: 0x2c1e16,
    animatedParts: [],
    getFallbackFloorY: () => origin.y,
    getFloorHeight: (wx, wy, wz) => sampleRoomFloorHeight(room, wx, wy, wz),
    getFloorLabel: () => 'Lantai 1: Bazar Saudagar Solaria',
    clampInsideWalls: (wx, wz, r) => ({
      x: THREE.MathUtils.clamp(wx, origin.x - halfW + 0.8 + r, origin.x + halfW - 0.8 - r),
      z: THREE.MathUtils.clamp(wz, origin.z - halfD + 0.8 + r, origin.z + halfD - 0.8 - r),
    }),
    clampCameraPosition: (camPos) => clampShellRoomCamera(room, camPos),
  };

  finalizeInteriorRoom(room);

  return {
    room,
    exitPos: { x: origin.x, y: origin.y, z: origin.z + halfD - 1.6 },
    spawnInPos: { x: origin.x, y: origin.y + 0.05, z: origin.z + halfD - 3.6, rotationY: Math.PI },
  };
}

/**
 * 3G. MAGE TOWER INTERIOR 4 ZONA BERTINGKAT (Diameter 36 unit, tinggi per lantai 14 unit)
 * - Floor 0 (localY = 0): Lantai Bawah Tanah (Arcane Basement & Vault)
 * - Floor 1 (localY = 14): Aula Utama & Perpustakaan Agung (Entry from Exterior!)
 * - Floor 2 (localY = 28): Laboratorium Penelitian & Tempat Latihan Indoor (incl. target dummies!)
 * - Floor 3 (localY = 42): Ruang Khusus Puncak (Archmage Observatory Sanctum)
 */
async function createMageTowerMultiFloorInteriorAsync(origin: Transform): Promise<{
  room: InteriorRoom;
  exitPos: Transform;
  spawnInPos: Transform;
  portals: InteriorPortalDef[];
}> {
  const radius = 24.0;
  const floorStep = 8.0;
  const stairInnerR = 16.5;
  const stairOuterR = 23.2;
  const stairHoleStart = -1.16;
  const stairHoleEnd = 1.16;
  const slottedFloorGeo = createSlottedTowerFloorGeometry(
    radius,
    stairInnerR - 0.25,
    stairOuterR + 0.25,
    stairHoleStart,
    stairHoleEnd,
    0.45
  );
  const rootGroup = new THREE.Group();
  rootGroup.name = 'interior_mage_tower_multi';
  rootGroup.position.set(origin.x, origin.y, origin.z);
  rootGroup.visible = false;

  const colliders: WorldCollider[] = [];
  const doors: InteriorDoor[] = [];
  const stairZones: InteriorStairZone[] = [];
  const chests: InteriorChestData[] = [];
  const npcs: InteriorNPCData[] = [];
  const animatedParts: InteriorRoom['animatedParts'] = [];

  const slateMat = sharedInteriorStdMat({ color: 0x2f385c, roughness: 0.68, metalness: 0.14 });
  const darkStone = sharedInteriorStdMat({ color: 0x363f66, roughness: 0.72, flatShading: true });
  const wallStoneMat = sharedInteriorStdMat({ color: 0x2a3252, roughness: 0.75, side: THREE.DoubleSide });
  const partWallMat = sharedInteriorStdMat({ color: 0x343e63, roughness: 0.72, flatShading: true });
  const woodMat = sharedInteriorLamMat({ color: 0x6b3e1b, flatShading: true });
  const doorWoodMat = sharedInteriorLamMat({ color: 0x522e14, flatShading: true });
  const goldMat = sharedInteriorStdMat({ color: 0xf59e0b, metalness: 0.85, roughness: 0.24 });
  const runeCyan = sharedInteriorBasicMat({ color: 0x38bdf8 });
  const runeViolet = sharedInteriorBasicMat({ color: 0xc084fc });
  const emeraldGlow = sharedInteriorBasicMat({ color: 0x34d399 });
  const starGoldGlow = sharedInteriorBasicMat({ color: 0xfef08a });
  const vaultGlassMat = sharedInteriorStdMat({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.38,
    roughness: 0.1,
    metalness: 0.3,
  });

  // Helper adding 6 emissive crystal sconces + glowing stained glass panels (0 PointLights)
  const addMageFloorAmbiance = (floorY: number, crystalMat: THREE.Material, windowGlowHex: number) => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.52;
      const sx = Math.cos(a) * (radius - 0.65);
      const sz = Math.sin(a) * (radius - 0.65);
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.42), goldMat);
      bracket.position.set(sx, floorY + 3.8, sz);
      bracket.userData.nonWalkable = true;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.38), crystalMat);
      orb.position.set(sx, floorY + 4.45, sz);
      orb.userData.nonWalkable = true;
      rootGroup.add(bracket, orb);
    }
    for (const ang of [-2.45, -1.75, 1.75, 2.45, 0.0]) {
      const wx = Math.cos(ang) * (radius - 0.38);
      const wz = Math.sin(ang) * (radius - 0.38);
      const win = createGlowingWindowMesh(2.4, 3.4, windowGlowHex, goldMat, 0x1e1b4b);
      win.position.set(wx, floorY + 3.8, wz);
      win.rotation.y = Math.atan2(-wx, -wz);
      rootGroup.add(win);
    }
    const trimBand = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.18, 0.16, 6, 40), goldMat);
    trimBand.rotation.x = Math.PI / 2;
    trimBand.position.y = floorY + 0.12;
    trimBand.userData.nonWalkable = true;
    rootGroup.add(trimBand);
  };

  // Shared helper partitioning East Wing (X >= +2.5) into Hinged-Door NE & SE Chambers on each floor
  const addEastWingPartitions = (
    floorKey: string,
    floorY: number,
    wallH: number,
    neLabel: string,
    seLabel: string | null
  ) => {
    // North-East Room partition along X=+2.5 (Z = -23.7 .. 0.0, door at Z = -9.0)
    addPartitionWallWithHingedDoor(
      rootGroup, colliders, doors, origin, 'z', 2.5, -23.7, 0.0, -9.0, 3.6,
      floorY, wallH, 0.55, partWallMat, goldMat, doorWoodMat, goldMat,
      `mt_${floorKey}_ne_door`, neLabel, 1
    );
    // Horizontal divider separating NE and SE chambers along Z = 0.0 (X = +2.5 .. +23.8)
    addBoxWall(rootGroup, colliders, origin, 21.3, wallH, 0.55, 13.15, floorY + wallH * 0.5, 0.0, partWallMat, `Sekat Timur ${floorKey}`);

    if (seLabel) {
      // South-East Room partition along X=+2.5 (Z = 0.0 .. +16.5, door at Z = +8.5)
      addPartitionWallWithHingedDoor(
        rootGroup, colliders, doors, origin, 'z', 2.5, 0.0, 16.5, 8.5, 3.6,
        floorY, wallH, 0.55, partWallMat, goldMat, doorWoodMat, goldMat,
        `mt_${floorKey}_se_door`, seLabel, 1
      );
      // South sealing wall of SE chamber along Z = +16.5 (X = +2.5 .. +17.5)
      addBoxWall(rootGroup, colliders, origin, 15.0, wallH, 0.55, 10.0, floorY + wallH * 0.5, 16.5, partWallMat, `Dinding Selatan Ruang ${floorKey}`);
    }
  };

  const libBookColors = [0x991b1b, 0x1d4ed8, 0x059669, 0x7c3aed, 0xd97706];

  // -----------------------------------------------------------
  // BASEMENT B1 (localY = -8): MANA CORE VAULT & RUANG SEGEL KUNO
  // -----------------------------------------------------------
  const f0Y = -floorStep; // -8
  const floor0Mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.5, 36), darkStone);
  floor0Mesh.position.y = f0Y - 0.25;
  floor0Mesh.receiveShadow = true;
  floor0Mesh.userData.walkableSurface = true;
  rootGroup.add(floor0Mesh);

  const wall0 = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, floorStep, 32, 1, true), wallStoneMat);
  wall0.position.y = f0Y + floorStep * 0.5;
  wall0.userData.nonWalkable = true;
  rootGroup.add(wall0);
  addMageFloorAmbiance(f0Y, runeViolet, 0xc084fc);
  addEastWingPartitions('b1', f0Y, floorStep, 'Ruang Brankas Artefak', 'Ruang Segel Kuno');

  // West Atrium Spinning Arcane Vault Mana Core (-4.5, f0Y, 0)
  const coreBase = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.7, 0.9, 12), slateMat);
  coreBase.position.set(-4.5, f0Y + 0.45, 0);
  const coreRing1 = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.14, 8, 28), goldMat);
  coreRing1.position.set(-4.5, f0Y + 3.1, 0);
  const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(1.15), runeViolet);
  coreGem.position.set(-4.5, f0Y + 3.1, 0);
  const coreRingPad = new THREE.Mesh(new THREE.RingGeometry(3.4, 4.3, 28), runeViolet);
  coreRingPad.rotation.x = -Math.PI / 2;
  coreRingPad.position.set(-4.5, f0Y + 0.03, 0);
  coreRingPad.userData.nonWalkable = true;
  rootGroup.add(coreBase, coreRing1, coreGem, coreRingPad);
  animatedParts.push({ mesh: coreRing1, mode: 'tiltSpin', speed: 0.75, baseY: f0Y + 3.1, phase: 0 });
  animatedParts.push({ mesh: coreGem, mode: 'spinY', speed: 1.4, baseY: f0Y + 3.1, phase: 0.6 });
  colliders.push({
    type: 'circle',
    x: origin.x - 4.5,
    z: origin.z,
    radius: 2.6,
    minY: origin.y + f0Y - 0.5,
    maxY: origin.y + f0Y + 6.0,
    label: 'Inti Mana Vault Bawah Tanah',
  });

  // B1 NE Vault Room: Artifact Chest, Golden Bullion & Relic Pedestals
  const vaultRug = createCarpetMesh(9.0, 12.0, 0x4c1d95, 0xfbbf24);
  vaultRug.position.set(11.0, f0Y, -9.0);
  rootGroup.add(vaultRug);
  const vaultChest = createChestProp('chest_mage_vault', 11.5, f0Y, -14.5, origin, colliders);
  rootGroup.add(vaultChest.group);
  chests.push(vaultChest);
  for (const [rx, rz] of [[8.0, -5.0], [15.5, -5.0], [16.5, -12.0]]) {
    const rPed = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 1.3, 8), goldMat);
    rPed.position.set(rx, f0Y + 0.65, rz);
    const relic = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), runeCyan);
    relic.position.set(rx, f0Y + 1.85, rz);
    rootGroup.add(rPed, relic);
    animatedParts.push({ mesh: relic, mode: 'spinY', speed: 1.5, baseY: f0Y + 1.85, phase: rx });
    colliders.push({
      type: 'circle',
      x: origin.x + rx,
      z: origin.z + rz,
      radius: 0.95,
      minY: origin.y + f0Y - 0.5,
      maxY: origin.y + f0Y + 4.0,
      label: 'Relik Artefak Menara',
    });
  }

  // B1 SE Sealed Rune Room: Containment Crystal Tubes
  const sealCircle = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.0, 28), runeViolet);
  sealCircle.rotation.x = -Math.PI / 2;
  sealCircle.position.set(10.5, f0Y + 0.03, 8.2);
  sealCircle.userData.nonWalkable = true;
  rootGroup.add(sealCircle);
  for (const [tx, tz] of [[7.0, 5.0], [14.0, 5.0], [7.0, 11.5], [14.0, 11.5]]) {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.85, 10), slateMat);
    ped.position.set(tx, f0Y + 0.425, tz);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 3.8, 14), vaultGlassMat);
    tube.position.set(tx, f0Y + 2.7, tz);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), runeViolet);
    crystal.position.set(tx, f0Y + 2.7, tz);
    rootGroup.add(ped, tube, crystal);
    animatedParts.push({ mesh: crystal, mode: 'bobY', speed: 2.0, baseY: f0Y + 2.7, phase: tx + tz });
    colliders.push({
      type: 'circle',
      x: origin.x + tx,
      z: origin.z + tz,
      radius: 1.15,
      minY: origin.y + f0Y - 0.5,
      maxY: origin.y + f0Y + 6.0,
      label: 'Tabung Kristal Segel Arcane',
    });
  }

  // Yield main thread between floor assemblies (0 freeze on entry!)
  await yieldToMain();

  // -----------------------------------------------------------
  // FLOOR 1 (localY = 0): GRAND ATRIUM & PERPUSTAKAAN AGUNG (ENTRY FLOOR!)
  // -----------------------------------------------------------
  const f1Y = 0;
  const floor1Mesh = new THREE.Mesh(slottedFloorGeo, slateMat);
  floor1Mesh.position.y = f1Y - 0.45;
  floor1Mesh.receiveShadow = true;
  floor1Mesh.userData.walkableSurface = true;
  rootGroup.add(floor1Mesh);

  const wall1 = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, floorStep, 32, 1, true), wallStoneMat);
  wall1.position.y = f1Y + floorStep * 0.5;
  wall1.userData.nonWalkable = true;
  rootGroup.add(wall1);
  addMageFloorAmbiance(f1Y, runeCyan, 0x38bdf8);
  addEastWingPartitions('f1', f1Y, floorStep, 'Perpustakaan Rak Tinggi', 'Ruang Arsip & Resepsionis Menara');

  // Grand Atrium Carpet + South Entrance Pillars + Mini Mana Fountain (-3.5, f1Y, -2.0)
  const libCarpet = createCarpetMesh(6.2, 24.0, 0x312e81, 0x38bdf8);
  libCarpet.position.set(-2.5, f1Y, 4.0);
  rootGroup.add(libCarpet);
  for (const px of [-2.4, 2.4]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 6.2, 10), goldMat);
    col.position.set(px, f1Y + 3.1, 20.8);
    col.userData.nonWalkable = true;
    rootGroup.add(col);
  }

  const fountBasin = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 0.75, 16), goldMat);
  fountBasin.position.set(-3.5, f1Y + 0.375, -2.0);
  const fountWater = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.1, 16), runeCyan);
  fountWater.position.set(-3.5, f1Y + 0.72, -2.0);
  const globe = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.25, 1),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0369a1, emissiveIntensity: 0.45, roughness: 0.25 })
  );
  globe.position.set(-3.5, f1Y + 3.1, -2.0);
  const globeRing = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.08, 8, 28), goldMat);
  globeRing.position.set(-3.5, f1Y + 3.1, -2.0);
  globeRing.rotation.x = 0.65;
  rootGroup.add(fountBasin, fountWater, globe, globeRing);
  animatedParts.push({ mesh: globe, mode: 'spinY', speed: 0.9, baseY: f1Y + 3.1, phase: 0 });
  animatedParts.push({ mesh: globeRing, mode: 'tiltSpin', speed: 0.6, baseY: f1Y + 3.1, phase: 1.2 });
  colliders.push({
    type: 'circle',
    x: origin.x - 3.5,
    z: origin.z - 2.0,
    radius: 3.1,
    minY: origin.y + f1Y - 0.5,
    maxY: origin.y + f1Y + 6.0,
    label: 'Air Mancur Mana & Bola Astrologi',
  });

  // F1 NE Chamber: Sayap Perpustakaan Rak Tinggi + Reading Table + Grand Mage Eldrin
  const f1LibRug = createCarpetMesh(10.0, 14.0, 0x1e3a8a, 0xf59e0b);
  f1LibRug.position.set(11.5, f1Y, -9.5);
  rootGroup.add(f1LibRug);
  for (const [bx, bz, rot] of [
    [10.0, -20.5, 0],
    [16.0, -17.5, -0.45],
    [19.5, -11.5, -1.1],
    [20.2, -5.0, -Math.PI * 0.5],
  ]) {
    const shelf = createLargeBookcase(3.8, 6.8, woodMat, libBookColors);
    shelf.position.set(bx, f1Y, bz);
    shelf.rotation.y = rot;
    rootGroup.add(shelf);
    colliders.push({
      type: 'circle',
      x: origin.x + bx,
      z: origin.z + bz,
      radius: 1.9,
      minY: origin.y + f1Y - 0.5,
      maxY: origin.y + f1Y + 7.2,
      label: 'Rak Buku Perpustakaan Tinggi',
    });
  }
  const f1ReadTable = createCarvedLeggedTableMesh(3.4, 2.2, woodMat, goldMat, 0x1d4ed8, 'council');
  f1ReadTable.position.set(11.5, f1Y, -9.5);
  rootGroup.add(f1ReadTable);
  colliders.push({
    type: 'box',
    minX: origin.x + 9.7,
    maxX: origin.x + 13.3,
    minZ: origin.z - 10.7,
    maxZ: origin.z - 8.3,
    minY: origin.y + f1Y - 0.5,
    maxY: origin.y + f1Y + 2.5,
    label: 'Meja Baca Perpustakaan',
  });

  const eldrin = createNpcModel({
    archetype: 'scholar_mage',
    theme: 'mage_tower',
    isElder: true,
    hatStyle: 'wizard',
    indicator: 'quest_avail',
  });
  eldrin.position.set(8.5, f1Y, -9.5);
  eldrin.rotation.y = Math.PI * 0.5;
  rootGroup.add(eldrin);
  npcs.push({
    id: 'mt_indoor_eldrin',
    name: 'Grand Mage Eldrin',
    nameId: 'Grand Mage Eldrin (Perpustakaan Agung)',
    role: 'Penjaga Kitab Halilintar',
    archetype: 'scholar_mage',
    interactable: true,
    questIds: ['side_eldrin_arcane'],
    group: eldrin,
    position: [origin.x + 8.5, origin.y + f1Y, origin.z - 9.5],
    dialogueId: 'grand_mage_eldrin',
    icon: '🧙‍♂️',
  });

  // F1 SE Chamber: Ruang Arsip & Resepsionis + Sorceress Maya
  const recDesk = createStudyDeskMesh(woodMat, goldMat);
  recDesk.position.set(10.5, f1Y, 8.5);
  recDesk.rotation.y = -Math.PI * 0.5;
  const deskLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), runeCyan);
  deskLamp.position.set(10.5, f1Y + 1.55, 7.6);
  const archShelf = createLargeBookcase(3.8, 6.2, woodMat, libBookColors);
  archShelf.position.set(17.5, f1Y, 8.5);
  archShelf.rotation.y = -Math.PI * 0.5;
  rootGroup.add(recDesk, deskLamp, archShelf);
  colliders.push(
    {
      type: 'box',
      minX: origin.x + 9.4,
      maxX: origin.x + 11.6,
      minZ: origin.z + 7.1,
      maxZ: origin.z + 9.9,
      minY: origin.y + f1Y - 0.5,
      maxY: origin.y + f1Y + 2.5,
      label: 'Meja Resepsionis Arsip',
    },
    {
      type: 'box',
      minX: origin.x + 16.4,
      maxX: origin.x + 18.6,
      minZ: origin.z + 6.4,
      maxZ: origin.z + 10.6,
      minY: origin.y + f1Y - 0.5,
      maxY: origin.y + f1Y + 6.8,
      label: 'Lemari Arsip Menara',
    }
  );

  const maya = createNpcModel({
    archetype: 'scholar_mage',
    theme: 'mage_tower',
    hatStyle: 'hood',
    variantSeed: 4,
    indicator: 'dialogue',
  });
  maya.position.set(12.2, f1Y, 8.5);
  maya.rotation.y = -Math.PI * 0.5;
  rootGroup.add(maya);
  npcs.push({
    id: 'mt_indoor_maya',
    name: 'Sorceress Maya',
    nameId: 'Sorceress Maya (Arsip & Resepsionis)',
    role: 'Pengkaji Kitab Kuno',
    archetype: 'scholar_mage',
    interactable: true,
    group: maya,
    position: [origin.x + 12.2, origin.y + f1Y, origin.z + 8.5],
    dialogueId: 'sorceress_maya',
    icon: '✨',
  });

  await yieldToMain();

  // -----------------------------------------------------------
  // FLOOR 2 (localY = 8): SAYAP ALKIMIA & ARENA UJI MANTRA
  // -----------------------------------------------------------
  const f2Y = floorStep; // 8
  const floor2Mesh = new THREE.Mesh(slottedFloorGeo, slateMat);
  floor2Mesh.position.y = f2Y - 0.45;
  floor2Mesh.receiveShadow = true;
  floor2Mesh.userData.walkableSurface = true;
  rootGroup.add(floor2Mesh);

  const wall2 = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, floorStep, 32, 1, true), wallStoneMat);
  wall2.position.y = f2Y + floorStep * 0.5;
  wall2.userData.nonWalkable = true;
  rootGroup.add(wall2);
  addMageFloorAmbiance(f2Y, emeraldGlow, 0x34d399);
  addEastWingPartitions('f2', f2Y, floorStep, 'Ruang Lab Alkimia', 'Ruang Latihan Sihir');

  const f2RuneRing = new THREE.Mesh(new THREE.RingGeometry(3.4, 4.1, 28), emeraldGlow);
  f2RuneRing.rotation.x = -Math.PI / 2;
  f2RuneRing.position.set(-4.0, f2Y + 0.03, -2.0);
  f2RuneRing.userData.nonWalkable = true;
  rootGroup.add(f2RuneRing);

  const pyro = createNpcModel({
    archetype: 'scholar_mage',
    theme: 'mage_tower',
    hatStyle: 'wizard',
    variantSeed: 2,
    indicator: 'dialogue',
  });
  pyro.position.set(-4.0, f2Y, -2.0);
  pyro.rotation.y = 0.25;
  rootGroup.add(pyro);
  npcs.push({
    id: 'mt_indoor_pyro',
    name: 'Archmage Pyro',
    nameId: 'Archmage Pyro (Lab Alkimia & Arena)',
    role: 'Ahli Alkimia & Tempur Sihir',
    archetype: 'scholar_mage',
    interactable: true,
    group: pyro,
    position: [origin.x - 4.0, origin.y + f2Y, origin.z - 2.0],
    dialogueId: 'archmage_pyro',
    icon: '🔥',
  });

  // F2 NE Lab Alkimia: Bubbling Glowing Cauldron, Potion Workbench & Bottle Racks
  const cauldron = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 14, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.35 })
  );
  cauldron.position.set(12.0, f2Y + 1.0, -9.5);
  const cauldronBrew = new THREE.Mesh(new THREE.CircleGeometry(0.95, 14), emeraldGlow);
  cauldronBrew.rotation.x = -Math.PI / 2;
  cauldronBrew.position.set(12.0, f2Y + 1.38, -9.5);
  const alchemyTable = createCarvedLeggedTableMesh(3.8, 2.0, woodMat, goldMat, 0x059669, 'banquet');
  alchemyTable.position.set(11.5, f2Y, -15.5);
  rootGroup.add(cauldron, cauldronBrew, alchemyTable);
  for (let p = 0; p < 5; p++) {
    const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.45, 8), p % 2 === 0 ? runeCyan : emeraldGlow);
    vial.position.set(10.1 + p * 0.7, f2Y + 1.25, -15.5);
    rootGroup.add(vial);
  }
  colliders.push(
    {
      type: 'circle',
      x: origin.x + 12.0,
      z: origin.z - 9.5,
      radius: 1.45,
      minY: origin.y + f2Y - 0.5,
      maxY: origin.y + f2Y + 3.0,
      label: 'Kuali Alkimia Mendidih',
    },
    {
      type: 'box',
      minX: origin.x + 9.4,
      maxX: origin.x + 13.6,
      minZ: origin.z - 16.7,
      maxZ: origin.z - 14.3,
      minY: origin.y + f2Y - 0.5,
      maxY: origin.y + f2Y + 2.5,
      label: 'Meja Kerja Ramuan Alkimia',
    }
  );

  // F2 SE Magic Training Room: 3 Attackable Target Dummies + Apprentice
  const trainingDummySpawns: InteriorTrainingDummySpawn[] = [
    {
      id: 'mage_indoor_dummy_1',
      name: 'Arcane Target Dummy North',
      nameId: 'Boneka Latihan Mantra Utara',
      x: origin.x + 11.0,
      y: origin.y + f2Y,
      z: origin.z + 4.5,
    },
    {
      id: 'mage_indoor_dummy_2',
      name: 'Arcane Target Dummy Center',
      nameId: 'Boneka Latihan Mantra Tengah',
      x: origin.x + 15.0,
      y: origin.y + f2Y,
      z: origin.z + 8.5,
    },
    {
      id: 'mage_indoor_dummy_3',
      name: 'Arcane Target Dummy South',
      nameId: 'Boneka Latihan Mantra Selatan',
      x: origin.x + 11.0,
      y: origin.y + f2Y,
      z: origin.z + 12.5,
    },
  ];
  for (const d of trainingDummySpawns) {
    const pad = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.55, 20), runeViolet);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(d.x - origin.x, f2Y + 0.03, d.z - origin.z);
    pad.userData.nonWalkable = true;
    rootGroup.add(pad);
  }
  const apprentice = createNpcModel({
    archetype: 'scholar_mage',
    theme: 'mage_tower',
    hatStyle: 'hood',
    variantSeed: 7,
    indicator: 'none',
  });
  apprentice.position.set(6.5, f2Y, 8.5);
  apprentice.rotation.y = Math.PI * 0.5;
  rootGroup.add(apprentice);
  npcs.push({
    id: 'mt_indoor_apprentice',
    name: 'Murid Penyihir Menara',
    nameId: 'Murid Akademi Menara',
    role: 'Penyihir Latihan Mantra',
    archetype: 'scholar_mage',
    interactable: false,
    workActivity: 'casting_practice',
    group: apprentice,
    position: [origin.x + 6.5, origin.y + f2Y, origin.z + 8.5],
    dialogueId: 'archmage_pyro',
  });

  await yieldToMain();

  // -----------------------------------------------------------
  // FLOOR 3 (localY = 16): ASRAMA PENYIHIR & DEWAN SIHIR + PENEMPAAN STAF
  // -----------------------------------------------------------
  const f3Y = floorStep * 2; // 16
  const floor3Mesh = new THREE.Mesh(slottedFloorGeo, darkStone);
  floor3Mesh.position.y = f3Y - 0.45;
  floor3Mesh.receiveShadow = true;
  floor3Mesh.userData.walkableSurface = true;
  rootGroup.add(floor3Mesh);

  const wall3 = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, floorStep, 32, 1, true), wallStoneMat);
  wall3.position.y = f3Y + floorStep * 0.5;
  wall3.userData.nonWalkable = true;
  rootGroup.add(wall3);
  addMageFloorAmbiance(f3Y, starGoldGlow, 0xfbbf24);
  addEastWingPartitions('f3', f3Y, floorStep, 'Kamar Tidur Penyihir', 'Ruang Dewan Sihir & Penempaan Staf');

  const f3HallCarpet = createCarpetMesh(5.6, 22.0, 0x1e3a8a, 0xf59e0b);
  f3HallCarpet.position.set(-4.0, f3Y, 0);
  const f3Painting = createWallPaintingMesh(3.2, 2.2, goldMat, 0x312e81, 0x38bdf8);
  f3Painting.position.set(2.15, f3Y + 3.5, 0);
  f3Painting.rotation.y = -Math.PI * 0.5;
  rootGroup.add(f3HallCarpet, f3Painting);

  // F3 NE Chamber: Kamar Tidur Penyihir (Canopy Beds, Wardrobes, Study Desk)
  const dormRug = createCarpetMesh(9.5, 13.0, 0x312e81, 0xfbbf24);
  dormRug.position.set(11.5, f3Y, -10.0);
  const dormBed1 = createCanopyBedMesh(woodMat, 0x1d4ed8, goldMat);
  dormBed1.position.set(16.0, f3Y, -14.5);
  dormBed1.rotation.y = -Math.PI * 0.5;
  const dormBed2 = createCanopyBedMesh(woodMat, 0x6d28d9, goldMat);
  dormBed2.position.set(17.2, f3Y, -5.5);
  dormBed2.rotation.y = -Math.PI * 0.5;
  const dormWardrobe = createWardrobeMesh(woodMat, goldMat);
  dormWardrobe.position.set(7.5, f3Y, -17.5);
  const dormDesk = createStudyDeskMesh(woodMat, goldMat);
  dormDesk.position.set(7.5, f3Y, -3.5);
  rootGroup.add(dormRug, dormBed1, dormBed2, dormWardrobe, dormDesk);
  colliders.push(
    {
      type: 'box',
      minX: origin.x + 13.4,
      maxX: origin.x + 18.6,
      minZ: origin.z - 16.8,
      maxZ: origin.z - 12.2,
      minY: origin.y + f3Y - 0.5,
      maxY: origin.y + f3Y + 4.5,
      label: 'Ranjang Kanopi Penyihir 1',
    },
    {
      type: 'box',
      minX: origin.x + 14.6,
      maxX: origin.x + 19.8,
      minZ: origin.z - 7.8,
      maxZ: origin.z - 3.2,
      minY: origin.y + f3Y - 0.5,
      maxY: origin.y + f3Y + 4.5,
      label: 'Ranjang Kanopi Penyihir 2',
    },
    {
      type: 'box',
      minX: origin.x + 5.8,
      maxX: origin.x + 9.2,
      minZ: origin.z - 18.8,
      maxZ: origin.z - 16.2,
      minY: origin.y + f3Y - 0.5,
      maxY: origin.y + f3Y + 4.0,
      label: 'Lemari Pakaian Penyihir',
    },
    {
      type: 'box',
      minX: origin.x + 6.0,
      maxX: origin.x + 9.0,
      minZ: origin.z - 4.7,
      maxZ: origin.z - 2.3,
      minY: origin.y + f3Y - 0.5,
      maxY: origin.y + f3Y + 2.5,
      label: 'Meja Belajar Penyihir',
    }
  );

  // F3 SE Chamber: Ruang Dewan Sihir & Penempaan Staf (Council Table, Chairs, Crystal Anvil & Staff Rack)
  const councilTbl = createCarvedLeggedTableMesh(4.4, 4.4, woodMat, goldMat, 0x312e81, 'council');
  councilTbl.position.set(10.0, f3Y, 8.5);
  rootGroup.add(councilTbl);
  for (const [cx, cz, rot] of [
    [10.0, 5.2, 0],
    [10.0, 11.8, Math.PI],
    [6.7, 8.5, Math.PI * 0.5],
    [13.3, 8.5, -Math.PI * 0.5],
  ]) {
    const cChair = createChairMesh(woodMat, 0x312e81);
    cChair.position.set(cx, f3Y, cz);
    cChair.rotation.y = rot;
    rootGroup.add(cChair);
  }
  const crystalAnvil = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 0.9), runeCyan);
  crystalAnvil.position.set(17.0, f3Y + 0.5, 6.0);
  const staffRack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.8, 2.4), woodMat);
  staffRack.position.set(17.5, f3Y + 1.4, 10.5);
  const staffOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), starGoldGlow);
  staffOrb.position.set(17.5, f3Y + 2.95, 10.5);
  rootGroup.add(crystalAnvil, staffRack, staffOrb);
  colliders.push(
    {
      type: 'box',
      minX: origin.x + 7.6,
      maxX: origin.x + 12.4,
      minZ: origin.z + 6.1,
      maxZ: origin.z + 10.9,
      minY: origin.y + f3Y - 0.5,
      maxY: origin.y + f3Y + 2.5,
      label: 'Meja Dewan Konstelasi',
    },
    {
      type: 'box',
      minX: origin.x + 16.0,
      maxX: origin.x + 18.2,
      minZ: origin.z + 5.2,
      maxZ: origin.z + 11.9,
      minY: origin.y + f3Y - 0.5,
      maxY: origin.y + f3Y + 3.5,
      label: 'Paron Kristal & Rak Staf Sihir',
    }
  );

  await yieldToMain();

  // -----------------------------------------------------------
  // FLOOR 4 (localY = 24, PUNCAK): OBSERVATORIUM AGUNG & RUANG ARCHMAGE
  // -----------------------------------------------------------
  const f4Y = floorStep * 3; // 24
  const floor4Mesh = new THREE.Mesh(slottedFloorGeo, slateMat);
  floor4Mesh.position.y = f4Y - 0.45;
  floor4Mesh.receiveShadow = true;
  floor4Mesh.userData.walkableSurface = true;
  rootGroup.add(floor4Mesh);

  const f4WallH = 9.2;
  const wall4 = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, f4WallH, 32, 1, true), wallStoneMat);
  wall4.position.y = f4Y + f4WallH * 0.5;
  wall4.userData.nonWalkable = true;
  rootGroup.add(wall4);
  addMageFloorAmbiance(f4Y, runeCyan, 0x38bdf8);
  addEastWingPartitions('f4', f4Y, f4WallH - 1.2, 'Ruang Kerja Pribadi Grand Mage', null);

  // Study Ceiling Capping F4 NE Sanctum Room neatly below dome curve
  const studyCeil = new THREE.Mesh(new THREE.BoxGeometry(20.0, 0.4, 22.0), darkStone);
  studyCeil.position.set(12.5, f4Y + f4WallH - 1.0, -11.5);
  studyCeil.userData.nonWalkable = true;
  rootGroup.add(studyCeil);

  // Illuminated Starlit Celestial Dome Overhead (light royal twilight + glowing stars)
  const starDome = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    sharedInteriorBasicMat({ color: 0x263869, side: THREE.DoubleSide })
  );
  starDome.position.y = f4Y + f4WallH - 0.2;
  starDome.scale.set(1, 0.52, 1);
  const domeRim = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.2, 0.35, 8, 40), goldMat);
  domeRim.rotation.x = Math.PI / 2;
  domeRim.position.y = f4Y + f4WallH - 0.2;
  rootGroup.add(starDome, domeRim);
  for (let s = 0; s < 16; s++) {
    const sa = (s / 16) * Math.PI * 2;
    const sr = 6.5 + (s % 3) * 5.0;
    const starGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), starGoldGlow);
    const domeH = Math.sqrt(Math.max(1, radius * radius - sr * sr)) * 0.5;
    starGem.position.set(Math.cos(sa) * sr, f4Y + f4WallH + domeH - 0.5, Math.sin(sa) * sr);
    rootGroup.add(starGem);
  }

  // Rotating Celestial Solar Orrery + Constellation Rings at West Observatory Hub (-4.5, f4Y, 0)
  const f4RuneRing = new THREE.Mesh(new THREE.RingGeometry(5.2, 6.0, 32), runeCyan);
  f4RuneRing.rotation.x = -Math.PI / 2;
  f4RuneRing.position.set(-4.5, f4Y + 0.03, 0);
  f4RuneRing.userData.nonWalkable = true;
  const constRing1 = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.14, 8, 32), goldMat);
  constRing1.position.set(-4.5, f4Y + 6.4, 0);
  constRing1.rotation.x = 0.55;
  const constRing2 = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.12, 8, 28), runeCyan);
  constRing2.position.set(-4.5, f4Y + 6.4, 0);
  constRing2.rotation.y = 0.7;
  const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.85), starGoldGlow);
  starCore.position.set(-4.5, f4Y + 6.4, 0);
  rootGroup.add(f4RuneRing, constRing1, constRing2, starCore);
  animatedParts.push({ mesh: constRing1, mode: 'tiltSpin', speed: 0.45, baseY: f4Y + 6.4, phase: 0 });
  animatedParts.push({ mesh: constRing2, mode: 'spinY', speed: -0.75, baseY: f4Y + 6.4, phase: 1.0 });
  animatedParts.push({ mesh: starCore, mode: 'spinY', speed: 1.4, baseY: f4Y + 6.4, phase: 2.0 });

  // Giant Brass Astronomical Telescope
  const teleStand = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.3, 3.2, 8), goldMat);
  teleStand.position.set(-5.0, f4Y + 1.6, -5.5);
  const teleTube = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.45, 7.6, 12), goldMat);
  teleTube.position.set(-5.0, f4Y + 4.0, -6.7);
  teleTube.rotation.x = -0.62;
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16), runeCyan);
  lens.position.set(-5.0, f4Y + 6.2, -8.9);
  lens.rotation.x = -0.62;
  rootGroup.add(teleStand, teleTube, lens);
  colliders.push({
    type: 'circle',
    x: origin.x - 5.0,
    z: origin.z - 5.5,
    radius: 1.65,
    minY: origin.y + f4Y - 0.5,
    maxY: origin.y + f4Y + 8.0,
    label: 'Teleskop Raksasa Observatorium',
  });

  // Secret Arcane Spell Pedestal
  const secretTable = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.3, 1.1, 8), darkStone);
  secretTable.position.set(10.0, f4Y + 0.55, 7.5);
  const spellTome = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 1.0), runeViolet);
  spellTome.position.set(10.0, f4Y + 1.38, 7.5);
  rootGroup.add(secretTable, spellTome);
  animatedParts.push({ mesh: spellTome, mode: 'bobY', speed: 2.2, baseY: f4Y + 1.42, phase: 0 });
  colliders.push({
    type: 'circle',
    x: origin.x + 10.0,
    z: origin.z + 7.5,
    radius: 2.4,
    minY: origin.y + f4Y - 0.5,
    maxY: origin.y + f4Y + 5.0,
    label: 'Meja Mantra Rahasia Observatorium',
  });

  // F4 NE Sanctum Study: Grand Mage Study Desk, Legendary Bookcases & Sanctum Chest
  const studyRug = createCarpetMesh(9.0, 12.0, 0x312e81, 0xfbbf24);
  studyRug.position.set(11.5, f4Y, -9.5);
  const studyDesk = createStudyDeskMesh(woodMat, goldMat);
  studyDesk.position.set(11.5, f4Y, -9.0);
  const studyChair = createChairMesh(woodMat, 0x312e81);
  studyChair.position.set(11.5, f4Y, -10.8);
  const sanctumShelf = createLargeBookcase(4.2, 6.4, woodMat, libBookColors);
  sanctumShelf.position.set(18.5, f4Y, -9.5);
  sanctumShelf.rotation.y = -Math.PI * 0.5;
  rootGroup.add(studyRug, studyDesk, studyChair, sanctumShelf);
  colliders.push(
    {
      type: 'box',
      minX: origin.x + 9.8,
      maxX: origin.x + 13.2,
      minZ: origin.z - 11.4,
      maxZ: origin.z - 7.6,
      minY: origin.y + f4Y - 0.5,
      maxY: origin.y + f4Y + 2.8,
      label: 'Meja Kerja Grand Mage',
    },
    {
      type: 'box',
      minX: origin.x + 17.4,
      maxX: origin.x + 19.6,
      minZ: origin.z - 11.8,
      maxZ: origin.z - 7.2,
      minY: origin.y + f4Y - 0.5,
      maxY: origin.y + f4Y + 7.0,
      label: 'Rak Kitab Legendaris Grand Mage',
    }
  );
  const sanctumChest = createChestProp('chest_mage_sanctum', 10.5, f4Y, -16.0, origin, colliders);
  rootGroup.add(sanctumChest.group);
  chests.push(sanctumChest);

  await yieldToMain();

  // Continuous Smooth Spiral Staircases connecting B1 -> F1 -> F2 -> F3 -> F4 along West Arc (0 floor teleport pads)
  addTowerSpiralStairs(rootGroup, colliders, origin, f0Y, f1Y, stairInnerR, stairOuterR, -1.05, 1.05, 22, darkStone, goldMat, stairZones);
  addTowerSpiralStairs(rootGroup, colliders, origin, f1Y, f2Y, stairInnerR, stairOuterR, -1.05, 1.05, 22, slateMat, goldMat, stairZones);
  addTowerSpiralStairs(rootGroup, colliders, origin, f2Y, f3Y, stairInnerR, stairOuterR, -1.05, 1.05, 22, darkStone, goldMat, stairZones);
  addTowerSpiralStairs(rootGroup, colliders, origin, f3Y, f4Y, stairInnerR, stairOuterR, -1.05, 1.05, 22, slateMat, goldMat, stairZones);

  const portals: InteriorPortalDef[] = [];

  const room: InteriorRoom = {
    id: 'mage_tower_interior',
    name: 'Grand Mage Tower Puncak Halilintar',
    exteriorName: 'Pelataran Mage Tower',
    rootGroup,
    origin,
    baseFloorY: origin.y,
    minFloorY: origin.y + f0Y,
    maxCeilingY: origin.y + f4Y + 13.5,
    dimensions: { width: radius * 2, depth: radius * 2, height: floorStep * 5, radius },
    colliders,
    doors,
    stairZones,
    walkableMeshes: [],
    npcs,
    chests,
    trainingDummySpawns,
    ambientSkyHex: 0xe0e7ff,
    ambientGroundHex: 0x3b446b,
    ambientIntensity: 1.25,
    hemiIntensity: 1.4,
    dirIntensity: 1.15,
    bgHex: 0x202742,
    fogHex: 0x202742,
    animatedParts,
    getFallbackFloorY: (_wx, wy, _wz) => {
      const localY = wy - origin.y;
      if (localY >= f4Y - 4.0) return origin.y + f4Y;
      if (localY >= f3Y - 4.0) return origin.y + f3Y;
      if (localY >= f2Y - 4.0) return origin.y + f2Y;
      if (localY >= f1Y - 4.0) return origin.y + f1Y;
      return origin.y + f0Y;
    },
    getFloorHeight: (wx, wy, wz) => sampleRoomFloorHeight(room, wx, wy, wz),
    getFloorLabel: (wy) => {
      const localY = wy - origin.y;
      if (localY >= f4Y - 3.5) return 'Lantai 4: Observatorium Agung & Ruang Archmage';
      if (localY >= f3Y - 3.5) return 'Lantai 3: Asrama Penyihir & Dewan Sihir';
      if (localY >= f2Y - 3.5) return 'Lantai 2: Lab Alkimia & Arena Uji Mantra';
      if (localY >= f1Y - 3.5) return 'Lantai 1: Grand Atrium & Perpustakaan Agung';
      return 'Basement B1: Brankas Artefak & Segel Kuno';
    },
    clampInsideWalls: (wx, wz, r) => {
      const dx = wx - origin.x;
      const dz = wz - origin.z;
      const maxR = radius - 0.85 - r;
      const dist = Math.hypot(dx, dz);
      if (dist > maxR && dist > 0.001) {
        return {
          x: origin.x + (dx / dist) * maxR,
          z: origin.z + (dz / dist) * maxR,
        };
      }
      return { x: wx, z: wz };
    },
    clampCameraPosition: (camPos, anchorY = origin.y) => {
      const dx = camPos.x - origin.x;
      const dz = camPos.z - origin.z;
      const maxCamR = radius - 1.15;
      const dist = Math.hypot(dx, dz);
      if (dist > maxCamR && dist > 0.001) {
        camPos.x = origin.x + (dx / dist) * maxCamR;
        camPos.z = origin.z + (dz / dist) * maxCamR;
      }
      const refY = anchorY - origin.y;
      let floorMin = f0Y;
      let ceilMax = f0Y + floorStep - 0.75;
      if (refY >= f4Y - 3.5) {
        floorMin = f4Y;
        ceilMax = f4Y + 12.0;
      } else if (refY >= f3Y - 3.5) {
        floorMin = f3Y;
        ceilMax = f3Y + floorStep - 0.75;
      } else if (refY >= f2Y - 3.5) {
        floorMin = f2Y;
        ceilMax = f2Y + floorStep - 0.75;
      } else if (refY >= f1Y - 3.5) {
        floorMin = f1Y;
        ceilMax = f1Y + floorStep - 0.75;
      }
      camPos.y = THREE.MathUtils.clamp(camPos.y, origin.y + floorMin + 0.65, origin.y + ceilMax);
    },
  };

  finalizeInteriorRoom(room);

  return {
    room,
    exitPos: { x: origin.x, y: origin.y, z: origin.z + radius - 2.4 },
    spawnInPos: { x: origin.x, y: origin.y + 0.05, z: origin.z + radius - 6.2, rotationY: Math.PI },
    portals,
  };
}

// ============================================================================
// 4. CENTRAL INTERIOR MANAGER (ISOLATED RENDERING, GTA PORTALS, ZERO OVERHEAD)
// ============================================================================

interface BuiltRoomResult {
  room: InteriorRoom;
  exitPos?: Transform;
  spawnInPos?: Transform;
  portals?: InteriorPortalDef[];
}

interface LazyRoomSpec {
  id: string;
  origin: Transform;
  customEntryOffset?: Transform;
  builder: (origin: Transform) => Promise<BuiltRoomResult> | BuiltRoomResult;
}

export class InteriorManager {
  public masterGroup = new THREE.Group();
  public exteriorMarkersGroup = new THREE.Group();
  public warmupShaderGroup = new THREE.Group();
  public rooms = new Map<string, InteriorRoom>();
  public portals: InteriorPortalDef[] = [];
  public activeRoom: InteriorRoom | null = null;

  private entranceConfigs: Record<string, EntrancePortalConfig>;
  private roomRegistry = new Map<string, LazyRoomSpec>();
  private inflightBuilds = new Map<string, Promise<InteriorRoom | null>>();

  constructor(
    scene: THREE.Scene,
    exteriorWorldGroup: THREE.Group,
    entranceConfigs: Record<string, EntrancePortalConfig>
  ) {
    this.entranceConfigs = entranceConfigs;

    this.masterGroup.name = 'interiorRootGroup';
    this.masterGroup.visible = false;
    this.masterGroup.frustumCulled = false;
    scene.add(this.masterGroup);

    // Sub-pixel warmup meshes carrying ALL shared interior material shader permutations
    // compiled upfront during LoadingScreen so entering interiors causes 0 shader stutter
    this.warmupShaderGroup.name = 'InteriorShaderWarmupGroup';
    this.warmupShaderGroup.visible = false;
    const warmupGeo = new THREE.BufferGeometry();
    warmupGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0.001, 0, 0, 0, 0.001, 0]), 3)
    );
    warmupGeo.setAttribute(
      'normal',
      new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3)
    );
    warmupGeo.setAttribute(
      'uv',
      new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1]), 2)
    );
    const warmupMats = getInteriorShaderWarmupMaterials();
    for (let i = 0; i < warmupMats.length; i++) {
      const m = new THREE.Mesh(warmupGeo, warmupMats[i]);
      m.position.set(0, -100, 0);
      m.frustumCulled = false;
      this.warmupShaderGroup.add(m);
    }
    this.masterGroup.add(this.warmupShaderGroup);

    this.exteriorMarkersGroup.name = 'ExteriorGTADoorMarkers';
    exteriorWorldGroup.add(this.exteriorMarkersGroup);

    const cleanOrigin: Transform = { x: 0, y: 0, z: 0 };
    const specs: LazyRoomSpec[] = [
      { id: 'valkragor_command_hall', origin: { ...cleanOrigin }, builder: createValKragorCommandHall },
      { id: 'valkragor_blacksmith', origin: { ...cleanOrigin }, builder: createValKragorBlacksmith },
      { id: 'astraea_imperial_palace', origin: { ...cleanOrigin }, builder: createAstraeaImperialPalaceInterior },
      { id: 'astraea_tavern', origin: { ...cleanOrigin }, builder: createAstraeaTavernInterior },
      { id: 'solaria_sultan_palace', origin: { ...cleanOrigin }, builder: createSolariaSultanPalaceInterior },
      { id: 'solaria_merchant_bazaar', origin: { ...cleanOrigin }, builder: createSolariaMerchantBazaarInterior },
      {
        id: 'mage_tower_interior',
        origin: { ...cleanOrigin },
        builder: createMageTowerMultiFloorInteriorAsync,
        customEntryOffset: {
          x: 0,
          y: 0.05,
          z: 17.8,
          rotationY: Math.PI,
        },
      },
    ];

    // Pre-register lightweight Exterior Entrance Portal markers immediately (< 2ms),
    // deferring full interior geometry creation until first visit with time-slicing.
    const defaultSpawnFallback = (origin: Transform, customEntry?: Transform): Transform =>
      customEntry ?? {
        x: origin.x,
        y: origin.y + 0.05,
        z: origin.z + 14.0,
        rotationY: Math.PI,
      };

    const customEntranceSpawnOverrides: Record<string, Transform> = {
      valkragor_command_hall: { x: 0, y: 0.05, z: 12.2, rotationY: Math.PI },
      valkragor_blacksmith: { x: 0, y: 0.05, z: 6.8, rotationY: Math.PI },
      astraea_imperial_palace: { x: 0, y: 0.05, z: 27.2, rotationY: Math.PI },
      astraea_tavern: { x: 0, y: 0.05, z: 7.4, rotationY: Math.PI },
      solaria_sultan_palace: { x: 0, y: 0.05, z: 27.2, rotationY: Math.PI },
      solaria_merchant_bazaar: { x: 0, y: 0.05, z: 6.4, rotationY: Math.PI },
      mage_tower_interior: { x: 0, y: 0.05, z: 17.8, rotationY: Math.PI },
    };

    for (const spec of specs) {
      this.roomRegistry.set(spec.id, spec);
      const cfg = entranceConfigs[spec.id];
      if (!cfg) continue;

      const markerColor = cfg.colorHex ?? (spec.id === 'mage_tower_interior' ? 0x38bdf8 : 0xfbbf24);
      const enterMarker = createDoorMarkerMesh(`${spec.id}_enter`, markerColor);
      enterMarker.group.position.set(cfg.exteriorDoorPos.x, cfg.exteriorDoorPos.y, cfg.exteriorDoorPos.z);
      this.exteriorMarkersGroup.add(enterMarker.group);

      this.portals.push({
        id: `${spec.id}_enter`,
        roomId: 'exterior',
        kind: 'enter',
        label: cfg.label,
        promptText: `Masuk ${cfg.label} (E / Ketuk)`,
        toastText: `Memasuki ${cfg.label}`,
        targetRoomId: spec.id,
        markerPos: { ...cfg.exteriorDoorPos },
        spawnPos: customEntranceSpawnOverrides[spec.id] ?? defaultSpawnFallback(spec.origin, spec.customEntryOffset),
        triggerRadius: 2.9,
        autoRadius: 1.4,
        colorHex: markerColor,
        markerMesh: enterMarker.group,
        arrowGroup: enterMarker.arrowGroup,
        outerRing: enterMarker.outerRing,
        innerDisc: enterMarker.innerDisc,
      });
    }
  }

  public setWarmupShaderMeshesVisible(visible: boolean): void {
    this.warmupShaderGroup.visible = visible;
    if (visible) {
      this.masterGroup.visible = true;
    } else {
      this.masterGroup.visible = this.activeRoom !== null;
    }
  }

  /**
   * Ensures an interior room is constructed & cached in memory (`visible = false` when idle).
   * - First visit: constructs geometry asynchronously with time-slicing (0 Chrome hang) & registers portals.
   * - Subsequent visits: resolves instantly from `this.rooms` cache in 0ms!
   */
  public async ensureRoomBuiltAsync(roomId: string | null): Promise<InteriorRoom | null> {
    if (!roomId) return null;

    const cached = this.rooms.get(roomId);
    if (cached) return cached;

    const inflight = this.inflightBuilds.get(roomId);
    if (inflight) return inflight;

    const spec = this.roomRegistry.get(roomId);
    if (!spec) return null;

    const work = (async (): Promise<InteriorRoom | null> => {
      await yieldToMain();
      const built = await spec.builder(spec.origin);
      const { room, exitPos, spawnInPos, portals: extraPortals } = built;

      room.rootGroup.visible = false;
      this.rooms.set(room.id, room);
      this.masterGroup.add(room.rootGroup);
      if (extraPortals) {
        this.portals.push(...extraPortals);
      }

      const cfg = this.entranceConfigs[room.id];
      if (cfg) {
        const markerColor = cfg.colorHex ?? (room.id === 'mage_tower_interior' ? 0x38bdf8 : 0xfbbf24);
        const targetSpawn = spec.customEntryOffset ?? spawnInPos ?? {
          x: room.origin.x,
          y: room.origin.y + 0.05,
          z: room.origin.z + 4.0,
          rotationY: Math.PI,
        };

        // Sync accurate spawnPos onto existing exterior entrance portal
        const enterPortal = this.portals.find((p) => p.id === `${room.id}_enter`);
        if (enterPortal) {
          enterPortal.spawnPos = targetSpawn;
        }

        const actualExitPos = exitPos ?? {
          x: 0,
          y: 0.0,
          z: 18.0,
        };
        const exitMarker = createDoorMarkerMesh(`${room.id}_exit`, markerColor);
        exitMarker.group.position.set(
          actualExitPos.x - room.origin.x,
          actualExitPos.y - room.origin.y,
          actualExitPos.z - room.origin.z
        );
        room.rootGroup.add(exitMarker.group);

        this.portals.push({
          id: `${room.id}_exit`,
          roomId: room.id,
          kind: 'exit',
          label: `Keluar ke ${room.exteriorName}`,
          promptText: `Keluar ke ${room.exteriorName} (E / Ketuk)`,
          toastText: `Kembali ke ${room.exteriorName}`,
          targetRoomId: null,
          markerPos: actualExitPos,
          spawnPos: { ...cfg.exteriorReturnSpawn },
          triggerRadius: 2.9,
          autoRadius: 1.4,
          colorHex: markerColor,
          markerMesh: exitMarker.group,
          arrowGroup: exitMarker.arrowGroup,
          outerRing: exitMarker.outerRing,
          innerDisc: exitMarker.innerDisc,
        });
      }

      await yieldToMain();
      return room;
    })();

    this.inflightBuilds.set(roomId, work);
    try {
      return await work;
    } finally {
      this.inflightBuilds.delete(roomId);
    }
  }

  public setActiveRoom(roomId: string | null): InteriorRoom | null {
    this.rooms.forEach((r) => {
      r.rootGroup.visible = r.id === roomId;
    });
    this.activeRoom = roomId ? this.rooms.get(roomId) ?? null : null;
    this.masterGroup.visible = this.activeRoom !== null;
    this.exteriorMarkersGroup.visible = this.activeRoom === null;

    return this.activeRoom;
  }

  public updateAnimations(elapsed: number, playerPos?: THREE.Vector3, delta: number = 0.016): void {
    // Animate visible markers (either exterior markers OR active room's exit/floor markers)
    const activeId = this.activeRoom ? this.activeRoom.id : 'exterior';
    for (let i = 0; i < this.portals.length; i++) {
      const p = this.portals[i];
      if (p.roomId !== activeId) continue;

      p.outerRing.rotation.z = elapsed * 1.4;
      p.innerDisc.scale.setScalar(0.88 + Math.sin(elapsed * 4.2 + i) * 0.12);
      p.arrowGroup.position.y = 1.65 + Math.sin(elapsed * 3.8 + i) * 0.25;
      p.arrowGroup.rotation.y = elapsed * 2.2;
    }

    if (this.activeRoom) {
      const parts = this.activeRoom.animatedParts;
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        if (part.mode === 'spinY') {
          part.mesh.rotation.y = elapsed * part.speed + part.phase;
        } else if (part.mode === 'bobY') {
          part.mesh.position.y = part.baseY + Math.sin(elapsed * part.speed + part.phase) * 0.18;
        } else if (part.mode === 'tiltSpin') {
          part.mesh.rotation.y = elapsed * part.speed + part.phase;
          part.mesh.rotation.z = Math.sin(elapsed * 0.6 + part.phase) * 0.35;
        }
      }

      // Update hinged doors (proximity auto-open <= 3.5u, auto-close > 4.6u, smooth pivot lerp, dynamic collider)
      const roomDoors = this.activeRoom.doors;
      if (roomDoors && roomDoors.length > 0) {
        const lerpAlpha = Math.min(1, Math.max(0.05, delta * 7.5));
        for (let i = 0; i < roomDoors.length; i++) {
          const d = roomDoors[i];
          if (playerPos) {
            const dist = Math.hypot(playerPos.x - d.centerWorldPos[0], playerPos.z - d.centerWorldPos[2]);
            const dy = Math.abs(playerPos.y - d.centerWorldPos[1]);
            if (dist > 4.6 || dy > 2.8) {
              if (d.manualHold) d.manualHold = false;
              if (d.isOpen) {
                d.isOpen = false;
                soundManager.playDoorToggle(false);
              }
            } else if (!d.manualHold && dist <= 3.5 && dy <= 2.4 && !d.isOpen) {
              d.isOpen = true;
              soundManager.playDoorToggle(true);
            }
          }
          const targetAngle = d.isOpen ? d.openAngle : d.closedAngle;
          d.currentAngle = THREE.MathUtils.lerp(d.currentAngle, targetAngle, lerpAlpha);
          d.pivot.rotation.y = d.currentAngle;

          // Disable door blocker as soon as leaf swings past ~20 deg
          const isClear = Math.abs(d.currentAngle - d.closedAngle) > 0.35;
          d.collider.maxY = isClear ? (d.collider.minY ?? 0) - 10 : d.closedMaxY;
        }
      }
    }
  }

  public findClosestDoor(x: number, y: number, z: number): { door: InteriorDoor; dist: number } | null {
    const roomDoors = this.activeRoom?.doors;
    if (!roomDoors || roomDoors.length === 0) return null;
    let best: InteriorDoor | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < roomDoors.length; i++) {
      const d = roomDoors[i];
      if (Math.abs(y - d.centerWorldPos[1]) > 2.6) continue;
      const dist = Math.hypot(x - d.centerWorldPos[0], z - d.centerWorldPos[2]);
      if (dist <= 4.2 && dist < bestDist) {
        best = d;
        bestDist = dist;
      }
    }
    return best ? { door: best, dist: bestDist } : null;
  }

  public toggleClosestDoor(x: number, y: number, z: number): InteriorDoor | null {
    const match = this.findClosestDoor(x, y, z);
    if (!match) return null;
    const d = match.door;
    d.isOpen = !d.isOpen;
    d.manualHold = true;
    soundManager.playDoorToggle(d.isOpen);
    return d;
  }

  public findClosestPortal(x: number, y: number, z: number): { portal: InteriorPortalDef; dist: number } | null {
    const activeId = this.activeRoom ? this.activeRoom.id : 'exterior';
    let best: InteriorPortalDef | null = null;
    let bestDist = Infinity;

    for (let i = 0; i < this.portals.length; i++) {
      const p = this.portals[i];
      if (p.roomId !== activeId) continue;
      if (Math.abs(y - p.markerPos.y) > 4.0) continue;
      const dist = Math.hypot(x - p.markerPos.x, z - p.markerPos.z);
      if (dist <= p.triggerRadius && dist < bestDist) {
        best = p;
        bestDist = dist;
      }
    }
    return best ? { portal: best, dist: bestDist } : null;
  }
}
