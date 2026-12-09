import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CharacterClass } from '../../types/game';
import { PlayerMeshObjects } from './models';
import { createWeaponMesh } from './weaponModels';
import {
    createFemaleHourglassTorsoGeo,
    createTaperedLimbGeo,
    disableMeshShadows,
} from './femaleAvatarPrimitives';

type AliaMaterialPalette = ReturnType<typeof createAliaMaterials>;
type AliaGeometryPalette = ReturnType<typeof createAliaGeometries>;

let cachedAliaMaterials: AliaMaterialPalette | null = null;
let cachedAliaGeometries: AliaGeometryPalette | null = null;

function mergeNonIndexedParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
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

function smoothstep01(t: number): number {
    const c = THREE.MathUtils.clamp(t, 0, 1);
    return c * c * (3 - 2 * c);
}

function buildSculpted3DRibbonGeo(opts: {
    points: THREE.Vector3[];
    width: number;
    thickness: number;
    outDir: THREE.Vector3;
    tubularSegments?: number;
    rootScale?: number;
    peakPos?: number;
    taperExp?: number;
    minTipScale?: number;
}): THREE.BufferGeometry {
    const curve = new THREE.CatmullRomCurve3(opts.points, false, 'centripetal', 0.5);
    const rings = opts.tubularSegments ?? 12;
    const radialSegs = 6;
    const rootScale = opts.rootScale ?? 0.86;
    const peakPos = opts.peakPos ?? 0.25;
    const taperExp = opts.taperExp ?? 1.02;
    const minTipScale = opts.minTipScale ?? 0.05;

    const refOut = opts.outDir.clone().normalize();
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
        [0.58, 0.85],
        [-0.58, 0.85],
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

function createAliaSculptedHeadGeo(): THREE.BufferGeometry {
    const hx = 0.130;
    const hy = 0.128;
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

        const xzCorner = 1.0 - 0.155 * (nx * nx * nz * nz);
        x *= xzCorner;
        z *= xzCorner;

        if (ny > 0.28) {
            const tTop = (ny - 0.28) / 0.72;
            const dome = 1.0 - 0.12 * tTop * tTop;
            x *= dome;
            z *= dome;
        }

        if (ny < -0.10) {
            const tJaw = (-0.10 - ny) / 0.90;
            x *= 1.0 - 0.40 * Math.pow(tJaw, 1.42);
            if (nz > 0) {
                const centerW = Math.exp(-Math.pow(nx / 0.50, 2));
                z *= 1.0 - 0.24 * Math.pow(tJaw, 1.55) * (1.0 - 0.36 * centerW);
                y -= 0.005 * Math.pow(tJaw, 1.8) * centerW;
            } else {
                z *= 1.0 - 0.30 * Math.pow(tJaw, 1.35);
            }
            if (ny < -0.72) {
                const tBot = (-0.72 - ny) / 0.28;
                const underPull = 1.0 - 0.16 * tBot * tBot;
                x *= underPull;
                z *= underPull;
            }
        }

        if (nz > 0.55) {
            const fw = (nz - 0.55) / 0.45;
            z += 0.011 * (1.0 - nx * nx * 0.85) * (1.0 - ny * ny * 0.42) * fw;
            const noseX = Math.exp(-Math.pow(nx / 0.13, 2));
            const noseY = Math.exp(-Math.pow((ny + 0.44) / 0.14, 2));
            const bridgeY =
                ny > -0.44 && ny < -0.16 ? Math.exp(-Math.pow(nx / 0.11, 2)) * ((ny + 0.44) / 0.28) * 0.35 : 0;
            z += (0.009 * noseX * noseY + 0.003 * bridgeY) * fw;
        }

        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function createAliaFaceTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#ebc4a6';
    ctx.fillRect(0, 0, 512, 512);

    const browShadow = ctx.createLinearGradient(0, 0, 0, 218);
    browShadow.addColorStop(0, 'rgba(116, 72, 46, 0.24)');
    browShadow.addColorStop(0.60, 'rgba(150, 100, 70, 0.07)');
    browShadow.addColorStop(1, 'rgba(235, 196, 166, 0)');
    ctx.fillStyle = browShadow;
    ctx.fillRect(0, 0, 512, 218);

    const faceGlow = ctx.createRadialGradient(256, 300, 88, 256, 312, 286);
    faceGlow.addColorStop(0, 'rgba(255, 240, 228, 0.28)');
    faceGlow.addColorStop(0.66, 'rgba(235, 196, 166, 0)');
    faceGlow.addColorStop(1, 'rgba(162, 106, 78, 0.30)');
    ctx.fillStyle = faceGlow;
    ctx.fillRect(0, 0, 512, 512);

    const chinBottomShade = ctx.createLinearGradient(0, 462, 0, 512);
    chinBottomShade.addColorStop(0, 'rgba(148, 92, 66, 0)');
    chinBottomShade.addColorStop(1, 'rgba(148, 92, 66, 0.26)');
    ctx.fillStyle = chinBottomShade;
    ctx.fillRect(0, 462, 512, 50);

    const drawBlush = (cx: number, cy: number) => {
        const blush = ctx.createRadialGradient(cx, cy, 4, cx, cy, 56);
        blush.addColorStop(0, 'rgba(242, 134, 136, 0.38)');
        blush.addColorStop(0.55, 'rgba(246, 158, 156, 0.16)');
        blush.addColorStop(1, 'rgba(246, 158, 156, 0)');
        ctx.fillStyle = blush;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 56, 24, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 248, 244, 0.46)';
        ctx.beginPath();
        ctx.ellipse(cx + (cx < 256 ? 12 : -12), cy - 4, 8, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
    };
    drawBlush(118, 366);
    drawBlush(394, 366);

    const drawForsWallEye = (cx: number, isRight: boolean) => {
        const dir = isRight ? 1 : -1;
        const cy = 304;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx - 66 * dir, cy + 7);
        ctx.bezierCurveTo(cx - 34 * dir, cy - 42, cx + 34 * dir, cy - 42, cx + 72 * dir, cy - 3);
        ctx.bezierCurveTo(cx + 50 * dir, cy + 40, cx - 26 * dir, cy + 40, cx - 66 * dir, cy + 7);
        ctx.closePath();

        const scleraGrad = ctx.createLinearGradient(cx, cy - 40, cx, cy + 38);
        scleraGrad.addColorStop(0, '#c2cfe4');
        scleraGrad.addColorStop(0.30, '#ffffff');
        scleraGrad.addColorStop(1, '#f4f8ff');
        ctx.fillStyle = scleraGrad;
        ctx.fill();
        ctx.clip();

        const ix = cx - 2 * dir;
        const iy = cy + 2;
        const irisGrad = ctx.createLinearGradient(ix, iy - 42, ix, iy + 42);
        irisGrad.addColorStop(0, '#081f4d');
        irisGrad.addColorStop(0.30, '#165eb3');
        irisGrad.addColorStop(0.62, '#35b4ee');
        irisGrad.addColorStop(1, '#ccf9ff');
        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        ctx.ellipse(ix, iy, 41, 43, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#091c42';
        ctx.lineWidth = 4.0;
        ctx.beginPath();
        ctx.ellipse(ix, iy, 41, 43, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#06132d';
        ctx.beginPath();
        ctx.ellipse(ix, iy + 1, 16, 18, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(214, 253, 255, 0.92)';
        ctx.beginPath();
        ctx.ellipse(ix, iy + 22, 22, 9.2, 0, 0, Math.PI * 2);
        ctx.fill();

        const lidShade = ctx.createLinearGradient(0, cy - 46, 0, cy + 2);
        lidShade.addColorStop(0, 'rgba(10, 22, 52, 0.42)');
        lidShade.addColorStop(0.55, 'rgba(10, 22, 52, 0.16)');
        lidShade.addColorStop(1, 'rgba(10, 22, 52, 0)');
        ctx.fillStyle = lidShade;
        ctx.fillRect(cx - 80, cy - 48, 160, 50);

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ix - 15.5, iy - 11, 10.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ix + 14, iy + 13, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ix + 11, iy - 15, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = '#29150e';
        ctx.lineWidth = 12.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 66 * dir, cy + 7);
        ctx.bezierCurveTo(cx - 34 * dir, cy - 42, cx + 34 * dir, cy - 42, cx + 74 * dir, cy - 4);
        ctx.stroke();

        ctx.lineWidth = 5.4;
        ctx.beginPath();
        ctx.moveTo(cx + 66 * dir, cy - 4);
        ctx.quadraticCurveTo(cx + 78 * dir, cy - 7, cx + 86 * dir, cy - 13);
        ctx.stroke();
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(cx + 56 * dir, cy - 16);
        ctx.quadraticCurveTo(cx + 68 * dir, cy - 22, cx + 76 * dir, cy - 23);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(90, 54, 46, 0.54)';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.moveTo(cx - 28 * dir, cy + 34);
        ctx.quadraticCurveTo(cx + 12 * dir, cy + 40, cx + 56 * dir, cy + 20);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(130, 80, 58, 0.60)';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.moveTo(cx - 48 * dir, cy - 30);
        ctx.quadraticCurveTo(cx + 4 * dir, cy - 50, cx + 60 * dir, cy - 26);
        ctx.stroke();

        ctx.strokeStyle = '#5a351e';
        ctx.lineWidth = 6.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 50 * dir, cy - 50);
        ctx.quadraticCurveTo(cx + 6 * dir, cy - 64, cx + 62 * dir, cy - 48);
        ctx.stroke();
    };

    drawForsWallEye(148, false);
    drawForsWallEye(364, true);

    ctx.fillStyle = 'rgba(154, 96, 70, 0.42)';
    ctx.beginPath();
    ctx.moveTo(255, 342);
    ctx.lineTo(249, 372);
    ctx.lineTo(258, 374);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 246, 238, 0.58)';
    ctx.beginPath();
    ctx.ellipse(258, 366, 3.4, 5.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(226, 108, 114, 0.54)';
    ctx.beginPath();
    ctx.ellipse(256, 422, 32, 10.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#84343c';
    ctx.lineWidth = 5.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(220, 415);
    ctx.quadraticCurveTo(256, 431, 292, 414);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 240, 242, 0.68)';
    ctx.beginPath();
    ctx.ellipse(256, 427, 13, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

function createStrawTexture(baseHex: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 64, 64);

    for (let y = 0; y < 64; y += 4) {
        ctx.fillStyle = y % 8 === 0 ? 'rgba(142, 108, 48, 0.22)' : 'rgba(255, 245, 210, 0.18)';
        ctx.fillRect(0, y, 64, 2);
    }
    for (let x = 0; x < 64; x += 6) {
        ctx.fillStyle = 'rgba(130, 96, 44, 0.12)';
        ctx.fillRect(x, 0, 2, 64);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    tex.needsUpdate = true;
    return tex;
}

function createBlousePleatTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#efe3ca';
    ctx.fillRect(0, 0, 128, 128);

    for (let x = 6; x < 128; x += 10) {
        ctx.fillStyle = 'rgba(158, 134, 98, 0.34)';
        ctx.fillRect(x, 0, 2, 128);
        ctx.fillStyle = 'rgba(255, 252, 242, 0.52)';
        ctx.fillRect(x + 2, 0, 2, 128);
    }

    ctx.fillStyle = 'rgba(168, 144, 108, 0.28)';
    ctx.fillRect(60, 0, 8, 128);
    for (let y = 20; y <= 112; y += 22) {
        ctx.fillStyle = '#fff9ec';
        ctx.beginPath();
        ctx.arc(64, y, 3.0, 0, Math.PI * 2);
        ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createWovenShawlTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#b64638';
    ctx.fillRect(0, 0, 128, 128);

    for (let y = 0; y < 128; y += 8) {
        for (let x = 0; x < 128; x += 8) {
            const isAlt = ((x + y) / 8) % 2 === 0;
            ctx.fillStyle = isAlt ? 'rgba(232, 124, 106, 0.20)' : 'rgba(116, 36, 26, 0.20)';
            ctx.fillRect(x, y, 6, 6);
        }
    }

    ctx.fillStyle = 'rgba(110, 32, 24, 0.45)';
    ctx.fillRect(0, 108, 128, 6);
    ctx.fillStyle = 'rgba(238, 156, 138, 0.30)';
    ctx.fillRect(0, 116, 128, 4);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 1);
    tex.needsUpdate = true;
    return tex;
}

function createTieredSkirtLaceTexture(baseHex: string, laceHex: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);

    for (let x = 0; x < 128; x += 16) {
        ctx.fillStyle = 'rgba(28, 16, 8, 0.14)';
        ctx.fillRect(x, 0, 4, 106);
        ctx.fillStyle = 'rgba(255, 224, 190, 0.06)';
        ctx.fillRect(x + 4, 0, 4, 106);
    }

    ctx.fillStyle = laceHex;
    ctx.fillRect(0, 104, 128, 5);
    for (let x = 0; x < 128; x += 8) {
        ctx.beginPath();
        ctx.arc(x + 4, 113, 3.2, 0, Math.PI * 2);
        ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(3, 1);
    tex.needsUpdate = true;
    return tex;
}

function createBootLaceTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#483022';
    ctx.fillRect(0, 0, 64, 128);

    ctx.fillStyle = '#2c1c13';
    ctx.fillRect(19, 8, 26, 112);

    ctx.strokeStyle = '#7e583e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, 8);
    ctx.lineTo(18, 120);
    ctx.moveTo(46, 8);
    ctx.lineTo(46, 120);
    ctx.stroke();

    ctx.strokeStyle = '#dfb86e';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
        const yTop = 18 + i * 20;
        const yBot = yTop + 16;
        ctx.beginPath();
        ctx.moveTo(20, yTop);
        ctx.lineTo(44, yBot);
        ctx.moveTo(44, yTop);
        ctx.lineTo(20, yBot);
        ctx.stroke();

        ctx.fillStyle = '#deb54c';
        ctx.fillRect(17, yTop - 2, 4, 4);
        ctx.fillRect(43, yTop - 2, 4, 4);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createGrimoireCoverTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 128, 128);
    grad.addColorStop(0, '#27754a');
    grad.addColorStop(1, '#17482c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    ctx.strokeStyle = '#e0b952';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 108, 108);

    ctx.strokeStyle = '#f3da82';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, 92, 92);

    ctx.strokeStyle = '#ecd16e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(64, 64, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(64, 64, 15, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffeaa0';
    ctx.beginPath();
    ctx.moveTo(64, 34);
    ctx.lineTo(71, 57);
    ctx.lineTo(94, 64);
    ctx.lineTo(71, 71);
    ctx.lineTo(64, 94);
    ctx.lineTo(57, 71);
    ctx.lineTo(34, 64);
    ctx.lineTo(57, 57);
    ctx.closePath();
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

function createSoftSparkTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.35, 'rgba(255, 250, 224, 0.85)');
    grad.addColorStop(1, 'rgba(255, 220, 235, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createAliaMaterials() {
    const skinMat = new THREE.MeshLambertMaterial({
        color: 0xebc4a6,
        emissive: 0xebc4a6,
        emissiveIntensity: 0.09,
    });
    const neckSkinMat = new THREE.MeshLambertMaterial({
        color: 0xd7ac8e,
        emissive: 0xd7ac8e,
        emissiveIntensity: 0.08,
    });

    const faceTex = createAliaFaceTexture();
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
        faceMat,
        headSlotMaterials: [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat] as THREE.Material[],
        strawCrownMat: new THREE.MeshLambertMaterial({
            color: 0xd9be7e,
            map: createStrawTexture('#d9be7e'),
            emissive: 0x6b5832,
            emissiveIntensity: 0.16,
        }),
        strawBrimTopMat: new THREE.MeshLambertMaterial({
            color: 0xe4cb8f,
            map: createStrawTexture('#e4cb8f'),
            emissive: 0x705e36,
            emissiveIntensity: 0.16,
        }),
        strawBrimUnderMat: new THREE.MeshLambertMaterial({
            color: 0xc0a364,
            emissive: 0x524224,
            emissiveIntensity: 0.14,
            flatShading: true,
        }),
        blackRibbonMat: new THREE.MeshLambertMaterial({
            color: 0x221e1f,
            flatShading: true,
            side: THREE.DoubleSide,
        }),
        hairBaseMat: new THREE.MeshStandardMaterial({
            color: 0x784c2e,
            emissive: 0x331d0f,
            emissiveIntensity: 0.22,
            roughness: 0.68,
            metalness: 0.04,
            side: THREE.DoubleSide,
        }),
        hairHighlightMat: new THREE.MeshStandardMaterial({
            color: 0x895a38,
            emissive: 0x3b2312,
            emissiveIntensity: 0.22,
            roughness: 0.64,
            metalness: 0.05,
            side: THREE.DoubleSide,
        }),
        hairInnerMat: new THREE.MeshStandardMaterial({
            color: 0x643e24,
            emissive: 0x28160a,
            emissiveIntensity: 0.20,
            roughness: 0.74,
            metalness: 0.03,
            side: THREE.DoubleSide,
        }),
        blouseCreamMat: new THREE.MeshLambertMaterial({
            color: 0xefe3ca,
            emissive: 0x5d5344,
            emissiveIntensity: 0.16,
        }),
        blousePleatMat: new THREE.MeshLambertMaterial({
            color: 0xffffff,
            map: createBlousePleatTexture(),
            emissive: 0x5d5344,
            emissiveIntensity: 0.16,
        }),
        shawlRedMat: new THREE.MeshLambertMaterial({
            color: 0xffffff,
            map: createWovenShawlTexture(),
            emissive: 0x4d1b15,
            emissiveIntensity: 0.18,
            side: THREE.DoubleSide,
        }),
        shawlFringeMat: new THREE.MeshLambertMaterial({
            color: 0x8a2f24,
            emissive: 0x3b120d,
            emissiveIntensity: 0.16,
            flatShading: true,
            side: THREE.DoubleSide,
        }),
        backRibbonMat: new THREE.MeshLambertMaterial({
            color: 0x3a251c,
            emissive: 0x1a100c,
            emissiveIntensity: 0.14,
            side: THREE.DoubleSide,
        }),
        corsetDarkMat: new THREE.MeshLambertMaterial({
            color: 0x513523,
            emissive: 0x26170e,
            emissiveIntensity: 0.16,
        }),
        brassGoldMat: new THREE.MeshStandardMaterial({
            color: 0xe0b84f,
            metalness: 0.72,
            roughness: 0.26,
            emissive: 0x785c18,
            emissiveIntensity: 0.28,
            flatShading: true,
        }),
        skirtUpperMat: new THREE.MeshLambertMaterial({
            color: 0xffffff,
            map: createTieredSkirtLaceTexture('#755134', 'rgba(232, 212, 178, 0.42)'),
            emissive: 0x332012,
            emissiveIntensity: 0.16,
            side: THREE.DoubleSide,
        }),
        skirtLowerMat: new THREE.MeshLambertMaterial({
            color: 0xffffff,
            map: createTieredSkirtLaceTexture('#5d3d25', 'rgba(232, 212, 178, 0.48)'),
            emissive: 0x26170d,
            emissiveIntensity: 0.16,
            side: THREE.DoubleSide,
        }),
        petticoatIvoryMat: new THREE.MeshLambertMaterial({
            color: 0xf2e4c4,
            emissive: 0x625845,
            emissiveIntensity: 0.16,
            side: THREE.DoubleSide,
        }),
        bootLeatherMat: new THREE.MeshLambertMaterial({
            color: 0x483022,
            emissive: 0x1d110b,
            emissiveIntensity: 0.14,
            flatShading: true,
        }),
        bootLaceFrontMat: new THREE.MeshLambertMaterial({
            color: 0xffffff,
            map: createBootLaceTexture(),
            emissive: 0x1d110b,
            emissiveIntensity: 0.14,
        }),
        bootSoleMat: new THREE.MeshLambertMaterial({
            color: 0x2c1c13,
            flatShading: true,
        }),
        grimoireEmeraldMat: new THREE.MeshLambertMaterial({
            color: 0xffffff,
            map: createGrimoireCoverTexture(),
            emissive: 0x133e24,
            emissiveIntensity: 0.36,
        }),
        grimoireSpineMat: new THREE.MeshLambertMaterial({
            color: 0x144228,
            emissive: 0x0b2617,
            emissiveIntensity: 0.22,
            flatShading: true,
        }),
        grimoirePagesMat: new THREE.MeshLambertMaterial({
            color: 0xf0e4cc,
            emissive: 0x4d4636,
            emissiveIntensity: 0.18,
            flatShading: true,
        }),
        sparklePointsMat: new THREE.PointsMaterial({
            size: 0.095,
            map: createSoftSparkTexture(),
            vertexColors: true,
            transparent: true,
            opacity: 0.94,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        }),
    };
}

