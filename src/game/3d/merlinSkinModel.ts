import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CharacterClass } from '../../types/game';
import { PlayerMeshObjects } from './models';
import { createWeaponMesh } from './weaponModels';
import { createTaperedLimbGeo, disableMeshShadows } from './femaleAvatarPrimitives';

type MerlinMaterialPalette = ReturnType<typeof createMerlinMaterials>;
type MerlinGeometryPalette = ReturnType<typeof createMerlinGeometries>;

let cachedMerlinMaterials: MerlinMaterialPalette | null = null;
let cachedMerlinGeometries: MerlinGeometryPalette | null = null;

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
    const normalized = parts.map((g) => (g.index ? g.toNonIndexed() : g));
    const merged = mergeGeometries(normalized, false);
    parts.forEach((g, idx) => {
        g.dispose();
        if (normalized[idx] !== g) normalized[idx].dispose();
    });
    return merged || new THREE.BoxGeometry(0.01, 0.01, 0.01);
}

function normalizeAngle(rad: number): number {
    return Math.atan2(Math.sin(rad), Math.cos(rad));
}

function buildSculpted3DRibbonGeo(opts: {
    points: [number, number, number][];
    width: number;
    thickness: number;
    outDir: [number, number, number];
    tubularSegments?: number;
    rootScale?: number;
    peakPos?: number;
    taperExp?: number;
    minTipScale?: number;
}): THREE.BufferGeometry {
    const curve = new THREE.CatmullRomCurve3(
        opts.points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
        false,
        'centripetal',
        0.5
    );
    const rings = opts.tubularSegments ?? 12;
    const radialSegs = 6;
    const rootScale = opts.rootScale ?? 0.90;
    const peakPos = opts.peakPos ?? 0.26;
    const taperExp = opts.taperExp ?? 1.02;
    const minTipScale = opts.minTipScale ?? 0.04;

    const refOut = new THREE.Vector3(...opts.outDir).normalize();
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const tangent = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const binormal = new THREE.Vector3();
    const pt = new THREE.Vector3();
    const v = new THREE.Vector3();

    const profile: [number, number][] = [
        [1.0, 0.0],
        [0.58, 0.84],
        [-0.58, 0.84],
        [-1.0, 0.0],
        [-0.58, -0.68],
        [0.58, -0.68],
    ];

    for (let r = 0; r <= rings; r++) {
        const t = r / rings;
        curve.getPoint(t, pt);
        curve.getTangent(t, tangent).normalize();

        normal.copy(refOut).addScaledVector(tangent, -refOut.dot(tangent));
        if (normal.lengthSq() < 0.0001) normal.set(0, 0, 1).addScaledVector(tangent, -tangent.z);
        normal.normalize();
        binormal.crossVectors(tangent, normal).normalize();

        const scaleW =
            t < peakPos
                ? THREE.MathUtils.lerp(rootScale, 1.06, t / peakPos)
                : Math.max(minTipScale, 1.06 * Math.pow(1.0 - (t - peakPos) / (1.0 - peakPos), taperExp));
        const scaleT = Math.max(minTipScale, scaleW * (1.0 - 0.20 * t));

        const halfW = opts.width * 0.5 * scaleW;
        const halfT = opts.thickness * 0.5 * scaleT;

        for (let j = 0; j < radialSegs; j++) {
            const [px, py] = profile[j];
            v.copy(pt).addScaledVector(binormal, px * halfW).addScaledVector(normal, py * halfT);
            positions.push(v.x, v.y, v.z);
            uvs.push(j / radialSegs, t);
        }
    }

    for (let r = 0; r < rings; r++) {
        const rowA = r * radialSegs;
        const rowB = (r + 1) * radialSegs;
        for (let j = 0; j < radialSegs; j++) {
            const jNext = (j + 1) % radialSegs;
            indices.push(rowA + j, rowB + j, rowA + jNext, rowB + j, rowB + jNext, rowA + jNext);
        }
    }

    const rootCenter = curve.getPoint(0);
    const rootIdx = positions.length / 3;
    positions.push(rootCenter.x, rootCenter.y, rootCenter.z);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegs; j++) indices.push(rootIdx, j, (j + 1) % radialSegs);

    const tipCenter = curve.getPoint(1);
    const tipIdx = positions.length / 3;
    positions.push(tipCenter.x, tipCenter.y, tipCenter.z);
    uvs.push(0.5, 1);
    const lastRow = rings * radialSegs;
    for (let j = 0; j < radialSegs; j++) indices.push(tipIdx, lastRow + ((j + 1) % radialSegs), lastRow + j);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
}

function createMerlinSculptedHeadGeo(): THREE.BufferGeometry {
    const hx = 0.123;
    const hy = 0.141;
    const hz = 0.124;
    const geo = new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2, 12, 12, 12);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);
        const nx = x / hx;
        const ny = y / hy;
        const nz = z / hz;

        const xzCorner = 1.0 - 0.145 * (nx * nx * nz * nz);
        x *= xzCorner;
        z *= xzCorner;

        if (ny > 0.30) {
            const tTop = (ny - 0.30) / 0.70;
            const dome = 1.0 - 0.11 * tTop * tTop;
            x *= dome;
            z *= dome;
        }

        if (ny < 0.08) x *= 1.0 - 0.11 * ((0.08 - ny) / 1.08);
        if (ny < -0.10) {
            const tJaw = (-0.10 - ny) / 0.90;
            x *= 1.0 - 0.45 * Math.pow(tJaw, 1.32);
            if (nz > 0) {
                const centerW = Math.exp(-Math.pow(nx / 0.46, 2));
                z *= 1.0 - 0.22 * Math.pow(tJaw, 1.45) * (1.0 - 0.40 * centerW);
                y -= 0.010 * Math.pow(tJaw, 1.85) * centerW;
            } else {
                z *= 1.0 - 0.28 * Math.pow(tJaw, 1.30);
            }
            if (ny < -0.74) {
                const tBot = (-0.74 - ny) / 0.26;
                const underPull = 1.0 - 0.15 * tBot * tBot;
                x *= underPull;
                z *= underPull;
            }
        }

        if (nz > 0.55) {
            const fw = (nz - 0.55) / 0.45;
            z += 0.011 * (1.0 - nx * nx * 0.85) * (1.0 - ny * ny * 0.40) * fw;
            const noseX = Math.exp(-Math.pow(nx / 0.13, 2));
            const noseY = Math.exp(-Math.pow((ny + 0.42) / 0.14, 2));
            const bridgeY =
                ny > -0.42 && ny < -0.10 ? Math.exp(-Math.pow(nx / 0.11, 2)) * ((ny + 0.42) / 0.32) * 0.46 : 0;
            z += (0.013 * noseX * noseY + 0.005 * bridgeY) * fw;
        }

        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function createMerlinFaceTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#ebd0ba';
    ctx.fillRect(0, 0, 512, 512);

    const hatShade = ctx.createLinearGradient(0, 0, 0, 224);
    hatShade.addColorStop(0, 'rgba(34, 24, 22, 0.34)');
    hatShade.addColorStop(0.56, 'rgba(66, 46, 38, 0.10)');
    hatShade.addColorStop(1, 'rgba(235, 208, 186, 0)');
    ctx.fillStyle = hatShade;
    ctx.fillRect(0, 0, 512, 224);

    const faceGlow = ctx.createRadialGradient(256, 290, 82, 256, 302, 280);
    faceGlow.addColorStop(0, 'rgba(255, 244, 236, 0.30)');
    faceGlow.addColorStop(0.60, 'rgba(235, 208, 186, 0)');
    faceGlow.addColorStop(1, 'rgba(142, 94, 72, 0.36)');
    ctx.fillStyle = faceGlow;
    ctx.fillRect(0, 0, 512, 512);

    const chinShade = ctx.createLinearGradient(0, 456, 0, 512);
    chinShade.addColorStop(0, 'rgba(130, 82, 60, 0)');
    chinShade.addColorStop(1, 'rgba(130, 82, 60, 0.30)');
    ctx.fillStyle = chinShade;
    ctx.fillRect(0, 456, 512, 56);

    const drawMerlinEye = (cx: number, isRight: boolean) => {
        const dir = isRight ? 1 : -1;
        const cy = 294;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx - 64 * dir, cy + 6);
        ctx.bezierCurveTo(cx - 32 * dir, cy - 26, cx + 32 * dir, cy - 26, cx + 70 * dir, cy - 8);
        ctx.bezierCurveTo(cx + 46 * dir, cy + 24, cx - 26 * dir, cy + 24, cx - 64 * dir, cy + 6);
        ctx.closePath();

        const scleraGrad = ctx.createLinearGradient(cx, cy - 26, cx, cy + 24);
        scleraGrad.addColorStop(0, '#bfc7d6');
        scleraGrad.addColorStop(0.36, '#fafcff');
        scleraGrad.addColorStop(1, '#eef2f9');
        ctx.fillStyle = scleraGrad;
        ctx.fill();
        ctx.clip();

        const ix = cx - 1 * dir;
        const iy = cy + 1;
        const irisGrad = ctx.createLinearGradient(ix, iy - 31, ix, iy + 31);
        irisGrad.addColorStop(0, '#120805');
        irisGrad.addColorStop(0.38, '#361a0e');
        irisGrad.addColorStop(0.72, '#6d3a1f');
        irisGrad.addColorStop(1, '#c6844f');
        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        ctx.ellipse(ix, iy, 30, 30, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#0e0604';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.ellipse(ix, iy, 30, 30, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#090403';
        ctx.beginPath();
        ctx.ellipse(ix, iy + 1, 12, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(244, 198, 140, 0.56)';
        ctx.beginPath();
        ctx.ellipse(ix, iy + 15, 14, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(18, 12, 12, 0.34)';
        ctx.fillRect(cx - 72, cy - 34, 144, 19);

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ix - 11, iy - 7.5, 7.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ix + 10, iy + 8, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = '#141318';
        ctx.lineWidth = 10.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 64 * dir, cy + 6);
        ctx.bezierCurveTo(cx - 32 * dir, cy - 26, cx + 32 * dir, cy - 26, cx + 72 * dir, cy - 9);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(66, 42, 34, 0.54)';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(cx - 30 * dir, cy + 20);
        ctx.quadraticCurveTo(cx + 8 * dir, cy + 25, cx + 52 * dir, cy + 11);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(104, 66, 48, 0.56)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(cx - 44 * dir, cy - 19);
        ctx.quadraticCurveTo(cx, cy - 33, cx + 54 * dir, cy - 19);
        ctx.stroke();

        ctx.strokeStyle = '#1b1d24';
        ctx.lineWidth = 8.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 56 * dir, cy - 38);
        ctx.quadraticCurveTo(cx + 4 * dir, cy - 51, cx + 64 * dir, cy - 41);
        ctx.stroke();
    };

    drawMerlinEye(146, false);
    drawMerlinEye(366, true);

    ctx.fillStyle = 'rgba(136, 88, 62, 0.44)';
    ctx.beginPath();
    ctx.moveTo(255, 318);
    ctx.lineTo(247, 368);
    ctx.lineTo(260, 370);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 246, 238, 0.50)';
    ctx.beginPath();
    ctx.ellipse(259, 360, 3.6, 7.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(176, 98, 92, 0.26)';
    ctx.beginPath();
    ctx.ellipse(256, 422, 34, 7.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#703834';
    ctx.lineWidth = 5.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(212, 417);
    ctx.bezierCurveTo(240, 427, 272, 427, 302, 412);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(128, 82, 60, 0.32)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(242, 434);
    ctx.quadraticCurveTo(256, 439, 270, 434);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

function createScarfWeaveTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#6f2f35';
    ctx.fillRect(0, 0, 128, 64);

    for (let x = 0; x < 128; x += 8) {
        ctx.fillStyle = x % 16 === 0 ? '#501e23' : '#894044';
        ctx.fillRect(x, 0, 4, 64);
    }
    for (let y = 0; y < 64; y += 6) {
        ctx.fillStyle = 'rgba(28, 10, 12, 0.22)';
        ctx.fillRect(0, y, 128, 2);
    }
    ctx.fillStyle = 'rgba(216, 174, 96, 0.30)';
    ctx.fillRect(0, 52, 128, 3);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 1);
    tex.needsUpdate = true;
    return tex;
}

function createMerlinVestTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#7e3c45';
    ctx.fillRect(0, 0, 128, 128);

    const step = 22;
    for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 7; col++) {
            const cx = col * step + (row % 2 === 0 ? 0 : step * 0.5);
            const cy = row * step;
            ctx.fillStyle = (row + col) % 2 === 0 ? '#5c262f' : '#a8676b';
            ctx.beginPath();
            ctx.moveTo(cx, cy - 10);
            ctx.lineTo(cx + 10, cy);
            ctx.lineTo(cx, cy + 10);
            ctx.lineTo(cx - 10, cy);
            ctx.closePath();
            ctx.fill();
        }
    }

    ctx.strokeStyle = 'rgba(218, 180, 102, 0.38)';
    ctx.lineWidth = 1.4;
    for (let i = -128; i < 256; i += 22) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 128, 128);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(i + 128, 0);
        ctx.lineTo(i, 128);
        ctx.stroke();
    }

    ctx.fillStyle = 'rgba(42, 14, 18, 0.44)';
    ctx.fillRect(61, 14, 6, 114);
    for (let y = 26; y <= 112; y += 20) {
        ctx.fillStyle = '#dfb554';
        ctx.beginPath();
        ctx.arc(64, y, 3.6, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.fillStyle = '#ede8dc';
    ctx.beginPath();
    ctx.moveTo(45, 0);
    ctx.lineTo(83, 0);
    ctx.lineTo(64, 22);
    ctx.closePath();
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

function createMerlinCoatSkirtTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#4e4629';
    ctx.fillRect(0, 0, 128, 128);

    const shade = ctx.createLinearGradient(0, 0, 0, 128);
    shade.addColorStop(0, 'rgba(20, 16, 8, 0.16)');
    shade.addColorStop(0.55, 'rgba(255, 236, 175, 0.04)');
    shade.addColorStop(1, 'rgba(20, 16, 8, 0.22)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 128, 128);

    ctx.fillStyle = '#3c2524';
    ctx.fillRect(0, 86, 128, 24);

    ctx.strokeStyle = 'rgba(208, 166, 74, 0.65)';
    ctx.lineWidth = 1.8;
    for (let x = 0; x < 128; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x + 8, 88);
        ctx.lineTo(x + 15, 98);
        ctx.lineTo(x + 8, 108);
        ctx.lineTo(x + 1, 98);
        ctx.closePath();
        ctx.stroke();
    }

    ctx.fillStyle = '#6f2a31';
    ctx.fillRect(0, 82, 128, 4);
    ctx.fillRect(0, 110, 128, 4);

    ctx.fillStyle = '#b48d42';
    for (let x = 0; x < 128; x += 4) {
        ctx.fillRect(x, 114, 2, 14);
    }
    ctx.fillStyle = '#8b6a2c';
    ctx.fillRect(0, 114, 128, 3);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

function createMerlinCapeOuterTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#3e424d');
    grad.addColorStop(0.65, '#343842');
    grad.addColorStop(1, '#2a2d36');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    for (let x = 18; x < 256; x += 42) {
        ctx.fillStyle = 'rgba(14, 16, 22, 0.14)';
        ctx.fillRect(x, 0, 10, 212);
        ctx.fillStyle = 'rgba(128, 136, 154, 0.06)';
        ctx.fillRect(x + 10, 0, 8, 212);
    }

    const teeth = 8;
    const w = 256 / teeth;
    const topY = 212;
    const botY = 244;

    for (let i = 0; i < teeth; i++) {
        const x0 = i * w;
        const xm = x0 + w * 0.5;
        const x1 = x0 + w;

        ctx.fillStyle = '#b89046';
        ctx.beginPath();
        ctx.moveTo(x0, botY);
        ctx.lineTo(xm, topY);
        ctx.lineTo(x1, botY);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#6d2730';
        ctx.beginPath();
        ctx.moveTo(x0 + 4, botY - 2);
        ctx.lineTo(xm, topY + 8);
        ctx.lineTo(x1 - 4, botY - 2);
        ctx.closePath();
        ctx.fill();
    }

    ctx.fillStyle = '#65242c';
    ctx.fillRect(0, 242, 256, 6);
    ctx.fillStyle = '#b89046';
    ctx.fillRect(0, 248, 256, 8);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

function createMerlinCapeInnerTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#cfc4ad');
    grad.addColorStop(0.65, '#dcd2bc');
    grad.addColorStop(1, '#c9bda4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    for (let x = 20; x < 256; x += 44) {
        ctx.fillStyle = 'rgba(110, 94, 72, 0.08)';
        ctx.fillRect(x, 0, 10, 186);
    }

    const teeth = 8;
    const w = 256 / teeth;
    const topY = 186;
    const botY = 238;

    for (let i = 0; i < teeth; i++) {
        const x0 = i * w;
        const xm = x0 + w * 0.5;
        const x1 = x0 + w;

        ctx.fillStyle = '#782c36';
        ctx.beginPath();
        ctx.moveTo(x0, botY);
        ctx.lineTo(xm, topY);
        ctx.lineTo(x1, botY);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#caa252';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(x0 + 4, botY - 2);
        ctx.lineTo(xm, topY + 12);
        ctx.lineTo(x1 - 4, botY - 2);
        ctx.stroke();

        ctx.fillStyle = '#dfb860';
        ctx.beginPath();
        ctx.arc(xm, botY - 12, 2.8, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.fillStyle = '#6c2630';
    ctx.fillRect(0, 234, 256, 10);
    ctx.fillStyle = '#c49b4b';
    ctx.fillRect(0, 244, 256, 12);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

function createPlaidPantsTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#9ca1a6';
    ctx.fillRect(0, 0, 64, 64);

    ctx.fillStyle = '#6c727a';
    for (let i = 0; i < 64; i += 16) {
        ctx.fillRect(i, 0, 2, 64);
        ctx.fillRect(0, i, 64, 2);
    }
    ctx.fillStyle = 'rgba(232, 236, 242, 0.28)';
    for (let i = 8; i < 64; i += 16) {
        ctx.fillRect(i, 0, 2, 64);
        ctx.fillRect(0, i, 64, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.needsUpdate = true;
    return tex;
}

function createMerlinSparkTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.32, 'rgba(255, 232, 180, 0.88)');
    grad.addColorStop(0.68, 'rgba(196, 132, 255, 0.38)');
    grad.addColorStop(1, 'rgba(196, 132, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createMerlinMaterials() {
    const skinMat = new THREE.MeshLambertMaterial({
        color: 0xebd0ba,
        emissive: 0xebd0ba,
        emissiveIntensity: 0.09,
    });
    const neckSkinMat = new THREE.MeshLambertMaterial({
        color: 0xd4b197,
        emissive: 0xd4b197,
        emissiveIntensity: 0.08,
    });

    const faceTex = createMerlinFaceTexture();
    const faceMat = new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: faceTex,
        emissive: 0xffffff,
        emissiveMap: faceTex,
        emissiveIntensity: 0.10,
    });

    return {
        skinMat,
        neckSkinMat,
        headSlotMaterials: [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat] as THREE.Material[],
        hairMainMat: new THREE.MeshStandardMaterial({
            color: 0x171920,
            emissive: 0x07080c,
            emissiveIntensity: 0.22,
            roughness: 0.74,
            metalness: 0.03,
            side: THREE.DoubleSide,
        }),
        hairHighlightMat: new THREE.MeshStandardMaterial({
            color: 0x222530,
            emissive: 0x0a0c12,
            emissiveIntensity: 0.22,
            roughness: 0.68,
            metalness: 0.04,
            side: THREE.DoubleSide,
        }),
        hairInnerMat: new THREE.MeshStandardMaterial({
            color: 0x111318,
            emissive: 0x050608,
            emissiveIntensity: 0.18,
            roughness: 0.80,
            metalness: 0.02,
            side: THREE.DoubleSide,
        }),
        hatCrownMat: new THREE.MeshStandardMaterial({
            color: 0x262930,
            emissive: 0x0e1014,
            emissiveIntensity: 0.18,
            roughness: 0.56,
            metalness: 0.08,
        }),
        hatBrimMat: new THREE.MeshStandardMaterial({
            color: 0x1e2127,
            emissive: 0x0a0c0f,
            emissiveIntensity: 0.16,
            roughness: 0.62,
            metalness: 0.06,
            side: THREE.DoubleSide,
        }),
        hatBandMat: new THREE.MeshLambertMaterial({
            color: 0x6f1e29,
            emissive: 0x2c090e,
            emissiveIntensity: 0.20,
        }),
        featherMainMat: new THREE.MeshStandardMaterial({
            color: 0x9c384e,
            emissive: 0x42131e,
            emissiveIntensity: 0.24,
            roughness: 0.58,
            metalness: 0.04,
            side: THREE.DoubleSide,
        }),
        featherLightMat: new THREE.MeshStandardMaterial({
            color: 0xc05c70,
            emissive: 0x54202b,
            emissiveIntensity: 0.24,
            roughness: 0.54,
            metalness: 0.04,
            side: THREE.DoubleSide,
        }),
        featherDeepMat: new THREE.MeshStandardMaterial({
            color: 0x6c2132,
            emissive: 0x2a0a12,
            emissiveIntensity: 0.20,
            roughness: 0.64,
            metalness: 0.03,
            side: THREE.DoubleSide,
        }),
        shirtCollarMat: new THREE.MeshLambertMaterial({
            color: 0xeee9dd,
            emissive: 0x58554e,
            emissiveIntensity: 0.15,
        }),
        scarfMat: new THREE.MeshLambertMaterial({
            color: 0xffffff,
            map: createScarfWeaveTexture(),
            emissive: 0x2f1014,
            emissiveIntensity: 0.16,
            side: THREE.DoubleSide,
        }),
        bowCravatMat: new THREE.MeshLambertMaterial({
            color: 0x7b2b36,
            emissive: 0x2c0d12,
            emissiveIntensity: 0.20,
        }),
        collarOuterMat: new THREE.MeshLambertMaterial({
            color: 0x2e323c,
            emissive: 0x101218,
            emissiveIntensity: 0.16,
            side: THREE.DoubleSide,
        }),
        vestFrontMat: new THREE.MeshLambertMaterial({
            color: 0xffffff,
            map: createMerlinVestTexture(),
            emissive: 0x2e1216,
            emissiveIntensity: 0.16,
        }),
        vestSolidMat: new THREE.MeshLambertMaterial({
            color: 0x72323b,
            emissive: 0x2a1014,
            emissiveIntensity: 0.15,
        }),
        coatOliveMat: new THREE.MeshLambertMaterial({
            color: 0x4e4629,
            emissive: 0x1e1a0d,
            emissiveIntensity: 0.16,
            side: THREE.DoubleSide,
        }),
        coatOliveDarkMat: new THREE.MeshLambertMaterial({
            color: 0x3b341e,
            emissive: 0x151208,
            emissiveIntensity: 0.15,
        }),
        coatSkirtMat: new THREE.MeshLambertMaterial({
            color: 0xffffff,
            map: createMerlinCoatSkirtTexture(),
            emissive: 0x1d190c,
            emissiveIntensity: 0.16,
            side: THREE.DoubleSide,
        }),
        capeShoulderMat: new THREE.MeshLambertMaterial({
            color: 0x3c404b,
            emissive: 0x15171d,
            emissiveIntensity: 0.16,
            side: THREE.DoubleSide,
        }),
        capeOuterMat: new THREE.MeshLambertMaterial({
            color: 0xffffff,
            map: createMerlinCapeOuterTexture(),
            emissive: 0x14161c,
            emissiveIntensity: 0.16,
            side: THREE.BackSide,
        }),
        capeInnerMat: new THREE.MeshLambertMaterial({
            color: 0xffffff,
            map: createMerlinCapeInnerTexture(),
            emissive: 0x443e33,
            emissiveIntensity: 0.14,
            side: THREE.FrontSide,
        }),
        brassGoldMat: new THREE.MeshStandardMaterial({
            color: 0xdcb352,
            metalness: 0.74,
            roughness: 0.26,
            emissive: 0x6b5016,
            emissiveIntensity: 0.28,
        }),
        gloveWhiteMat: new THREE.MeshLambertMaterial({
            color: 0xf1efe8,
            emissive: 0x5c5b55,
            emissiveIntensity: 0.16,
        }),
        pantsPlaidMat: new THREE.MeshLambertMaterial({
            color: 0xffffff,
            map: createPlaidPantsTexture(),
            emissive: 0x26292d,
            emissiveIntensity: 0.14,
        }),
        bootLeatherMat: new THREE.MeshLambertMaterial({
            color: 0x3b241a,
            emissive: 0x160c08,
            emissiveIntensity: 0.14,
            flatShading: true,
        }),
        bootCuffMat: new THREE.MeshLambertMaterial({
            color: 0x4a2e21,
            emissive: 0x1c100b,
            emissiveIntensity: 0.14,
            flatShading: true,
        }),
        bootSoleMat: new THREE.MeshLambertMaterial({
            color: 0x1f130d,
            flatShading: true,
        }),
        wandShaftMat: new THREE.MeshStandardMaterial({
            color: 0x251a38,
            metalness: 0.42,
            roughness: 0.30,
            emissive: 0x1a0e30,
            emissiveIntensity: 0.42,
        }),
        wandTipMat: new THREE.MeshStandardMaterial({
            color: 0xf5e2ff,
            emissive: 0xc27cff,
            emissiveIntensity: 1.35,
            roughness: 0.14,
            metalness: 0.20,
        }),
        sparklePointsMat: new THREE.PointsMaterial({
            size: 0.084,
            map: createMerlinSparkTexture(),
            vertexColors: true,
            transparent: true,
            opacity: 0.94,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        }),
    };
}

function getMerlinMaterials(): MerlinMaterialPalette {
    if (!cachedMerlinMaterials) cachedMerlinMaterials = createMerlinMaterials();
    return cachedMerlinMaterials;
}

/**
 * Penutup sisi kepala statis meruncing masuk di bawah rahang (bebas potongan tepi datar dari samping!)
 */
function buildMerlinSideHeadWrapGeo(): THREE.BufferGeometry {
    const thetaStart = Math.PI * 0.22;
    const thetaLength = Math.PI * 1.56;
    const height = 0.205;
    const geo = new THREE.CylinderGeometry(1.0, 1.0, height, 28, 8, true, thetaStart, thetaLength);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const halfH = height * 0.5;

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);

        const tY = THREE.MathUtils.clamp((halfH - y) / height, 0, 1);
        const ang = normalizeAngle(Math.atan2(x, z));
        const ux = Math.sin(ang);
        const uz = Math.cos(ang);
        const backness = Math.max(0, -uz);

        const maxAxis = Math.max(Math.abs(ux), Math.abs(uz)) || 1;
        const bx = ux / maxAxis;
        const bz = uz / maxAxis;
        const cornerRound = 1.0 - 0.13 * (bx * bx * bz * bz);

        const botTaper = tY > 0.62 ? 1.0 - 0.16 * Math.pow((tY - 0.62) / 0.38, 1.4) : 1.0;
        const halfW = 0.136 * botTaper;
        const halfD = 0.132 * (uz < 0 ? 1.0 + 0.04 * tY : botTaper);

        y -= backness * 0.056 * tY;
        pos.setXYZ(i, bx * halfW * cornerRound, y, bz * halfD * cornerRound);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

/**
 * Rambut hitam halus berlayer V dengan lengkungan S-flick khas Merlin Hermes
 */
function buildMerlinCurvedHairGeos() {
    const bangsMain: THREE.BufferGeometry[] = [
        buildSculpted3DRibbonGeo({
            points: [[0.008, 0.096, 0.118], [0.015, 0.048, 0.138], [0.004, 0.004, 0.142], [-0.006, -0.022, 0.138]],
            width: 0.040, thickness: 0.018, outDir: [0.05, 0.18, 0.98], tubularSegments: 10, rootScale: 1.02,
        }),
        buildSculpted3DRibbonGeo({
            points: [[-0.024, 0.096, 0.118], [-0.038, 0.048, 0.136], [-0.056, 0.008, 0.134], [-0.068, -0.018, 0.126]],
            width: 0.052, thickness: 0.020, outDir: [-0.26, 0.18, 0.95], tubularSegments: 10, rootScale: 1.06,
        }),
        buildSculpted3DRibbonGeo({
            points: [[0.032, 0.096, 0.118], [0.050, 0.048, 0.136], [0.068, 0.006, 0.132], [0.080, -0.020, 0.124]],
            width: 0.052, thickness: 0.020, outDir: [0.30, 0.18, 0.94], tubularSegments: 10, rootScale: 1.06,
        }),
        buildSculpted3DRibbonGeo({
            points: [[-0.068, 0.098, 0.106], [-0.094, 0.046, 0.122], [-0.110, -0.014, 0.112], [-0.112, -0.088, 0.096]],
            width: 0.064, thickness: 0.024, outDir: [-0.56, 0.14, 0.82], tubularSegments: 11, rootScale: 1.08,
        }),
        buildSculpted3DRibbonGeo({
            points: [[0.068, 0.098, 0.106], [0.094, 0.046, 0.122], [0.110, -0.014, 0.112], [0.112, -0.088, 0.096]],
            width: 0.064, thickness: 0.024, outDir: [0.56, 0.14, 0.82], tubularSegments: 11, rootScale: 1.08,
        }),
    ];

    const bangsHighlight: THREE.BufferGeometry[] = [
        buildSculpted3DRibbonGeo({
            points: [[-0.008, 0.096, 0.120], [-0.016, 0.050, 0.140], [-0.024, 0.012, 0.140]],
            width: 0.028, thickness: 0.014, outDir: [-0.10, 0.18, 0.98], tubularSegments: 8, rootScale: 1.00,
        }),
        buildSculpted3DRibbonGeo({
            points: [[0.052, 0.094, 0.114], [0.082, 0.044, 0.128], [0.102, -0.012, 0.116], [0.108, -0.064, 0.102]],
            width: 0.046, thickness: 0.020, outDir: [0.52, 0.14, 0.84], tubularSegments: 10, rootScale: 1.04,
        }),
        buildSculpted3DRibbonGeo({
            points: [[-0.052, 0.094, 0.114], [-0.082, 0.044, 0.128], [-0.102, -0.012, 0.116], [-0.108, -0.064, 0.102]],
            width: 0.046, thickness: 0.020, outDir: [-0.52, 0.14, 0.84], tubularSegments: 10, rootScale: 1.04,
        }),
    ];

    const sideMain: THREE.BufferGeometry[] = [];
    const sideHighlight: THREE.BufferGeometry[] = [];

    for (const sgn of [-1, 1]) {
        // Helai bingkai pipi tirus melengkung lembut di tepi rahang lalu flick halus di tepi syal
        sideHighlight.push(
            buildSculpted3DRibbonGeo({
                points: [
                    [sgn * 0.096, 0.094, 0.086],
                    [sgn * 0.124, 0.014, 0.090],
                    [sgn * 0.116, -0.074, 0.084],
                    [sgn * 0.118, -0.148, 0.082],
                    [sgn * 0.144, -0.198, 0.074],
                ],
                width: 0.056, thickness: 0.024, outDir: [sgn * 0.68, 0.08, 0.72], tubularSegments: 13, taperExp: 0.90,
            })
        );

        // Lapisan tengah-samping: memeluk sisi kepala lalu melengkung keluar anggun (signature Merlin S-flick)
        sideMain.push(
            buildSculpted3DRibbonGeo({
                points: [
                    [sgn * 0.120, 0.094, 0.032],
                    [sgn * 0.144, 0.002, 0.020],
                    [sgn * 0.132, -0.098, 0.002],
                    [sgn * 0.168, -0.172, -0.024],
                    [sgn * 0.214, -0.214, -0.054],
                ],
                width: 0.096, thickness: 0.034, outDir: [sgn * 0.94, 0.08, 0.26], tubularSegments: 15, taperExp: 0.84,
            }),
            // Lapisan belakang-samping: menyapu tengkuk lalu mengayun lembut ke belakang-luar di atas bahu jubah
            buildSculpted3DRibbonGeo({
                points: [
                    [sgn * 0.122, 0.094, -0.036],
                    [sgn * 0.148, -0.012, -0.068],
                    [sgn * 0.136, -0.116, -0.090],
                    [sgn * 0.174, -0.198, -0.134],
                    [sgn * 0.204, -0.252, -0.174],
                ],
                width: 0.104, thickness: 0.036, outDir: [sgn * 0.76, 0.08, -0.64], tubularSegments: 15, taperExp: 0.84,
            })
        );
    }

    const backMainSpecs = [
        { x0: -0.112, x1: -0.132, x2: -0.124, xTip: -0.160, yTip: -0.242, zMid: -0.020, zTip: -0.082, w: 0.104 },
        { x0: -0.070, x1: -0.082, x2: -0.074, xTip: -0.098, yTip: -0.288, zMid: -0.028, zTip: -0.100, w: 0.108 },
        { x0: -0.026, x1: -0.030, x2: -0.024, xTip: -0.036, yTip: -0.332, zMid: -0.032, zTip: -0.114, w: 0.112 },
        { x0: 0.026, x1: 0.030, x2: 0.024, xTip: 0.036, yTip: -0.332, zMid: -0.032, zTip: -0.114, w: 0.112 },
        { x0: 0.070, x1: 0.082, x2: 0.074, xTip: 0.098, yTip: -0.288, zMid: -0.028, zTip: -0.100, w: 0.108 },
        { x0: 0.112, x1: 0.132, x2: 0.124, xTip: 0.160, yTip: -0.242, zMid: -0.020, zTip: -0.082, w: 0.104 },
    ];

    const backMainParts = backMainSpecs.map((s) =>
        buildSculpted3DRibbonGeo({
            points: [
                [s.x0, 0.088, -0.006],
                [s.x1, -0.018, s.zMid],
                [s.x2, -0.124, s.zMid - 0.010],
                [s.xTip * 0.90, s.yTip + 0.056, s.zTip + 0.028],
                [s.xTip, s.yTip, s.zTip],
            ],
            width: s.w, thickness: 0.032, outDir: [s.x0 * 2.0, 0.10, -1.0], tubularSegments: 14, taperExp: 0.80,
        })
    );

    const backHiSpecs = [
        { x0: -0.090, x1: -0.106, xTip: -0.132, yTip: -0.215, zTip: -0.086, w: 0.082 },
        { x0: -0.046, x1: -0.056, xTip: -0.070, yTip: -0.262, zTip: -0.104, w: 0.086 },
        { x0: 0.000, x1: 0.006, xTip: -0.004, yTip: -0.302, zTip: -0.118, w: 0.090 },
        { x0: 0.046, x1: 0.056, xTip: 0.070, yTip: -0.262, zTip: -0.104, w: 0.086 },
        { x0: 0.090, x1: 0.106, xTip: 0.132, yTip: -0.215, zTip: -0.086, w: 0.082 },
    ];

    const backHiParts = backHiSpecs.map((s) =>
        buildSculpted3DRibbonGeo({
            points: [
                [s.x0, 0.084, -0.014],
                [s.x1, -0.022, -0.032],
                [s.x1 * 0.94, -0.122, -0.044],
                [s.xTip, s.yTip, s.zTip],
            ],
            width: s.w, thickness: 0.022, outDir: [s.x0 * 1.8, 0.12, -1.0], tubularSegments: 13, taperExp: 0.82,
        })
    );

    return {
        bangsMainGeo: mergeParts(bangsMain),
        bangsHighlightGeo: mergeParts(bangsHighlight),
        sideMainGeo: mergeParts(sideMain),
        sideHighlightGeo: mergeParts(sideHighlight),
        backMainGeo: mergeParts(backMainParts),
        backHighlightGeo: mergeParts(backHiParts),
    };
}

function buildBellTopHatCrownGeo(): THREE.BufferGeometry {
    const height = 0.305;
    const halfH = height * 0.5;
    const geo = new THREE.CylinderGeometry(0.222, 0.194, height, 24, 8, false);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        if (Math.hypot(x, z) < 0.0001) continue;
        const tY = THREE.MathUtils.clamp((halfH - y) / height, 0, 1);
        const waistPull = 1.0 - 0.048 * Math.sin(tY * Math.PI);
        pos.setXYZ(i, x * waistPull, y, z * waistPull * 1.05);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildTopHatBandGeo(): THREE.BufferGeometry {
    const height = 0.064;
    const halfH = height * 0.5;
    const geo = new THREE.CylinderGeometry(0.205, 0.203, height, 28, 3, true);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const tCrown = THREE.MathUtils.clamp(0.95 - ((y + halfH) / height) * 0.21, 0, 1);
        const waistPull = 1.0 - 0.044 * Math.sin(tCrown * Math.PI);
        pos.setXYZ(i, x * waistPull, y, z * waistPull * 1.05);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildCurvedTopHatBrimGeo(): THREE.BufferGeometry {
    const geo = new THREE.CylinderGeometry(0.324, 0.332, 0.024, 28, 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);
        const r = Math.hypot(x, z);
        if (r > 0.192) {
            const t = (r - 0.192) / 0.140;
            const sideCurl = Math.pow(Math.abs(x) / (r || 1), 2) * 0.026 * t * t;
            const frontDip = (z / (r || 1)) * -0.012 * t;
            y += sideCurl + frontDip;
        }
        pos.setXYZ(i, x, y, z * 1.07);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildMerlinHatPlumeGeos() {
    const mainGeo = mergeParts([
        buildSculpted3DRibbonGeo({
            points: [[0.192, 0.048, 0.036], [0.248, 0.145, -0.016], [0.278, 0.192, -0.088], [0.268, 0.148, -0.156]],
            width: 0.084, thickness: 0.024, outDir: [0.76, 0.48, -0.44], tubularSegments: 12, rootScale: 0.44, peakPos: 0.44, taperExp: 0.72, minTipScale: 0.08,
        }),
        buildSculpted3DRibbonGeo({
            points: [[0.194, 0.046, 0.026], [0.256, 0.122, -0.036], [0.290, 0.146, -0.112], [0.280, 0.092, -0.175]],
            width: 0.076, thickness: 0.022, outDir: [0.84, 0.34, -0.42], tubularSegments: 11, rootScale: 0.42, peakPos: 0.42, taperExp: 0.74, minTipScale: 0.08,
        }),
    ]);

    const lightGeo = buildSculpted3DRibbonGeo({
        points: [[0.190, 0.050, 0.040], [0.236, 0.165, -0.008], [0.264, 0.218, -0.076], [0.256, 0.178, -0.142]],
        width: 0.072, thickness: 0.020, outDir: [0.68, 0.56, -0.46], tubularSegments: 11, rootScale: 0.42, peakPos: 0.46, taperExp: 0.72, minTipScale: 0.08,
    });

    const deepGeo = buildSculpted3DRibbonGeo({
        points: [[0.196, 0.044, 0.018], [0.252, 0.098, -0.052], [0.284, 0.104, -0.128], [0.270, 0.044, -0.186]],
        width: 0.070, thickness: 0.020, outDir: [0.82, 0.24, -0.52], tubularSegments: 10, rootScale: 0.42, peakPos: 0.44, taperExp: 0.76, minTipScale: 0.08,
    });

    return { mainGeo, lightGeo, deepGeo };
}

/**
 * Rok mantel dengan transisi super-ellipse (kotak membulat di pinggang -> oval lembut di tepi bawah):
 * menyambung mulus tanpa undakan dengan jaket atas & 100% bebas clipping pelvis abu-abu maupun tepi rompi merah!
 */
function buildMerlinCoatSkirtAndTrimGeos() {
    const gapHalf = 0.44;
    const thetaStart = gapHalf;
    const thetaLength = Math.PI * 2 - gapHalf * 2;
    const height = 0.58;
    const halfH = height * 0.5;
    const geo = new THREE.CylinderGeometry(1.0, 1.0, height, 30, 8, true, thetaStart, thetaLength);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    const evalPoint = (ang: number, tY: number, extra = 0): THREE.Vector3 => {
        const rx = THREE.MathUtils.lerp(0.206, 0.312, Math.pow(tY, 0.92)) + extra;
        const rz = THREE.MathUtils.lerp(0.144, 0.228, Math.pow(tY, 0.92)) + extra;
        const p = THREE.MathUtils.lerp(3.2, 2.0, Math.min(1, tY * 1.4));
        const e = 2.0 / p;
        const s = Math.sin(ang);
        const c = Math.cos(ang);
        return new THREE.Vector3(
            Math.sign(s) * Math.pow(Math.abs(s), e) * rx,
            halfH - tY * height,
            Math.sign(c) * Math.pow(Math.abs(c), e) * rz
        );
    };

    for (let i = 0; i < pos.count; i++) {
        const ang = Math.atan2(pos.getX(i), pos.getZ(i));
        const y = pos.getY(i);
        const tY = THREE.MathUtils.clamp((halfH - y) / height, 0, 1);
        const pt = evalPoint(ang, tY);
        pos.setXYZ(i, pt.x, pt.y, pt.z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    // Lis tepi depan mengikuti kurva super-ellipse & berhenti presisi di tepi rumbai bawah
    const edgeParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
        const ang = side * gapHalf;
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 8; k++) {
            const tY = THREE.MathUtils.lerp(0.04, 0.985, k / 8);
            pts.push(evalPoint(ang, tY, 0.003));
        }
        edgeParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.010, 5, false));
    }

    return {
        skirtWrapGeo: geo,
        frontEdgesGeo: mergeParts(edgeParts),
    };
}

function buildMerlinShoulderCapeletGeo(): THREE.BufferGeometry {
    const gapHalf = 0.70;
    const thetaStart = gapHalf;
    const thetaLength = Math.PI * 2 - gapHalf * 2;
    const height = 0.27;
    const geo = new THREE.CylinderGeometry(1.0, 1.0, height, 28, 6, true, thetaStart, thetaLength);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const halfH = height * 0.5;

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);
        const tY = THREE.MathUtils.clamp((halfH - y) / height, 0, 1);
        const ang = normalizeAngle(Math.atan2(x, z));
        const backness = Math.max(0, -Math.cos(ang));
        const sideness = Math.abs(Math.sin(ang));
        const frontness = Math.max(0, Math.cos(ang));

        const curve = Math.pow(tY, 0.38);
        const rx = THREE.MathUtils.lerp(0.168, 0.376, curve);
        const rz = THREE.MathUtils.lerp(0.148, 0.276, curve);

        const frontSweep = frontness * tY * 0.032;
        y -= (0.048 * backness + 0.026 * sideness) * tY;
        pos.setXYZ(i, Math.sin(ang) * rx, y, Math.cos(ang) * rz - frontSweep);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildMerlinHighCollarGeo(): THREE.BufferGeometry {
    const height = 0.088;
    const halfH = height * 0.5;
    const geo = new THREE.CylinderGeometry(1.0, 1.0, height, 18, 3, true, Math.PI * 0.62, Math.PI * 0.76);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);
        const tY = THREE.MathUtils.clamp((y + halfH) / height, 0, 1);
        const ang = normalizeAngle(Math.atan2(x, z));
        const r = THREE.MathUtils.lerp(0.132, 0.154, tY);
        const backLift = Math.max(0, -Math.cos(ang)) * 0.016 * tY;
        pos.setXYZ(i, Math.sin(ang) * r, y + backLift, Math.cos(ang) * r * 0.90);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildMerlinBackCloakGeo(): THREE.BufferGeometry {
    const height = 1.24;
    const geo = new THREE.PlaneGeometry(0.56, height, 10, 10);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);

        y -= height * 0.5;
        const tY = THREE.MathUtils.clamp(-y / height, 0, 1);

        const widthScale = THREE.MathUtils.lerp(1.0, 1.94, Math.pow(tY, 0.88));
        x *= widthScale;

        const halfW = 0.28 * widthScale || 1;
        const nx = x / halfW;
        const cupZ = -0.128 * (1.0 - nx * nx * 1.25) * (0.45 + 0.55 * tY);
        const slopeBack = -0.105 * tY;
        z = z + cupZ + slopeBack;

        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildSleekBootFootGeo(): THREE.BufferGeometry {
    const geo = new THREE.BoxGeometry(0.178, 0.128, 0.312, 2, 2, 4);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);

        if (z > 0.03) {
            const tToe = THREE.MathUtils.clamp((z - 0.03) / 0.126, 0, 1);
            if (y > -0.02) y -= tToe * tToe * 0.042;
            x *= 1.0 - tToe * 0.14;
        }
        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function createMerlinGeometries() {
    const hairCrownGeo = new THREE.SphereGeometry(0.144, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
    hairCrownGeo.scale(0.98, 0.78, 0.98);

    const hair = buildMerlinCurvedHairGeos();
    const plumes = buildMerlinHatPlumeGeos();
    const coatSkirt = buildMerlinCoatSkirtAndTrimGeos();

    // Panel jaket atas: y = -0.240 sampai +0.222 -> menutup tuntas rompi merah & tidak memotong syal!
    const coatLeftPanelGeo = new THREE.BoxGeometry(0.132, 0.462, 0.264);
    coatLeftPanelGeo.translate(0.134, -0.009, 0.005);
    const coatRightPanelGeo = new THREE.BoxGeometry(0.132, 0.462, 0.264);
    coatRightPanelGeo.translate(-0.134, -0.009, 0.005);
    const coatBackPanelGeo = new THREE.BoxGeometry(0.382, 0.462, 0.068);
    coatBackPanelGeo.translate(0, -0.009, -0.094);

    // Tutup saku menempel tepat di sambungan pinggang jaket -> rok mantel
    const pocketParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
        const flap = new THREE.BoxGeometry(0.088, 0.032, 0.022);
        flap.rotateY(side * 0.36);
        flap.rotateZ(-side * 0.06);
        flap.translate(side * 0.166, -0.226, 0.104);
        pocketParts.push(flap);
    }

    // Pelvis berbentuk silinder pipih membulat (bebas sudut kotak tembus rok mantel!)
    const pelvisPantsGeo = new THREE.BoxGeometry(0.285, 0.145, 0.185);
    pelvisPantsGeo.scale(1.02, 1.0, 0.68);

    const vPointParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
        const tab = new THREE.BoxGeometry(0.066, 0.052, 0.020);
        tab.rotateZ(-side * 0.34);
        tab.translate(side * 0.033, -0.236, 0.118);
        vPointParts.push(tab);
    }

    const lapelParts: THREE.BufferGeometry[] = [];
    const lapelGoldParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
        const lp = new THREE.BoxGeometry(0.042, 0.440, 0.022);
        lp.rotateZ(side * 0.07);
        lp.translate(side * 0.084, -0.008, 0.140);
        lapelParts.push(lp);

        const trim = new THREE.BoxGeometry(0.011, 0.430, 0.014);
        trim.rotateZ(side * 0.07);
        trim.translate(side * 0.065, -0.006, 0.149);
        lapelGoldParts.push(trim);
    }

    const btnParts: THREE.BufferGeometry[] = [];
    for (const rowY of [0.095, 0.015, -0.065, -0.145]) {
        for (const side of [-1, 1]) {
            const b = new THREE.BoxGeometry(0.022, 0.022, 0.018);
            b.translate(side * 0.116, rowY, 0.146);
            btnParts.push(b);
        }
    }

    // Rumbai syal tersampir bersih di depan dada atas (bebas terpotong jaket)
    const scarfFringeParts: THREE.BufferGeometry[] = [];
    for (let i = -4; i <= 4; i++) {
        const fr = new THREE.BoxGeometry(0.014, 0.042, 0.010);
        fr.rotateZ(-i * 0.08);
        fr.translate(i * 0.021, 0.194, 0.152 - Math.abs(i) * 0.006);
        scarfFringeParts.push(fr);
    }

    const bowParts: THREE.BufferGeometry[] = [new THREE.BoxGeometry(0.022, 0.018, 0.016)];
    for (const side of [-1, 1]) {
        const w = new THREE.BoxGeometry(0.042, 0.024, 0.012);
        w.rotateZ(side * 0.16);
        w.translate(side * 0.026, 0, 0);
        bowParts.push(w);
    }

    const buildCuffDiamonds = (side: 1 | -1) => {
        const parts: THREE.BufferGeometry[] = [];
        for (const dy of [-0.140, -0.184]) {
            const d = new THREE.OctahedronGeometry(0.018, 0);
            d.scale(0.45, 1.30, 1.0);
            d.translate(side * 0.082, dy, 0.0);
            parts.push(d);
        }
        return mergeParts(parts);
    };

    return {
        headGeo: createMerlinSculptedHeadGeo(),
        neckGeo: new THREE.CylinderGeometry(0.052, 0.068, 0.145, 12),
        hairCrownGeo,
        hairSideHeadWrapGeo: buildMerlinSideHeadWrapGeo(),
        hairBangsMainGeo: hair.bangsMainGeo,
        hairBangsHighlightGeo: hair.bangsHighlightGeo,
        hairSideMainGeo: hair.sideMainGeo,
        hairSideHighlightGeo: hair.sideHighlightGeo,
        hairBackMainGeo: hair.backMainGeo,
        hairBackHighlightGeo: hair.backHighlightGeo,
        hatCrownGeo: buildBellTopHatCrownGeo(),
        hatBandGeo: buildTopHatBandGeo(),
        hatBrimGeo: buildCurvedTopHatBrimGeo(),
        hatPlumeMainGeo: plumes.mainGeo,
        hatPlumeLightGeo: plumes.lightGeo,
        hatPlumeDeepGeo: plumes.deepGeo,
        shirtCollarRingGeo: new THREE.CylinderGeometry(0.068, 0.082, 0.056, 14),
        highCollarGeo: buildMerlinHighCollarGeo(),
        scarfMainRingGeo: new THREE.TorusGeometry(0.130, 0.024, 8, 20),
        scarfLowerFoldGeo: new THREE.TorusGeometry(0.144, 0.022, 8, 20),
        scarfFringesGeo: mergeParts(scarfFringeParts),
        bowCravatGeo: mergeParts(bowParts),
        // Rompi tinggi 0.448 (y: -0.224 sampai +0.224) -> selalu tertutup rapi oleh tepi bawah jaket (-0.240)
        torsoVestGeo: new THREE.BoxGeometry(0.360, 0.448, 0.236),
        vestVPointGeo: mergeParts(vPointParts),
        pelvisPantsGeo,
        coatLeftPanelGeo,
        coatRightPanelGeo,
        coatBackPanelGeo,
        coatPocketFlapsGeo: mergeParts(pocketParts),
        coatLapelsGeo: mergeParts(lapelParts),
        coatLapelGoldTrimGeo: mergeParts(lapelGoldParts),
        coatButtonsGeo: mergeParts(btnParts),
        coatSkirtWrapGeo: coatSkirt.skirtWrapGeo,
        coatFrontHemEdgesGeo: coatSkirt.frontEdgesGeo,
        capeShoulderGeo: buildMerlinShoulderCapeletGeo(),
        capeBackCloakGeo: buildMerlinBackCloakGeo(),
        shoulderCapGeo: new THREE.SphereGeometry(0.062, 10, 8),
        armUpperGeo: createTaperedLimbGeo({
            length: 0.23, radiusTop: 0.068, radiusMid: 0.074, radiusBot: 0.078, midFraction: 0.5, segments: 10,
        }),
        armForearmGeo: createTaperedLimbGeo({
            length: 0.23, radiusTop: 0.078, radiusMid: 0.082, radiusBot: 0.088, midFraction: 0.55, segments: 10,
        }),
        cuffGoldDiamondLeftGeo: buildCuffDiamonds(1),
        cuffGoldDiamondRightGeo: buildCuffDiamonds(-1),
        gloveHandGeo: new THREE.BoxGeometry(0.092, 0.094, 0.092),
        thighPantsGeo: createTaperedLimbGeo({
            length: 0.44, radiusTop: 0.094, radiusMid: 0.092, radiusBot: 0.088, midFraction: 0.5, segments: 8,
        }),
        shinPantsGeo: createTaperedLimbGeo({
            length: 0.15, radiusTop: 0.088, radiusMid: 0.087, radiusBot: 0.086, midFraction: 0.5, segments: 8,
        }),
        bootShaftGeo: createTaperedLimbGeo({
            length: 0.27, radiusTop: 0.104, radiusMid: 0.098, radiusBot: 0.092, midFraction: 0.45, segments: 8,
        }),
        bootCuffGeo: new THREE.CylinderGeometry(0.112, 0.104, 0.068, 8),
        bootFootGeo: buildSleekBootFootGeo(),
        bootSoleGeo: new THREE.BoxGeometry(0.188, 0.052, 0.326),
    };
}

function getMerlinGeometries(): MerlinGeometryPalette {
    if (!cachedMerlinGeometries) cachedMerlinGeometries = createMerlinGeometries();
    return cachedMerlinGeometries;
}

function buildMerlinWandSparkles(mats: MerlinMaterialPalette): THREE.Points {
    const count = 20;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const baseOffsets = new Float32Array(count * 4);

    const gold = new THREE.Color(0xffe99c);
    const violet = new THREE.Color(0xce88ff);
    const starWhite = new THREE.Color(0xfff9ff);

    for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const radius = 0.050 + (i % 4) * 0.038;
        const bx = Math.cos(angle) * radius;
        const by = 0.42 + ((i % 5) - 2) * 0.048;
        const bz = Math.sin(angle) * radius;

        positions.set([bx, by, bz], i * 3);
        baseOffsets.set([bx, by, bz, i * 0.62], i * 4);
        const col = i % 3 === 0 ? gold : i % 3 === 1 ? violet : starWhite;
        colors.set([col.r, col.g, col.b], i * 3);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const points = new THREE.Points(geo, mats.sparklePointsMat);
    points.name = 'MerlinWandSparkles';
    points.frustumCulled = false;
    points.userData.baseOffsets = baseOffsets;
    points.userData.sparkCount = count;
    return points;
}

function buildMerlinSignatureWand(mats: MerlinMaterialPalette): {
    root: THREE.Group;
    sparkles: THREE.Points;
} {
    const root = new THREE.Group();
    root.name = 'SkinSignatureWeapon_merlin_staff';

    const wandPoseGroup = new THREE.Group();
    wandPoseGroup.name = 'MerlinWandDiagonalPivot';
    wandPoseGroup.rotation.set(0.98, 0.04, 0.56);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.016, 0.44, 8), mats.wandShaftMat);
    shaft.position.y = 0.19;
    const gripRing = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.024, 8), mats.brassGoldMat);
    gripRing.position.y = 0.025;
    const tipCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.013, 0.026, 8), mats.brassGoldMat);
    tipCollar.position.y = 0.40;

    const tipCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), mats.wandTipMat);
    tipCrystal.scale.set(0.95, 1.25, 0.95);
    tipCrystal.position.y = 0.435;
    tipCrystal.userData.spinSpeed = 2.4;
    tipCrystal.userData.pulseEmissive = true;
    tipCrystal.userData.baseEmissive = 1.35;

    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), mats.brassGoldMat);
    pommel.position.y = -0.04;

    const sparkles = buildMerlinWandSparkles(mats);
    wandPoseGroup.add(shaft, gripRing, tipCollar, tipCrystal, pommel, sparkles);
    root.add(wandPoseGroup);
    disableMeshShadows(root);
    return { root, sparkles };
}

