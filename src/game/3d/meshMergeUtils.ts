import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { isRegisteredWalkableMesh } from './walkableSurfaceSystem';
import { yieldToMain } from '../utils/asyncLoader';

export interface MergeStaticOptions {
  /** Optional objects (groups or meshes) to exclude from merging (e.g. animatedProps, chests, decorativeProps) */
  excludeObjects?: Iterable<THREE.Object3D>;
  /** Group name prefix for merged meshes */
  namePrefix?: string;
}

function getMaterialMergeKey(mat: THREE.Material, noCastShadow: boolean, castShadow: boolean, receiveShadow: boolean): string {
  const shadowSuffix = `|cs:${noCastShadow ? 0 : castShadow ? 1 : 0}|rs:${receiveShadow ? 1 : 0}`;
  const anyMat = mat as THREE.MeshStandardMaterial & THREE.MeshLambertMaterial & THREE.MeshBasicMaterial;
  // Custom shaders or textured materials stay keyed by material uuid to preserve textures/uniforms
  if (
    (mat as THREE.ShaderMaterial).isShaderMaterial ||
    anyMat.map ||
    anyMat.normalMap ||
    anyMat.roughnessMap ||
    anyMat.metalnessMap ||
    anyMat.emissiveMap ||
    anyMat.alphaMap ||
    anyMat.aoMap ||
    anyMat.bumpMap ||
    mat.transparent ||
    mat.alphaTest > 0
  ) {
    return `uuid:${mat.uuid}${shadowSuffix}`;
  }

  const col = anyMat.color ? anyMat.color.getHexString() : 'none';
  const em = anyMat.emissive ? anyMat.emissive.getHexString() : '000000';
  const ei = typeof anyMat.emissiveIntensity === 'number' ? anyMat.emissiveIntensity.toFixed(2) : '0';
  const r = typeof anyMat.roughness === 'number' ? anyMat.roughness.toFixed(2) : 'na';
  const m = typeof anyMat.metalness === 'number' ? anyMat.metalness.toFixed(2) : 'na';
  const fs = anyMat.flatShading ? 1 : 0;
  const vc = mat.vertexColors ? 1 : 0;
  return `${mat.type}|c:${col}|e:${em}|ei:${ei}|r:${r}|m:${m}|fs:${fs}|vc:${vc}|s:${mat.side}${shadowSuffix}`;
}

function hasExcludedAncestor(obj: THREE.Object3D, stopAt: THREE.Object3D, excludeSet: Set<THREE.Object3D>): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur && cur !== stopAt) {
    if (
      excludeSet.has(cur) ||
      cur.userData?.noMerge === true ||
      cur.userData?.isAnimated === true ||
      cur.userData?.isWaterMesh === true
    ) {
      return true;
    }
    cur = cur.parent;
  }
  return false;
}

/**
 * Merges static leaf meshes inside `group` per canonical material + shadow flags using BufferGeometryUtils.mergeGeometries.
 * Preserves walkable surfaces, animated props, water meshes, transparent meshes, and instanced/skinned meshes.
 */