function getAliaMaterials(): AliaMaterialPalette {
    if (!cachedAliaMaterials) cachedAliaMaterials = createAliaMaterials();
    return cachedAliaMaterials;
}

const ALIA_HEAD_WORLD_Y = 1.706;
const ALIA_SHAWL_MESH_WORLD_Y = 1.30 + 0.072;
const SHAWL_TOP_HEAD_Y = ALIA_SHAWL_MESH_WORLD_Y + 0.12 - ALIA_HEAD_WORLD_Y;
const HEAD_ENV_PAD = 0.005;

const HAIR_DRAPE_ENV_KEYS: number[][] = [
    [0.136, 0.000, 0.000, 2.5],
    [0.122, 0.090, 0.084, 2.5],
    [0.084, 0.136, 0.128, 2.4],
    [0.036, 0.148, 0.138, 2.3],
    [-0.030, 0.150, 0.138, 2.2],
    [-0.120, 0.152, 0.136, 2.1],
    [SHAWL_TOP_HEAD_Y, 0.156, 0.132, 2.0],
];

const HAIR_PIVOT_Y = -0.09;
const HAIR_PIVOT_Z = -0.12;
const HAIR_REST_TILT = 0.03;

function sampleDescendingKeys(keys: number[][], y: number): number[] {
    if (y >= keys[0][0]) return keys[0].slice(1);
    const last = keys[keys.length - 1];
    if (y <= last[0]) return last.slice(1);
    for (let i = 0; i < keys.length - 1; i++) {
        const a = keys[i];
        const b = keys[i + 1];
        if (y <= a[0] && y >= b[0]) {
            const t = smoothstep01((a[0] - y) / (a[0] - b[0]));
            return a.slice(1).map((v, k) => THREE.MathUtils.lerp(v, b[k + 1], t));
        }
    }
    return last.slice(1);
}