export function buildMerlinDetailedSkinModel(tier: number = 1): PlayerMeshObjects {
    const group = new THREE.Group();
    group.name = 'MerlinSkinRoot';
    const charClass: CharacterClass = 'mage';
    const mats = getMerlinMaterials();
    const geos = getMerlinGeometries();

    // 1. Torso Rompi Wajik + Mantel Zaitun Gelap Bebas Clipping + Syal Rumbai + Dasi Kupu-Kupu
    const vestSlotMats = [
        mats.vestSolidMat,
        mats.vestSolidMat,
        mats.vestSolidMat,
        mats.vestSolidMat,
        mats.vestFrontMat,
        mats.vestSolidMat,
    ];
    const body = new THREE.Mesh(geos.torsoVestGeo, vestSlotMats);
    body.name = 'MerlinCoatBody';
    body.position.set(0, 1.28, 0);
    body.userData.basePos = new THREE.Vector3(0, 1.28, 0);
    body.userData.defaultPos = body.userData.basePos.clone();
    body.castShadow = true;
    group.add(body);

    const pelvisPants = new THREE.Mesh(geos.pelvisPantsGeo, mats.pantsPlaidMat);
    pelvisPants.position.set(0, -0.28, 0);

    const coatLeft = new THREE.Mesh(geos.coatLeftPanelGeo, mats.coatOliveMat);
    const coatRight = new THREE.Mesh(geos.coatRightPanelGeo, mats.coatOliveMat);
    coatLeft.castShadow = true;
    coatRight.castShadow = true;

    const coatSkirtWrap = new THREE.Mesh(geos.coatSkirtWrapGeo, mats.coatSkirtMat);
    coatSkirtWrap.position.set(0, -0.49, 0);
    coatSkirtWrap.castShadow = true;

    const coatFrontEdges = new THREE.Mesh(geos.coatFrontHemEdgesGeo, mats.coatOliveDarkMat);
    coatFrontEdges.position.set(0, -0.49, 0);

    const capeShoulder = new THREE.Mesh(geos.capeShoulderGeo, mats.capeShoulderMat);
    capeShoulder.position.set(0, 0.168, -0.008);
    capeShoulder.castShadow = true;

    const highCollarOuter = new THREE.Mesh(geos.highCollarGeo, mats.collarOuterMat);
    highCollarOuter.position.set(0, 0.258, -0.006);

    const shirtCollarRing = new THREE.Mesh(geos.shirtCollarRingGeo, mats.shirtCollarMat);
    shirtCollarRing.position.set(0, 0.280, 0.002);

    // Syal tersampir utuh di atas garis jaket (y = 0.226 & 0.248) -> tidak lagi terpotong kain jaket!
    const scarfLowerFold = new THREE.Mesh(geos.scarfLowerFoldGeo, mats.scarfMat);
    scarfLowerFold.rotation.x = Math.PI * 0.5;
    scarfLowerFold.position.set(0, 0.224, 0.016);
    scarfLowerFold.scale.set(1.06, 0.98, 0.94);

    const scarfMainRing = new THREE.Mesh(geos.scarfMainRingGeo, mats.scarfMat);
    scarfMainRing.rotation.x = Math.PI * 0.5;
    scarfMainRing.position.set(0, 0.248, 0.012);
    scarfMainRing.scale.set(1.02, 0.96, 0.90);

    const bowCravat = new THREE.Mesh(geos.bowCravatGeo, mats.bowCravatMat);
    bowCravat.position.set(0, 0.284, 0.084);

    body.add(
        new THREE.Mesh(geos.vestVPointGeo, mats.vestSolidMat),
        pelvisPants,
        coatLeft,
        coatRight,
        new THREE.Mesh(geos.coatBackPanelGeo, mats.coatOliveMat),
        new THREE.Mesh(geos.coatPocketFlapsGeo, mats.coatOliveDarkMat),
        new THREE.Mesh(geos.coatLapelsGeo, mats.coatOliveDarkMat),
        new THREE.Mesh(geos.coatLapelGoldTrimGeo, mats.brassGoldMat),
        new THREE.Mesh(geos.coatButtonsGeo, mats.brassGoldMat),
        coatSkirtWrap,
        coatFrontEdges,
        capeShoulder,
        highCollarOuter,
        shirtCollarRing,
        scarfLowerFold,
        scarfMainRing,
        new THREE.Mesh(geos.scarfFringesGeo, mats.scarfMat),
        bowCravat
    );

    // 2. Jubah Belakang 2 Sisi (Luar: Arang-Kelabu | Dalam: Krem-Gading Bergigi Burgundy)
    const cape = new THREE.Mesh(geos.capeBackCloakGeo, mats.capeOuterMat);
    cape.name = 'MerlinCloak';
    cape.position.set(0, 1.48, -0.095);
    cape.rotation.x = 0.02;
    cape.castShadow = true;
    const capeInnerLining = new THREE.Mesh(geos.capeBackCloakGeo, mats.capeInnerMat);
    capeInnerLining.position.z = 0.004;
    cape.add(capeInnerLining);
    group.add(cape);

    // 3. Head Group (Wajah Tirus Aristokrat + Rambut Hitam S-Flick + Topi Silinder Presisi)
    const headGroup = new THREE.Group();
    headGroup.name = 'MerlinHeadGroup';
    headGroup.position.set(0, 1.740, 0);
    headGroup.userData.basePos = new THREE.Vector3(0, 1.740, 0);
    headGroup.userData.defaultPos = headGroup.userData.basePos.clone();

    const headMesh = new THREE.Mesh(geos.headGeo, mats.headSlotMaterials);
    headMesh.name = 'MerlinHead';
    const neckMesh = new THREE.Mesh(geos.neckGeo, mats.neckSkinMat);
    neckMesh.position.set(0, -0.154, 0);
    disableMeshShadows(headMesh);
    disableMeshShadows(neckMesh);
    headGroup.add(headMesh, neckMesh);

    const hairCrown = new THREE.Mesh(geos.hairCrownGeo, mats.hairMainMat);
    hairCrown.position.set(0, 0.068, -0.004);
    const hairSideHeadWrap = new THREE.Mesh(geos.hairSideHeadWrapGeo, mats.hairInnerMat);
    hairSideHeadWrap.position.set(0, -0.006, -0.004);
    const hairBangsMain = new THREE.Mesh(geos.hairBangsMainGeo, mats.hairMainMat);
    const hairBangsHighlight = new THREE.Mesh(geos.hairBangsHighlightGeo, mats.hairHighlightMat);
    const hairSideMain = new THREE.Mesh(geos.hairSideMainGeo, mats.hairMainMat);
    const hairSideHighlight = new THREE.Mesh(geos.hairSideHighlightGeo, mats.hairHighlightMat);
    [hairCrown, hairSideHeadWrap, hairBangsMain, hairBangsHighlight, hairSideMain, hairSideHighlight].forEach((m) => {
        disableMeshShadows(m);
        headGroup.add(m);
    });

    const hairGroup = new THREE.Group();
    hairGroup.name = 'MerlinBackHair';
    hairGroup.position.set(0, 0.005, -0.114);
    const hairBackMain = new THREE.Mesh(geos.hairBackMainGeo, mats.hairMainMat);
    const hairBackHighlight = new THREE.Mesh(geos.hairBackHighlightGeo, mats.hairHighlightMat);
    disableMeshShadows(hairBackMain);
    disableMeshShadows(hairBackHighlight);
    hairGroup.add(hairBackMain, hairBackHighlight);
    headGroup.add(hairGroup);

    const hatGroup = new THREE.Group();
    hatGroup.name = 'MerlinTopHat';
    hatGroup.position.set(0, 0.082, -0.006);
    hatGroup.rotation.set(-0.024, 0, 0.018);

    const hatCrown = new THREE.Mesh(geos.hatCrownGeo, mats.hatCrownMat);
    hatCrown.position.y = 0.158;
    const hatBand = new THREE.Mesh(geos.hatBandGeo, mats.hatBandMat);
    hatBand.position.y = 0.042;
    const hatBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.038, 0.036), mats.brassGoldMat);
    hatBuckle.position.set(0.200, 0.042, 0.038);

    hatGroup.add(
        new THREE.Mesh(geos.hatBrimGeo, mats.hatBrimMat),
        hatCrown,
        hatBand,
        hatBuckle,
        new THREE.Mesh(geos.hatPlumeMainGeo, mats.featherMainMat),
        new THREE.Mesh(geos.hatPlumeLightGeo, mats.featherLightMat),
        new THREE.Mesh(geos.hatPlumeDeepGeo, mats.featherDeepMat)
    );
    disableMeshShadows(hatGroup);
    headGroup.add(hatGroup);
    group.add(headGroup);

    // 4. Lengan Mantel Zaitun Gelap + Sarung Tangan Putih
    const buildMerlinArm = (isLeft: boolean) => {
        const sign = isLeft ? 1 : -1;
        const armX = 0.246 * sign;
        const arm = new THREE.Group();
        arm.name = isLeft ? 'MerlinLeftArm' : 'MerlinRightArm';
        arm.position.set(armX, 1.430, 0.004);
        arm.rotation.z = isLeft ? 0.10 : -0.18;
        arm.rotation.x = isLeft ? 0.0 : -0.14;
        arm.userData.basePos = new THREE.Vector3(armX, 1.430, 0.004);
        arm.userData.defaultPos = arm.userData.basePos.clone();

        const shoulderCap = new THREE.Mesh(geos.shoulderCapGeo, mats.capeShoulderMat);
        shoulderCap.position.set(-0.014 * sign, -0.008, 0);
        const upperSleeve = new THREE.Mesh(geos.armUpperGeo, mats.coatOliveMat);
        upperSleeve.castShadow = true;
        arm.add(shoulderCap, upperSleeve);

        const forearm = new THREE.Group();
        forearm.position.set(0, -0.226, 0);
        forearm.rotation.x = isLeft ? -0.12 : -0.46;
        const lowerSleeve = new THREE.Mesh(geos.armForearmGeo, mats.coatOliveMat);
        lowerSleeve.castShadow = true;
        const cuffDiamonds = new THREE.Mesh(
            isLeft ? geos.cuffGoldDiamondLeftGeo : geos.cuffGoldDiamondRightGeo,
            mats.brassGoldMat
        );
        forearm.add(lowerSleeve, cuffDiamonds);

        const hand = new THREE.Group();
        hand.position.set(0, -0.240, 0.006);
        const gloveMesh = new THREE.Mesh(geos.gloveHandGeo, mats.gloveWhiteMat);
        gloveMesh.position.set(0, -0.036, 0.010);
        disableMeshShadows(gloveMesh);
        hand.add(gloveMesh);

        forearm.add(hand);
        arm.add(forearm);
        group.add(arm);
        return { arm, forearm, hand };
    };

    const { arm: rightArm, hand: rightHand } = buildMerlinArm(false);
    const { arm: leftArm, forearm: leftForearm, hand: leftHand } = buildMerlinArm(true);

    const defaultStaff = createWeaponMesh('mage_scholar_wood', tier >= 3 ? 3 : 0);
    const weapon = new THREE.Group();
    weapon.name = 'MageStaff';
    weapon.add(defaultStaff);
    weapon.position.set(-0.065, 0.0, 0.095);
    weapon.rotation.set(0.32, 0.08, 0.22);
    weapon.userData.defaultRotZ = 0.22;
    weapon.visible = false;
    rightHand.add(weapon);

    const orbMesh = (defaultStaff.getObjectByName('StaffFloatingCrystal') as THREE.Mesh) || undefined;
    const orbRing = (defaultStaff.getObjectByName('StaffFloatingRuneRing') as THREE.Mesh) || undefined;

    const { root: skinSignatureWeapon, sparkles: skinParticles } = buildMerlinSignatureWand(mats);
    skinSignatureWeapon.position.set(-0.014, -0.044, 0.036);
    skinSignatureWeapon.visible = true;
    rightHand.add(skinSignatureWeapon);

    // 5. Kaki Celana Kotak-Kotak Abu & Sepatu Bot Cokelat Gelap (alas di y = 0.000)
    const buildMerlinLeg = (posX: number, isLeft: boolean): { leg: THREE.Group; knee: THREE.Group } => {
        const leg = new THREE.Group();
        leg.position.set(posX, 0.94, 0);
        const sign = isLeft ? 1 : -1;
        leg.rotation.z = -0.015 * sign;
        leg.rotation.y = 0.025 * sign;

        const thigh = new THREE.Mesh(geos.thighPantsGeo, mats.pantsPlaidMat);
        thigh.castShadow = true;
        leg.add(thigh);

        const kneeGroup = new THREE.Group();
        kneeGroup.position.set(0, -0.44, 0);

        const upperShinPants = new THREE.Mesh(geos.shinPantsGeo, mats.pantsPlaidMat);
        upperShinPants.castShadow = true;
        const bootCuff = new THREE.Mesh(geos.bootCuffGeo, mats.bootCuffMat);
        bootCuff.position.set(0, -0.140, 0);
        const bootShaft = new THREE.Mesh(geos.bootShaftGeo, mats.bootLeatherMat);
        bootShaft.position.set(0, -0.140, 0);
        bootShaft.castShadow = true;
        const bootFoot = new THREE.Mesh(geos.bootFootGeo, mats.bootLeatherMat);
        bootFoot.position.set(0, -0.405, 0.048);
        const sole = new THREE.Mesh(geos.bootSoleGeo, mats.bootSoleMat);
        sole.position.set(0, -0.473, 0.048);
        sole.receiveShadow = true;

        kneeGroup.add(upperShinPants, bootCuff, bootShaft, bootFoot, sole);
        leg.add(kneeGroup);
        group.add(leg);
        return { leg, knee: kneeGroup };
    };

    const leftLegObj = buildMerlinLeg(0.128, true);
    const rightLegObj = buildMerlinLeg(-0.128, false);

    return {
        group,
        leftArm,
        rightArm,
        leftForearm,
        leftHand,
        rightHand,
        leftLeg: leftLegObj.leg,
        rightLeg: rightLegObj.leg,
        leftKnee: leftLegObj.knee,
        rightKnee: rightLegObj.knee,
        weapon,
        skinSignatureWeapon,
        cape,
        body,
        head: headGroup as unknown as THREE.Mesh,
        charClass,
        gender: 'male',
        skinId: 'merlin_mage_male',
        tier,
        hairGroup,
        orbMesh,
        orbRing,
        skinParticles,
    };
}