export function mergeStaticMeshesInGroup(group: THREE.Group, options: MergeStaticOptions = {}): number {
  const excludeSet = new Set<THREE.Object3D>(options.excludeObjects ?? []);
  group.updateMatrixWorld(true);

  const invGroupWorld = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();

  interface BucketItem {
    mesh: THREE.Mesh;
    relMatrix: THREE.Matrix4;
  }

  interface Bucket {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    noCastShadow: boolean;
    isSmallProp: boolean;
    isFarFoliage: boolean;
    items: BucketItem[];
  }

  const buckets = new Map<string, Bucket>();

  group.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    if ((mesh as THREE.InstancedMesh).isInstancedMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh) return;
    if (mesh.children.length > 0) return;
    if (isRegisteredWalkableMesh(mesh)) return;
    if (hasExcludedAncestor(mesh, group, excludeSet)) return;
    if (!mesh.geometry || !mesh.material || Array.isArray(mesh.material)) return;
    if (mesh.material.transparent) return;
    if (!mesh.geometry.attributes.position || mesh.geometry.attributes.position.count === 0) return;

    relMatrix.multiplyMatrices(invGroupWorld, mesh.matrixWorld);
    if (relMatrix.determinant() <= 1e-6) return; // Skip mirrored/degenerate meshes

    const noCastShadow =
      mesh.userData?.noCastShadow === true ||
      mesh.userData?.isSmallProp === true ||
      mesh.userData?.isFence === true;
    const key = getMaterialMergeKey(mesh.material, noCastShadow, mesh.castShadow, mesh.receiveShadow);

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mesh.material,
        castShadow: noCastShadow ? false : mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        noCastShadow,
        isSmallProp: Boolean(mesh.userData?.isSmallProp),
        isFarFoliage: Boolean(mesh.userData?.isFarFoliage),
        items: [],
      };
      buckets.set(key, bucket);
    }
    bucket.items.push({ mesh, relMatrix: relMatrix.clone() });
  });

  let mergedMeshCount = 0;
  const prefix = options.namePrefix || group.name || 'Zone';

  for (const [, bucket] of buckets) {
    if (bucket.items.length < 2) continue;

    // Normalize attributes across all geometries in this bucket
    let allHaveUv = true;
    let allHaveColor = Boolean(bucket.material.vertexColors);

    for (let i = 0; i < bucket.items.length; i++) {
      const attrs = bucket.items[i].mesh.geometry.attributes;
      if (!attrs.uv) allHaveUv = false;
      if (!attrs.color) allHaveColor = false;
    }

    const prepared: THREE.BufferGeometry[] = [];
    for (let i = 0; i < bucket.items.length; i++) {
      const { mesh, relMatrix: mat4 } = bucket.items[i];
      const baseGeo = mesh.geometry;
      const g = baseGeo.index ? baseGeo.toNonIndexed() : baseGeo.clone();

      // Strip unsupported/mismatched attributes before merging
      for (const attrName of Object.keys(g.attributes)) {
        if (attrName === 'position' || attrName === 'normal') continue;
        if (attrName === 'uv' && allHaveUv) continue;
        if (attrName === 'color' && allHaveColor) continue;
        g.deleteAttribute(attrName);
      }

      if (!g.attributes.normal) {
        g.computeVertexNormals();
      }
      g.applyMatrix4(mat4);
      prepared.push(g);
    }

    const merged = mergeGeometries(prepared, false);
    for (let i = 0; i < prepared.length; i++) {
      prepared[i].dispose();
    }
    if (!merged) continue;

    merged.computeBoundingSphere();
    merged.computeBoundingBox();

    const mergedMesh = new THREE.Mesh(merged, bucket.material);
    mergedMesh.name = `${prefix}_Merged_${mergedMeshCount}`;
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    mergedMesh.frustumCulled = true;
    if (bucket.noCastShadow) mergedMesh.userData.noCastShadow = true;
    if (bucket.isSmallProp) mergedMesh.userData.isSmallProp = true;
    if (bucket.isFarFoliage) mergedMesh.userData.isFarFoliage = true;

    for (let i = 0; i < bucket.items.length; i++) {
      const oldMesh = bucket.items[i].mesh;
      oldMesh.parent?.remove(oldMesh);
    }

    group.add(mergedMesh);
    mergedMeshCount++;
  }

  return mergedMeshCount;
}

/**
 * Time-sliced asynchronous variant of mergeStaticMeshesInGroup that yields cleanly
 * to the main thread every ~12-14ms across preparation & BufferGeometryUtils.mergeGeometries calls.
 */