function shawlRadiiAt(theta: number, y: number): { rx: number; rz: number } {
    const yM = y + ALIA_HEAD_WORLD_Y - ALIA_SHAWL_MESH_WORLD_Y;
    const dist = Math.abs(normalizeAngle(theta));
    const vFactor = Math.max(0, 1.0 - dist / (Math.PI * 0.60));
    const drop = 0.245 * vFactor;
    const tY = THREE.MathUtils.clamp((0.12 - yM) / (0.24 + drop), 0, 1);
    const drapeCurve = Math.pow(tY, 0.44);
    const sideFlare = 1.0 + Math.abs(Math.sin(theta)) * 0.14 * Math.sin(tY * Math.PI * 0.76);
    return {
        rx: THREE.MathUtils.lerp(0.156, 0.326, drapeCurve) * sideFlare,
        rz: THREE.MathUtils.lerp(0.132, 0.278, drapeCurve),
    };
}

function aliaHairEnvelope(theta: number, y: number, margin: number, out: THREE.Vector3): THREE.Vector3 {
    let rx: number;
    let rz: number;
    let p: number;
    if (y >= SHAWL_TOP_HEAD_Y) {
        const k = sampleDescendingKeys(HAIR_DRAPE_ENV_KEYS, y);
        rx = k[0] + HEAD_ENV_PAD;
        rz = k[1] + HEAD_ENV_PAD;
        p = k[2];
    } else {
        const sh = shawlRadiiAt(theta, y);
        rx = sh.rx + HEAD_ENV_PAD;
        rz = sh.rz + HEAD_ENV_PAD;
        p = 2.0;
    }
    rx += margin;
    rz += margin;
    const e = 2.0 / p;
    const s = Math.sin(theta);
    const c = Math.cos(theta);
    out.set(
        Math.sign(s) * Math.pow(Math.abs(s), e) * rx,
        y,
        -Math.sign(c) * Math.pow(Math.abs(c), e) * rz
    );
    return out;
}

function buildEnvelope3DStrandGeo(opts: {
    thetaStart: number;
    thetaEnd: number;
    yStart: number;
    yEnd: number;
    width: number;
    thickness: number;
    margin: number;
    waveThetaAmp?: number;
    waveThetaFreq?: number;
    waveOutAmp?: number;
    tipLift?: number;
    samples?: number;
    tubularSegments?: number;
    rootScale?: number;
    peakPos?: number;
    taperExp?: number;
    minTipScale?: number;
}): THREE.BufferGeometry {
    const samples = opts.samples ?? 7;
    const pts: THREE.Vector3[] = [];
    const waveThetaAmp = opts.waveThetaAmp ?? 0;
    const waveThetaFreq = opts.waveThetaFreq ?? 1.8;
    const waveOutAmp = opts.waveOutAmp ?? 0;
    const tipLift = opts.tipLift ?? 0.008;

    for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const y = THREE.MathUtils.lerp(opts.yStart, opts.yEnd, u);
        const theta =
            THREE.MathUtils.lerp(opts.thetaStart, opts.thetaEnd, smoothstep01(u)) +
            waveThetaAmp * Math.sin(u * Math.PI * waveThetaFreq) * u;
        const m = opts.margin + tipLift * u * u + waveOutAmp * Math.sin(u * Math.PI * 2.2) * u;
        pts.push(aliaHairEnvelope(theta, y, m, new THREE.Vector3()));
    }

    const midTheta = (opts.thetaStart + opts.thetaEnd) * 0.5;
    const outDir = new THREE.Vector3(Math.sin(midTheta), 0.14, -Math.cos(midTheta)).normalize();

    return buildSculpted3DRibbonGeo({
        points: pts,
        width: opts.width,
        thickness: opts.thickness,
        outDir,
        tubularSegments: opts.tubularSegments ?? 12,
        rootScale: opts.rootScale ?? 0.88,
        peakPos: opts.peakPos ?? 0.28,
        taperExp: opts.taperExp ?? 0.82,
        minTipScale: opts.minTipScale ?? 0.08,
    });
}

function bakeIntoHairPivot(geo: THREE.BufferGeometry): THREE.BufferGeometry {
    geo.translate(0, -HAIR_PIVOT_Y, -HAIR_PIVOT_Z);
    geo.rotateX(-HAIR_REST_TILT);
    geo.computeVertexNormals();
    return geo;
}

/**
 * Penutup kubah atas + penutup sisi kepala statis (area telinga–pelipis) + tirai dalam belakang:
 * menjamin 0% kulit kepala terbuka saat dilihat dari samping maupun 3/4.
 */
function buildAliaHairBackingGeos(): {
    capGeo: THREE.BufferGeometry;
    sideHeadWrapGeo: THREE.BufferGeometry;
    innerBackCurtainGeo: THREE.BufferGeometry;
} {
    const capGeo = new THREE.SphereGeometry(0.144, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.50);
    capGeo.scale(1.00, 0.78, 0.96);

    // Cangkang rambut sisi kepala statis (melingkar ±2.22 rad menutupi penuh area telinga & pelipis)
    const wrapCols = 24;
    const wrapRows = 10;
    const wPos: number[] = [];
    const wIdx: number[] = [];
    const tmp = new THREE.Vector3();

    for (let c = 0; c <= wrapCols; c++) {
        const s = (c / wrapCols) * 2 - 1; // -1 .. +1
        const absS = Math.abs(s);
        const theta = s * 2.20;
        const yEnd = absS < 0.72
            ? THREE.MathUtils.lerp(-0.185, -0.165, absS / 0.72)
            : THREE.MathUtils.lerp(-0.165, -0.125, (absS - 0.72) / 0.28);

        for (let r = 0; r <= wrapRows; r++) {
            const u = r / wrapRows;
            const y = THREE.MathUtils.lerp(0.082, yEnd, u);
            aliaHairEnvelope(theta, y, 0.004, tmp);
            wPos.push(tmp.x, tmp.y, tmp.z);
        }
    }
    for (let c = 0; c < wrapCols; c++) {
        for (let r = 0; r < wrapRows; r++) {
            const a = c * (wrapRows + 1) + r;
            const b = (c + 1) * (wrapRows + 1) + r;
            wIdx.push(a, b, a + 1, a + 1, b, b + 1);
        }
    }
    const sideHeadWrapGeo = new THREE.BufferGeometry();
    sideHeadWrapGeo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
    sideHeadWrapGeo.setIndex(wIdx);
    sideHeadWrapGeo.computeVertexNormals();

    // Tirai dalam belakang (bergoyang bersama hairGroup)
    const cols = 18;
    const rows = 14;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let c = 0; c <= cols; c++) {
        const s = (c / cols) * 2 - 1;
        const yEnd = -0.47 + 0.060 * s * s;
        for (let r = 0; r <= rows; r++) {
            const u = r / rows;
            const y = THREE.MathUtils.lerp(0.074, yEnd, u);
            const maxTheta = y > -0.15 ? 1.56 : THREE.MathUtils.lerp(1.56, 0.86, smoothstep01((-0.15 - y) / 0.32));
            const theta = s * maxTheta;
            aliaHairEnvelope(theta, y, 0.005, tmp);
            positions.push(tmp.x, tmp.y, tmp.z);
        }
    }
    for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
            const a = c * (rows + 1) + r;
            const b = (c + 1) * (rows + 1) + r;
            indices.push(a, b, a + 1, a + 1, b, b + 1);
        }
    }
    const innerBackCurtainGeo = new THREE.BufferGeometry();
    innerBackCurtainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    innerBackCurtainGeo.setIndex(indices);

    return {
        capGeo,
        sideHeadWrapGeo,
        innerBackCurtainGeo: bakeIntoHairPivot(innerBackCurtainGeo),
    };
}

function buildAliaFrontAndSide3DHair() {
    const bangsMain: THREE.BufferGeometry[] = [];
    const bangsAccent: THREE.BufferGeometry[] = [];
    const sideMain: THREE.BufferGeometry[] = [];
    const sideAccent: THREE.BufferGeometry[] = [];

    const bangSpecs: Array<{ phi: number; drift: number; yEnd: number; w: number; t: number; hi?: boolean }> = [
        { phi: 0.07, drift: 0.04, yEnd: 0.008, w: 0.040, t: 0.018, hi: true },
        { phi: 0.25, drift: 0.06, yEnd: 0.004, w: 0.052, t: 0.022 },
        { phi: 0.46, drift: 0.08, yEnd: 0.004, w: 0.058, t: 0.024, hi: true },
        { phi: 0.70, drift: 0.11, yEnd: -0.042, w: 0.062, t: 0.026 },
        { phi: 0.94, drift: 0.06, yEnd: -0.112, w: 0.066, t: 0.028 },
    ];

    for (const sgn of [-1, 1]) {
        for (const sp of bangSpecs) {
            const g = buildEnvelope3DStrandGeo({
                thetaStart: sgn * (Math.PI - sp.phi),
                thetaEnd: sgn * (Math.PI - sp.phi - sp.drift),
                yStart: 0.074,
                yEnd: sp.yEnd,
                width: sp.w,
                thickness: sp.t,
                margin: sp.hi ? 0.010 : 0.007,
                tipLift: 0.005,
                waveThetaAmp: sgn * 0.016,
                samples: 6,
                tubularSegments: 9,
            });
            if (sp.hi) bangsAccent.push(g);
            else bangsMain.push(g);
        }

        // Helai rambut depan bahu menempel rapat mengikuti kontur rahang -> kerah -> tepi depan selendang
        sideMain.push(
            buildSculpted3DRibbonGeo({
                points: [
                    new THREE.Vector3(sgn * 0.124, 0.072, 0.060),
                    new THREE.Vector3(sgn * 0.136, -0.018, 0.074),
                    new THREE.Vector3(sgn * 0.124, -0.116, 0.080),
                    new THREE.Vector3(sgn * 0.132, -0.214, 0.118),
                    new THREE.Vector3(sgn * 0.146, -0.264, 0.166),
                    new THREE.Vector3(sgn * 0.156, -0.320, 0.186),
                    new THREE.Vector3(sgn * 0.154, -0.392, 0.194),
                ],
                width: 0.068,
                thickness: 0.030,
                outDir: new THREE.Vector3(sgn * 0.62, 0.08, 0.78),
                tubularSegments: 16,
                rootScale: 0.88,
                peakPos: 0.28,
                taperExp: 0.88,
            }),
            // Jembatan pelipis–telinga depan: menutup penuh area sisi kepala lalu menyapu halus ke belakang bahu
            buildEnvelope3DStrandGeo({
                thetaStart: sgn * 1.84,
                thetaEnd: sgn * 1.24,
                yStart: 0.076,
                yEnd: -0.30,
                width: 0.116,
                thickness: 0.034,
                margin: 0.010,
                waveThetaAmp: -sgn * 0.020,
                waveThetaFreq: 1.4,
                tipLift: 0.005,
                samples: 8,
                tubularSegments: 12,
            }),
            // Jembatan belakang telinga menyambung mulus ke tirai punggung
            buildEnvelope3DStrandGeo({
                thetaStart: sgn * 1.46,
                thetaEnd: sgn * 1.02,
                yStart: 0.076,
                yEnd: -0.36,
                width: 0.110,
                thickness: 0.034,
                margin: 0.012,
                waveThetaAmp: -sgn * 0.025,
                waveThetaFreq: 1.4,
                tipLift: 0.005,
                samples: 8,
                tubularSegments: 12,
            })
        );

        // Helai pembingkai pipi dalam merapat lembut ke sisi kerah & blus
        sideAccent.push(
            buildSculpted3DRibbonGeo({
                points: [
                    new THREE.Vector3(sgn * 0.108, 0.066, 0.088),
                    new THREE.Vector3(sgn * 0.124, -0.018, 0.096),
                    new THREE.Vector3(sgn * 0.112, -0.108, 0.090),
                    new THREE.Vector3(sgn * 0.122, -0.208, 0.122),
                    new THREE.Vector3(sgn * 0.136, -0.298, 0.166),
                ],
                width: 0.044,
                thickness: 0.020,
                outDir: new THREE.Vector3(sgn * 0.55, 0.10, 0.82),
                tubularSegments: 13,
                rootScale: 0.84,
                peakPos: 0.25,
                taperExp: 0.90,
            })
        );
    }

    return {
        bangsMainGeo: mergeNonIndexedParts(bangsMain),
        bangsAccentGeo: mergeNonIndexedParts(bangsAccent),
        sideMainGeo: mergeNonIndexedParts(sideMain),
        sideAccentGeo: mergeNonIndexedParts(sideAccent),
    };
}