export async function mergeStaticMeshesInGroupAsync(
  group: THREE.Group,
  options: MergeStaticOptions = {},
  sliceBudgetMs = 12
): Promise<number> {
  const excludeSet = new Set<THREE.Object3D>(options.excludeObjects ?? []);
  group.updateMatrixWorld(true);

  const invGroupWorld = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();

  interface BucketItem {
    mesh: THREE.Mesh;
    relMatrix: THREE.Matrix4;
  }

  interface Bucket {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    noCastShadow: boolean;
    isSmallProp: boolean;
    isFarFoliage: boolean;
    items: BucketItem[];
  }

  const buckets = new Map<string, Bucket>();

  group.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    if ((mesh as THREE.InstancedMesh).isInstancedMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh) return;
    if (mesh.children.length > 0) return;
    if (isRegisteredWalkableMesh(mesh)) return;
    if (hasExcludedAncestor(mesh, group, excludeSet)) return;
    if (!mesh.geometry || !mesh.material || Array.isArray(mesh.material)) return;
    if (mesh.material.transparent) return;
    if (!mesh.geometry.attributes.position || mesh.geometry.attributes.position.count === 0) return;

    relMatrix.multiplyMatrices(invGroupWorld, mesh.matrixWorld);
    if (relMatrix.determinant() <= 1e-6) return;

    const noCastShadow =
      mesh.userData?.noCastShadow === true ||
      mesh.userData?.isSmallProp === true ||
      mesh.userData?.isFence === true;
    const key = getMaterialMergeKey(mesh.material, noCastShadow, mesh.castShadow, mesh.receiveShadow);

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mesh.material,
        castShadow: noCastShadow ? false : mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        noCastShadow,
        isSmallProp: Boolean(mesh.userData?.isSmallProp),
        isFarFoliage: Boolean(mesh.userData?.isFarFoliage),
        items: [],
      };
      buckets.set(key, bucket);
    }
    bucket.items.push({ mesh, relMatrix: relMatrix.clone() });
  });

  let mergedMeshCount = 0;
  const prefix = options.namePrefix || group.name || 'Zone';
  let lastYield = performance.now();

  for (const [, bucket] of buckets) {
    if (bucket.items.length < 2) continue;

    let allHaveUv = true;
    let allHaveColor = Boolean(bucket.material.vertexColors);
    for (let i = 0; i < bucket.items.length; i++) {
      const attrs = bucket.items[i].mesh.geometry.attributes;
      if (!attrs.uv) allHaveUv = false;
      if (!attrs.color) allHaveColor = false;
    }

    const prepared: THREE.BufferGeometry[] = [];
    for (let i = 0; i < bucket.items.length; i++) {
      if (performance.now() - lastYield >= sliceBudgetMs) {
        await yieldToMain();
        lastYield = performance.now();
      }
      const { mesh, relMatrix: mat4 } = bucket.items[i];
      const baseGeo = mesh.geometry;
      const g = baseGeo.index ? baseGeo.toNonIndexed() : baseGeo.clone();

      for (const attrName of Object.keys(g.attributes)) {
        if (attrName === 'position' || attrName === 'normal') continue;
        if (attrName === 'uv' && allHaveUv) continue;
        if (attrName === 'color' && allHaveColor) continue;
        g.deleteAttribute(attrName);
      }

      if (!g.attributes.normal) {
        g.computeVertexNormals();
      }
      g.applyMatrix4(mat4);
      prepared.push(g);
    }

    if (performance.now() - lastYield >= sliceBudgetMs) {
      await yieldToMain();
      lastYield = performance.now();
    }

    const merged = mergeGeometries(prepared, false);
    for (let i = 0; i < prepared.length; i++) {
      prepared[i].dispose();
    }
    if (!merged) continue;

    merged.computeBoundingSphere();
    merged.computeBoundingBox();

    const mergedMesh = new THREE.Mesh(merged, bucket.material);
    mergedMesh.name = `${prefix}_Merged_${mergedMeshCount}`;
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    mergedMesh.frustumCulled = true;
    if (bucket.noCastShadow) mergedMesh.userData.noCastShadow = true;
    if (bucket.isSmallProp) mergedMesh.userData.isSmallProp = true;
    if (bucket.isFarFoliage) mergedMesh.userData.isFarFoliage = true;

    for (let i = 0; i < bucket.items.length; i++) {
      const oldMesh = bucket.items[i].mesh;
      oldMesh.parent?.remove(oldMesh);
    }

    group.add(mergedMesh);
    mergedMeshCount++;

    if (performance.now() - lastYield >= sliceBudgetMs) {
      await yieldToMain();
      lastYield = performance.now();
    }
  }

  return mergedMeshCount;
}