function buildAliaBack3DWaveLayers(): {
    mainCurtainGeo: THREE.BufferGeometry;
    highlightCurtainGeo: THREE.BufferGeometry;
} {
    const mainParts: THREE.BufferGeometry[] = [];
    const hiParts: THREE.BufferGeometry[] = [];

    const mainSpecs = [
        { t0: -1.08, t1: -0.78, yEnd: -0.49, w: 0.132, wave: -0.040 },
        { t0: -0.74, t1: -0.52, yEnd: -0.53, w: 0.136, wave: 0.042 },
        { t0: -0.37, t1: -0.26, yEnd: -0.56, w: 0.138, wave: -0.038 },
        { t0: 0.00, t1: 0.00, yEnd: -0.57, w: 0.142, wave: 0.035 },
        { t0: 0.37, t1: 0.26, yEnd: -0.56, w: 0.138, wave: -0.038 },
        { t0: 0.74, t1: 0.52, yEnd: -0.53, w: 0.136, wave: 0.042 },
        { t0: 1.08, t1: 0.78, yEnd: -0.49, w: 0.132, wave: -0.040 },
    ];

    for (const sp of mainSpecs) {
        mainParts.push(
            buildEnvelope3DStrandGeo({
                thetaStart: sp.t0,
                thetaEnd: sp.t1,
                yStart: 0.074,
                yEnd: sp.yEnd,
                width: sp.w,
                thickness: 0.034,
                margin: 0.014,
                waveThetaAmp: sp.wave,
                waveThetaFreq: 1.8,
                waveOutAmp: 0.005,
                tipLift: 0.008,
                samples: 9,
                tubularSegments: 14,
                taperExp: 0.68,
                minTipScale: 0.12,
            })
        );
    }

    const hiSpecs = [
        { t0: -0.92, t1: -0.65, yEnd: -0.45, w: 0.106, wave: 0.045 },
        { t0: -0.56, t1: -0.38, yEnd: -0.50, w: 0.110, wave: -0.045 },
        { t0: -0.19, t1: -0.13, yEnd: -0.53, w: 0.112, wave: 0.042 },
        { t0: 0.19, t1: 0.13, yEnd: -0.53, w: 0.112, wave: -0.042 },
        { t0: 0.56, t1: 0.38, yEnd: -0.50, w: 0.110, wave: 0.045 },
        { t0: 0.92, t1: 0.65, yEnd: -0.45, w: 0.106, wave: -0.045 },
    ];

    for (const sp of hiSpecs) {
        hiParts.push(
            buildEnvelope3DStrandGeo({
                thetaStart: sp.t0,
                thetaEnd: sp.t1,
                yStart: 0.072,
                yEnd: sp.yEnd,
                width: sp.w,
                thickness: 0.024,
                margin: 0.022,
                waveThetaAmp: sp.wave,
                waveThetaFreq: 2.0,
                waveOutAmp: 0.006,
                tipLift: 0.010,
                samples: 9,
                tubularSegments: 14,
                taperExp: 0.68,
                minTipScale: 0.12,
            })
        );
    }

    return {
        mainCurtainGeo: bakeIntoHairPivot(mergeNonIndexedParts(mainParts)),
        highlightCurtainGeo: bakeIntoHairPivot(mergeNonIndexedParts(hiParts)),
    };
}

function buildAliaUpperBlouseShellGeo(): THREE.BufferGeometry {
    const height = 0.174;
    const halfH = height * 0.5;
    const geo = new THREE.CylinderGeometry(1.0, 1.0, height, 24, 8, false);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);
        if (Math.hypot(x, z) < 0.0001) continue;

        const ang = Math.atan2(x, z);
        const tY = THREE.MathUtils.clamp((halfH - y) / height, 0, 1);

        let rProf: number;
        if (tY < 0.22) {
            rProf = THREE.MathUtils.lerp(0.118, 0.156, smoothstep01(tY / 0.22));
        } else if (tY < 0.60) {
            rProf = THREE.MathUtils.lerp(0.156, 0.168, smoothstep01((tY - 0.22) / 0.38));
        } else {
            rProf = THREE.MathUtils.lerp(0.168, 0.152, (tY - 0.60) / 0.40);
        }

        const rx = rProf * 1.08;
        let rz = rProf * 0.86;

        const frontness = Math.max(0, Math.cos(ang));
        const bustArc = Math.pow(Math.sin(tY * Math.PI), 1.3);
        rz += 0.018 * Math.pow(frontness, 1.2) * bustArc;

        if (tY > 0.74 && frontness > 0) {
            const et = (tY - 0.74) / 0.26;
            y -= Math.pow(frontness, 2) * 0.014 * et;
        }

        pos.setXYZ(i, Math.sin(ang) * rx, y, Math.cos(ang) * rz);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildSoftBoaterBrimGeo(radius: number, height: number): THREE.BufferGeometry {
    const geo = new THREE.CylinderGeometry(radius, radius, height, 24, 1);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);
        const r = Math.hypot(x, z);
        if (r > 0.21) {
            const t = (r - 0.21) / (radius - 0.21);
            const ang = Math.atan2(x, z);
            y += Math.cos(ang * 2.0) * 0.010 * t + Math.cos(ang) * -0.006 * t;
        }
        pos.setXYZ(i, x, y, z * 1.03);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildForsDrapedShawl() {
    const gapHalfAngle = 0.60;
    const thetaStart = gapHalfAngle;
    const thetaLength = Math.PI * 2 - gapHalfAngle * 2;
    const geo = new THREE.CylinderGeometry(1.0, 1.0, 0.24, 30, 6, true, thetaStart, thetaLength);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    const getHemDropAtAngle = (ang: number): number => {
        const normAng = normalizeAngle(ang);
        const distFromBack = Math.PI - Math.abs(normAng);
        const vFactor = Math.max(0, 1.0 - distFromBack / (Math.PI * 0.60));
        const frontTip = Math.max(0, 1.0 - Math.abs(Math.abs(normAng) - gapHalfAngle) / 0.45) * 0.036;
        return 0.245 * vFactor + frontTip;
    };

    for (let i = 0; i < pos.count; i++) {
        const ang = normalizeAngle(Math.atan2(pos.getX(i), pos.getZ(i)));
        const y = pos.getY(i);
        const tY = THREE.MathUtils.clamp((0.12 - y) / 0.24, 0, 1);
        const drop = getHemDropAtAngle(ang);
        const drapeCurve = Math.pow(tY, 0.44);
        const sideFlare = 1.0 + Math.abs(Math.sin(ang)) * 0.14 * Math.sin(tY * Math.PI * 0.76);
        const rx = THREE.MathUtils.lerp(0.156, 0.326, drapeCurve) * sideFlare;
        const rz = THREE.MathUtils.lerp(0.132, 0.278, drapeCurve);
        pos.setXYZ(i, Math.sin(ang) * rx, y - drop * tY, Math.cos(ang) * rz);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    const tasselParts: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= 46; i++) {
        const ang = normalizeAngle(thetaStart + (i / 46) * thetaLength);
        const sideFlare = 1.0 + Math.abs(Math.sin(ang)) * 0.14 * Math.sin(Math.PI * 0.76);
        const tassel = new THREE.BoxGeometry(0.015, 0.062, 0.011);
        tassel.rotateY(ang);
        tassel.translate(
            Math.sin(ang) * 0.324 * sideFlare,
            -0.12 - getHemDropAtAngle(ang) - 0.030,
            Math.cos(ang) * 0.276
        );
        tasselParts.push(tassel);
    }

    const ribbonParts: THREE.BufferGeometry[] = [];
    const ribbonSpecs = [
        { x: -0.145, z: -0.145, len: 0.56, rz: -0.16, rx: 0.18, wave: -0.025 },
        { x: -0.185, z: -0.125, len: 0.50, rz: -0.24, rx: 0.14, wave: -0.035 },
    ];
    for (const rb of ribbonSpecs) {
        const rGeo = new THREE.BoxGeometry(0.028, rb.len, 0.010, 1, 8, 1);
        const rPos = rGeo.attributes.position as THREE.BufferAttribute;
        const hLen = rb.len * 0.5;
        for (let j = 0; j < rPos.count; j++) {
            let rx = rPos.getX(j);
            const ry = rPos.getY(j);
            let rz = rPos.getZ(j);
            const t = THREE.MathUtils.clamp((hLen - ry) / rb.len, 0, 1);
            rx += Math.sin(t * Math.PI * 1.4) * rb.wave * t;
            rz -= Math.pow(t, 1.4) * 0.055;
            rPos.setXYZ(j, rx, ry, rz);
        }
        rPos.needsUpdate = true;
        rGeo.computeVertexNormals();
        rGeo.rotateX(rb.rx);
        rGeo.rotateZ(rb.rz);
        rGeo.translate(rb.x, -0.34, rb.z);
        ribbonParts.push(rGeo);
    }

    return {
        shawlGeo: geo,
        tasselsGeo: mergeNonIndexedParts(tasselParts),
        backRibbonsGeo: mergeNonIndexedParts(ribbonParts),
    };
}

function buildPleatedSkirtTierGeo(opts: {
    rTop: number;
    rBot: number;
    height: number;
    segments: number;
    pleatAmp: number;
    bellCurve?: number;
    scallopBottom?: number;
}): THREE.BufferGeometry {
    const geo = new THREE.CylinderGeometry(opts.rTop, opts.rBot, opts.height, opts.segments, 4, false);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const halfH = opts.height * 0.5 || 0.001;
    const bellCurve = opts.bellCurve ?? 1.0;
    const scallopBottom = opts.scallopBottom ?? 0;

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);
        if (Math.hypot(x, z) < 0.0001) continue;

        const ang = Math.atan2(x, z);
        const tY = THREE.MathUtils.clamp((halfH - y) / opts.height, 0, 1);
        const targetR = THREE.MathUtils.lerp(opts.rTop, opts.rBot, Math.pow(tY, bellCurve));
        const finalR = targetR + Math.cos(ang * (opts.segments * 0.5)) * opts.pleatAmp * tY;
        if (scallopBottom > 0 && tY > 0.85) {
            y -= Math.abs(Math.cos(ang * (opts.segments * 0.5))) * scallopBottom;
        }
        pos.setXYZ(i, Math.sin(ang) * finalR * 1.05, y, Math.cos(ang) * finalR * 0.96);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function corsetFrontSurfaceZ(y: number): number {
    const prof: Array<[number, number]> = [
        [-0.162, 0.162],
        [-0.108, 0.1458],
        [-0.054, 0.1272],
        [-0.009, 0.120],
        [0.045, 0.132],
        [0.1035, 0.138],
    ];
    let r = prof[prof.length - 1][1];
    if (y <= prof[0][0]) r = prof[0][1];
    for (let i = 0; i < prof.length - 1; i++) {
        const [y0, r0] = prof[i];
        const [y1, r1] = prof[i + 1];
        if (y >= y0 && y <= y1) {
            r = THREE.MathUtils.lerp(r0, r1, (y - y0) / (y1 - y0));
            break;
        }
    }
    return r * 0.85 * Math.cos(Math.PI / 12);
}

function createAliaGeometries() {
    const collarRuffleParts: THREE.BufferGeometry[] = [];
    for (let i = -3; i <= 3; i++) {
        const pleat = new THREE.BoxGeometry(0.018, 0.068, 0.012);
        pleat.rotateX(-0.18);
        pleat.rotateZ(-i * 0.08);
        pleat.translate(i * 0.019, 0.172, 0.146 - Math.abs(i) * 0.005);
        collarRuffleParts.push(pleat);
    }

    const bowParts: THREE.BufferGeometry[] = [new THREE.BoxGeometry(0.028, 0.022, 0.020)];
    for (const side of [-1, 1]) {
        const wing = new THREE.BoxGeometry(0.054, 0.028, 0.014);
        wing.rotateZ(side * 0.22);
        wing.translate(side * 0.034, 0.004, 0.002);
        const tail = new THREE.BoxGeometry(0.014, 0.064, 0.010);
        tail.rotateZ(side * 0.18);
        tail.rotateX(-0.48);
        tail.translate(side * 0.015, -0.034, 0.012);
        bowParts.push(wing, tail);
    }

    const {
        capGeo: hairCapGeo,
        sideHeadWrapGeo: hairSideHeadWrapGeo,
        innerBackCurtainGeo: hairInnerCurtainGeo,
    } = buildAliaHairBackingGeos();
    const frontSideHair = buildAliaFrontAndSide3DHair();
    const backHair = buildAliaBack3DWaveLayers();

    const knotParts: THREE.BufferGeometry[] = [new THREE.BoxGeometry(0.024, 0.026, 0.016)];
    for (const side of [-1, 1]) {
        const kWing = new THREE.BoxGeometry(0.048, 0.032, 0.014);
        kWing.rotateZ(side * 0.18);
        kWing.translate(side * 0.026, 0, 0);
        knotParts.push(kWing);
    }
    const hatTail1 = buildSculpted3DRibbonGeo({
        points: [
            new THREE.Vector3(0.012, -0.010, 0.006),
            new THREE.Vector3(0.038, -0.014, 0.068),
            new THREE.Vector3(0.052, -0.016, 0.128),
        ],
        width: 0.028, thickness: 0.006, outDir: new THREE.Vector3(0, 1, 0), tubularSegments: 8, rootScale: 0.9, taperExp: 0.15, minTipScale: 0.80,
    });
    const hatTail2 = buildSculpted3DRibbonGeo({
        points: [
            new THREE.Vector3(-0.012, -0.010, 0.006),
            new THREE.Vector3(-0.032, -0.014, 0.072),
            new THREE.Vector3(-0.044, -0.016, 0.132),
        ],
        width: 0.026, thickness: 0.006, outDir: new THREE.Vector3(0, 1, 0), tubularSegments: 8, rootScale: 0.9, taperExp: 0.15, minTipScale: 0.80,
    });
    knotParts.push(hatTail1, hatTail2);

    const vCenter = new THREE.CylinderGeometry(0.132, 0.035, 0.075, 8);
    vCenter.scale(1.10, 1.0, 0.85);
    vCenter.translate(0, -0.228, 0.016);

    const buttonParts: THREE.BufferGeometry[] = [];
    for (const rowY of [-0.035, -0.088, -0.142]) {
        for (const side of [-1, 1]) {
            const btn = new THREE.BoxGeometry(0.022, 0.022, 0.018);
            btn.translate(side * 0.040, rowY, corsetFrontSurfaceZ(rowY) + 0.005);
            buttonParts.push(btn);
        }
    }

    const shawl = buildForsDrapedShawl();
    const shoulderYokeGeo = new THREE.SphereGeometry(0.038, 10, 8);

    const armUpperInnerGeo = createTaperedLimbGeo({
        length: 0.175,
        radiusTop: 0.036,
        radiusMid: 0.044,
        radiusBot: 0.052,
        midFraction: 0.5,
        segments: 10,
    });
    armUpperInnerGeo.translate(0, -0.045, 0);

    const cornerParts: THREE.BufferGeometry[] = [];
    for (const cy of [-0.112, 0.112]) {
        for (const cz of [-0.082, 0.082]) {
            const corner = new THREE.BoxGeometry(0.062, 0.038, 0.038);
            corner.translate(0.0, cy, cz);
            cornerParts.push(corner);
        }
    }

    return {
        headGeo: createAliaSculptedHeadGeo(),
        neckGeo: new THREE.CylinderGeometry(0.048, 0.062, 0.145, 10),
        collarRingGeo: new THREE.CylinderGeometry(0.068, 0.106, 0.076, 10),
        collarRuffleGeo: mergeNonIndexedParts(collarRuffleParts),
        collarBowMeshGeo: mergeNonIndexedParts(bowParts),
        hairCapGeo,
        hairSideHeadWrapGeo,
        hairInnerCurtainGeo,
        bangsMainGeo: frontSideHair.bangsMainGeo,
        bangsAccentGeo: frontSideHair.bangsAccentGeo,
        sideMainGeo: frontSideHair.sideMainGeo,
        sideAccentGeo: frontSideHair.sideAccentGeo,
        hairBackMainGeo: backHair.mainCurtainGeo,
        hairBackHighlightGeo: backHair.highlightCurtainGeo,
        hatCrownGeo: new THREE.CylinderGeometry(0.194, 0.204, 0.116, 18),
        hatBandGeo: new THREE.CylinderGeometry(0.210, 0.212, 0.044, 18),
        hatBrimTopGeo: buildSoftBoaterBrimGeo(0.366, 0.018),
        hatBrimUnderGeo: buildSoftBoaterBrimGeo(0.362, 0.010),
        hatRibbonKnotGeo: mergeNonIndexedParts(knotParts),
        corsetTorsoGeo: createFemaleHourglassTorsoGeo({
            totalHeight: 0.45, widthScale: 1.08, depthScale: 0.85,
            shoulderR: 0.124, bustR: 0.138, waistR: 0.120, hipR: 0.162, segments: 12,
        }),
        corsetVPointGeo: vCenter,
        blouseUpperShellGeo: buildAliaUpperBlouseShellGeo(),
        buttonsMergedGeo: mergeNonIndexedParts(buttonParts),
        drapedShawlBodyGeo: shawl.shawlGeo,
        drapedShawlTasselsGeo: shawl.tasselsGeo,
        backWaistRibbonsGeo: shawl.backRibbonsGeo,
        skirtTierTopGeo: buildPleatedSkirtTierGeo({ rTop: 0.156, rBot: 0.396, height: 0.40, segments: 18, pleatAmp: 0.014, bellCurve: 0.88 }),
        skirtTierBottomGeo: buildPleatedSkirtTierGeo({ rTop: 0.352, rBot: 0.478, height: 0.24, segments: 18, pleatAmp: 0.017, bellCurve: 0.94 }),
        petticoatFlutedGeo: buildPleatedSkirtTierGeo({ rTop: 0.440, rBot: 0.508, height: 0.125, segments: 22, pleatAmp: 0.026, bellCurve: 1.0, scallopBottom: 0.024 }),
        shoulderYokeGeo,
        armUpperInnerGeo,
        armForearmPuffGeo: createTaperedLimbGeo({ length: 0.225, radiusTop: 0.062, radiusMid: 0.070, radiusBot: 0.056, midFraction: 0.60, segments: 10 }),
        armElbowBandGeo: new THREE.CylinderGeometry(0.064, 0.068, 0.024, 10),
        wristCuffGeo: new THREE.CylinderGeometry(0.058, 0.050, 0.036, 10),
        handGeo: new THREE.BoxGeometry(0.076, 0.080, 0.076),
        thighInnerGeo: createTaperedLimbGeo({ length: 0.44, radiusTop: 0.084, radiusMid: 0.074, radiusBot: 0.066, midFraction: 0.48, segments: 8 }),
        bootShaftGeo: createTaperedLimbGeo({ length: 0.39, radiusTop: 0.090, radiusMid: 0.086, radiusBot: 0.076, midFraction: 0.42, segments: 8 }),
        bootLacePanelGeo: new THREE.BoxGeometry(0.092, 0.26, 0.028),
        bootCuffGeo: new THREE.CylinderGeometry(0.096, 0.090, 0.048, 8),
        bootFootGeo: new THREE.BoxGeometry(0.154, 0.126, 0.285),
        bootSoleGeo: new THREE.BoxGeometry(0.164, 0.046, 0.296),
        grimoireCoverFrontGeo: new THREE.BoxGeometry(0.012, 0.256, 0.192),
        grimoireCoverBackGeo: new THREE.BoxGeometry(0.012, 0.256, 0.192),
        grimoirePagesGeo: new THREE.BoxGeometry(0.040, 0.236, 0.174),
        grimoireSpineGeo: new THREE.BoxGeometry(0.062, 0.260, 0.028),
        grimoireCornersGeo: mergeNonIndexedParts(cornerParts),
    };
}

function getAliaGeometries(): AliaGeometryPalette {
    if (!cachedAliaGeometries) cachedAliaGeometries = createAliaGeometries();
    return cachedAliaGeometries;
}

function buildHandSparklePoints(mode: 'rightPalm' | 'leftGrimoire'): THREE.Points {
    const mats = getAliaMaterials();
    const count = 12;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const baseOffsets = new Float32Array(count * 4);

    const gold = new THREE.Color(0xffeb9e);
    const creamWhite = new THREE.Color(0xfff9e2);
    const pastelPink = new THREE.Color(0xffb6d9);

    for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        let bx: number;
        let by: number;
        let bz: number;
        let col: THREE.Color;

        if (mode === 'rightPalm') {
            const radius = 0.055 + (i % 3) * 0.025;
            bx = Math.cos(angle) * radius;
            by = -0.045 + ((i % 4) - 1.5) * 0.028;
            bz = 0.035 + Math.sin(angle) * radius;
            col = i % 3 === 0 ? creamWhite : gold;
        } else {
            const radius = 0.115 + (i % 3) * 0.035;
            bx = 0.042 + Math.cos(angle) * radius;
            by = -0.022 + ((i % 5) - 2) * 0.042;
            bz = 0.062 + Math.sin(angle) * radius;
            col = i % 2 === 0 ? pastelPink : gold;
        }

        positions.set([bx, by, bz], i * 3);
        baseOffsets.set([bx, by, bz, i * 0.78 + (mode === 'leftGrimoire' ? 1.5 : 0)], i * 4);
        colors.set([col.r, col.g, col.b], i * 3);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const points = new THREE.Points(geo, mats.sparklePointsMat);
    points.name = mode === 'rightPalm' ? 'AliaRightPalmSparkles' : 'AliaGrimoireSparkles';
    points.frustumCulled = false;
    points.userData.baseOffsets = baseOffsets;
    points.userData.sparkCount = count;
    return points;
}

export function buildAliaDetailedSkinModel(tier: number = 1): PlayerMeshObjects {
    const group = new THREE.Group();
    group.name = 'AliaSkinRoot';
    const charClass: CharacterClass = 'mage';
    const mats = getAliaMaterials();
    const geos = getAliaGeometries();

    const body = new THREE.Mesh(geos.corsetTorsoGeo, mats.corsetDarkMat);
    body.name = 'AliaCorsetBody';
    body.position.set(0, 1.30, 0);
    body.userData.basePos = new THREE.Vector3(0, 1.30, 0);
    body.userData.defaultPos = body.userData.basePos.clone();
    body.castShadow = true;
    group.add(body);

    const blouseUpperShell = new THREE.Mesh(geos.blouseUpperShellGeo, mats.blousePleatMat);
    blouseUpperShell.position.set(0, 0.128, 0);

    const bowMesh = new THREE.Mesh(geos.collarBowMeshGeo, mats.blackRibbonMat);
    bowMesh.position.set(0, 0.212, 0.132);
    const bowBrooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.013, 0), mats.brassGoldMat);
    bowBrooch.position.set(0, 0.212, 0.144);

    const shawlBody = new THREE.Mesh(geos.drapedShawlBodyGeo, mats.shawlRedMat);
    shawlBody.position.set(0, 0.072, 0.0);
    shawlBody.castShadow = true;
    const shawlTassels = new THREE.Mesh(geos.drapedShawlTasselsGeo, mats.shawlFringeMat);
    shawlTassels.position.set(0, 0.072, 0.0);

    const skirtTop = new THREE.Mesh(geos.skirtTierTopGeo, mats.skirtUpperMat);
    skirtTop.position.set(0, -0.39, 0);
    skirtTop.castShadow = true;
    const skirtBottom = new THREE.Mesh(geos.skirtTierBottomGeo, mats.skirtLowerMat);
    skirtBottom.position.set(0, -0.665, 0);
    skirtBottom.castShadow = true;
    const petticoatFluted = new THREE.Mesh(geos.petticoatFlutedGeo, mats.petticoatIvoryMat);
    petticoatFluted.position.set(0, -0.822, 0);

    body.add(
        new THREE.Mesh(geos.corsetVPointGeo, mats.corsetDarkMat),
        blouseUpperShell,
        new THREE.Mesh(geos.collarRuffleGeo, mats.blouseCreamMat),
        new THREE.Mesh(geos.buttonsMergedGeo, mats.brassGoldMat),
        bowMesh,
        bowBrooch,
        shawlBody,
        shawlTassels,
        new THREE.Mesh(geos.backWaistRibbonsGeo, mats.backRibbonMat),
        skirtTop,
        skirtBottom,
        petticoatFluted
    );

    const cape = new THREE.Mesh();
    cape.name = 'AliaHiddenCapePivot';
    cape.position.set(0, 1.49, -0.155);
    cape.visible = false;
    group.add(cape);

    const headGroup = new THREE.Group();
    headGroup.name = 'AliaHeadGroup';
    headGroup.position.set(0, ALIA_HEAD_WORLD_Y, 0);
    headGroup.userData.basePos = new THREE.Vector3(0, ALIA_HEAD_WORLD_Y, 0);
    headGroup.userData.defaultPos = headGroup.userData.basePos.clone();

    const headMesh = new THREE.Mesh(geos.headGeo, mats.headSlotMaterials);
    headMesh.name = 'AliaHead';
    const neckMesh = new THREE.Mesh(geos.neckGeo, mats.neckSkinMat);
    neckMesh.position.set(0, -0.148, 0);
    const collarRing = new THREE.Mesh(geos.collarRingGeo, mats.blouseCreamMat);
    collarRing.position.set(0, -0.200, 0.004);
    disableMeshShadows(headMesh);
    disableMeshShadows(neckMesh);
    headGroup.add(headMesh, neckMesh, collarRing);

    const hairCap = new THREE.Mesh(geos.hairCapGeo, mats.hairBaseMat);
    hairCap.position.set(0, 0.062, -0.004);
    const hairSideHeadWrap = new THREE.Mesh(geos.hairSideHeadWrapGeo, mats.hairInnerMat);
    const bangsMain = new THREE.Mesh(geos.bangsMainGeo, mats.hairBaseMat);
    const bangsAccent = new THREE.Mesh(geos.bangsAccentGeo, mats.hairHighlightMat);
    const sideMain = new THREE.Mesh(geos.sideMainGeo, mats.hairBaseMat);
    const sideAccent = new THREE.Mesh(geos.sideAccentGeo, mats.hairHighlightMat);
    [hairCap, hairSideHeadWrap, bangsMain, bangsAccent, sideMain, sideAccent].forEach((m) => {
        disableMeshShadows(m);
        headGroup.add(m);
    });

    const hairGroup = new THREE.Group();
    hairGroup.name = 'AliaLongHair';
    hairGroup.position.set(0, HAIR_PIVOT_Y, HAIR_PIVOT_Z);
    hairGroup.rotation.x = HAIR_REST_TILT;

    const backInner = new THREE.Mesh(geos.hairInnerCurtainGeo, mats.hairInnerMat);
    const backMain = new THREE.Mesh(geos.hairBackMainGeo, mats.hairBaseMat);
    const backHighlight = new THREE.Mesh(geos.hairBackHighlightGeo, mats.hairHighlightMat);
    [backInner, backMain, backHighlight].forEach((m) => {
        disableMeshShadows(m);
        hairGroup.add(m);
    });
    headGroup.add(hairGroup);

    const hatGroup = new THREE.Group();
    hatGroup.name = 'AliaStrawBoaterHat';
    hatGroup.position.set(0, 0.068, -0.006);
    hatGroup.rotation.set(-0.040, 0, 0.022);

    const hatBrimTop = new THREE.Mesh(geos.hatBrimTopGeo, mats.strawBrimTopMat);
    const hatBrimUnder = new THREE.Mesh(geos.hatBrimUnderGeo, mats.strawBrimUnderMat);
    hatBrimUnder.position.y = -0.008;
    const hatCrown = new THREE.Mesh(geos.hatCrownGeo, mats.strawCrownMat);
    hatCrown.position.y = 0.062;
    const hatBand = new THREE.Mesh(geos.hatBandGeo, mats.blackRibbonMat);
    hatBand.position.y = 0.030;
    const hatKnot = new THREE.Mesh(geos.hatRibbonKnotGeo, mats.blackRibbonMat);
    hatKnot.position.set(0.145, 0.030, -0.152);
    hatKnot.rotation.y = Math.PI * 0.75;

    hatGroup.add(hatBrimTop, hatBrimUnder, hatCrown, hatBand, hatKnot);
    disableMeshShadows(hatGroup);
    headGroup.add(hatGroup);
    group.add(headGroup);

    const buildAliaArm = (isLeft: boolean) => {
        const sign = isLeft ? 1 : -1;
        const armX = 0.198 * sign;
        const arm = new THREE.Group();
        arm.name = isLeft ? 'AliaLeftArm' : 'AliaRightArm';
        arm.position.set(armX, 1.442, 0.004);
        arm.rotation.z = isLeft ? 0.05 : -0.08;
        arm.userData.basePos = new THREE.Vector3(armX, 1.442, 0.004);
        arm.userData.defaultPos = arm.userData.basePos.clone();

        const shoulderJoint = new THREE.Mesh(geos.shoulderYokeGeo, mats.shawlRedMat);
        shoulderJoint.position.set(-0.012 * sign, -0.016, 0);
        arm.add(
            shoulderJoint,
            new THREE.Mesh(geos.armUpperInnerGeo, mats.blouseCreamMat)
        );

        const forearm = new THREE.Group();
        forearm.position.set(0, -0.22, 0);
        forearm.rotation.x = isLeft ? -0.26 : -0.34;
        const elbowBand = new THREE.Mesh(geos.armElbowBandGeo, mats.petticoatIvoryMat);
        elbowBand.position.set(0, -0.02, 0);
        const forearmPuff = new THREE.Mesh(geos.armForearmPuffGeo, mats.blouseCreamMat);
        forearmPuff.castShadow = true;
        const cuffBand = new THREE.Mesh(geos.wristCuffGeo, mats.petticoatIvoryMat);
        cuffBand.position.set(0, -0.220, 0);
        forearm.add(elbowBand, forearmPuff, cuffBand);

        const hand = new THREE.Group();
        hand.position.set(0, -0.240, 0.004);
        const handMesh = new THREE.Mesh(geos.handGeo, mats.skinMat);
        handMesh.position.set(0, -0.036, 0.010);
        disableMeshShadows(handMesh);
        hand.add(handMesh);

        forearm.add(hand);
        arm.add(forearm);
        group.add(arm);
        return { arm, forearm, hand };
    };

    const { arm: rightArm, hand: rightHand } = buildAliaArm(false);
    const { arm: leftArm, forearm: leftForearm, hand: leftHand } = buildAliaArm(true);

    const defaultStaff = createWeaponMesh('mage_scholar_wood', tier >= 3 ? 3 : 0);
    const weapon = new THREE.Group();
    weapon.name = 'MageStaff';
    weapon.add(defaultStaff);
    weapon.position.set(-0.085, 0.0, 0.095);
    weapon.rotation.set(0.30, 0.08, 0.24);
    weapon.userData.defaultRotZ = 0.24;
    weapon.visible = false;
    rightHand.add(weapon);

    const orbMesh = (defaultStaff.getObjectByName('StaffFloatingCrystal') as THREE.Mesh) || undefined;
    const orbRing = (defaultStaff.getObjectByName('StaffFloatingRuneRing') as THREE.Mesh) || undefined;

    const grimoire = new THREE.Group();
    grimoire.name = 'FloatingGrimoire';

    const gCoverFront = new THREE.Mesh(geos.grimoireCoverFrontGeo, mats.grimoireEmeraldMat);
    gCoverFront.position.x = 0.023;
    gCoverFront.castShadow = true;
    const gCoverBack = new THREE.Mesh(geos.grimoireCoverBackGeo, mats.grimoireEmeraldMat);
    gCoverBack.position.x = -0.023;
    gCoverBack.castShadow = true;
    const gPages = new THREE.Mesh(geos.grimoirePagesGeo, mats.grimoirePagesMat);
    gPages.position.x = 0.002;
    const gSpine = new THREE.Mesh(geos.grimoireSpineGeo, mats.grimoireSpineMat);
    gSpine.position.set(-0.002, 0, -0.089);

    grimoire.add(gCoverFront, gCoverBack, gPages, gSpine, new THREE.Mesh(geos.grimoireCornersGeo, mats.brassGoldMat));
    grimoire.position.set(0.042, -0.022, 0.062);
    grimoire.rotation.set(0.18, 0.36, -0.10);
    grimoire.userData.attachedToHand = true;
    leftHand.add(grimoire);

    const buildAliaLeg = (posX: number, isLeft: boolean): { leg: THREE.Group; knee: THREE.Group } => {
        const leg = new THREE.Group();
        leg.position.set(posX, 0.96, 0);
        const sign = isLeft ? 1 : -1;
        leg.rotation.z = -0.022 * sign;
        leg.rotation.y = 0.030 * sign;

        const thigh = new THREE.Mesh(geos.thighInnerGeo, mats.skinMat);
        disableMeshShadows(thigh);
        leg.add(thigh);

        const kneeGroup = new THREE.Group();
        kneeGroup.position.set(0, -0.44, 0);

        const shinBoot = new THREE.Mesh(geos.bootShaftGeo, mats.bootLeatherMat);
        shinBoot.castShadow = true;
        const bootLacePanel = new THREE.Mesh(geos.bootLacePanelGeo, mats.bootLaceFrontMat);
        bootLacePanel.position.set(0, -0.18, 0.070);
        const bootCuff = new THREE.Mesh(geos.bootCuffGeo, mats.bootLeatherMat);
        bootCuff.position.set(0, -0.015, 0);
        const bootFoot = new THREE.Mesh(geos.bootFootGeo, mats.bootLeatherMat);
        bootFoot.position.set(0, -0.428, 0.045);
        const sole = new THREE.Mesh(geos.bootSoleGeo, mats.bootSoleMat);
        sole.position.set(0, -0.497, 0.045);
        sole.receiveShadow = true;

        kneeGroup.add(shinBoot, bootLacePanel, bootCuff, bootFoot, sole);
        leg.add(kneeGroup);
        group.add(leg);
        return { leg, knee: kneeGroup };
    };

    const leftLegObj = buildAliaLeg(0.124, true);
    const rightLegObj = buildAliaLeg(-0.124, false);

    const rightHandSparkles = buildHandSparklePoints('rightPalm');
    const leftHandSparkles = buildHandSparklePoints('leftGrimoire');
    rightHandSparkles.userData.secondaryPoints = leftHandSparkles;
    rightHand.add(rightHandSparkles);
    leftHand.add(leftHandSparkles);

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
        cape,
        body,
        head: headGroup as unknown as THREE.Mesh,
        charClass,
        gender: 'female',
        skinId: 'alia_mage_female',
        tier,
        hairGroup,
        orbMesh,
        orbRing,
        grimoire,
        skinParticles: rightHandSparkles,
    };
}