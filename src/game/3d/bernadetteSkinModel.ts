import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CharacterClass } from '../../types/game';
import { PlayerMeshObjects } from './models';
import {
    createFemaleHourglassTorsoGeo,
    createTaperedLimbGeo,
    disableMeshShadows,
} from './femaleAvatarPrimitives';

type BernadetteMaterialPalette = ReturnType<typeof createBernadetteMaterials>;
type BernadetteGeometryPalette = ReturnType<typeof createBernadetteGeometries>;

let cachedBernadetteMaterials: BernadetteMaterialPalette | null = null;
let cachedBernadetteGeometries: BernadetteGeometryPalette | null = null;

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
    const rootScale = opts.rootScale ?? 0.86;
    const peakPos = opts.peakPos ?? 0.28;
    const taperExp = opts.taperExp ?? 0.96;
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

/** Kepala bangsawan V-line ramping & tajam khas poster Bernadette Gustav */
function createBernadetteSculptedHeadGeo(): THREE.BufferGeometry {
    const hx = 0.122;
    const hy = 0.135;
    const hz = 0.120;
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

        if (ny > 0.30) {
            const tTop = (ny - 0.30) / 0.70;
            const dome = 1.0 - 0.12 * tTop * tTop;
            x *= dome;
            z *= dome;
        }

        if (ny < 0.06) x *= 1.0 - 0.12 * ((0.06 - ny) / 1.06);
        if (ny < -0.10) {
            const tJaw = (-0.10 - ny) / 0.90;
            x *= 1.0 - 0.48 * Math.pow(tJaw, 1.32);
            if (nz > 0) {
                const centerW = Math.exp(-Math.pow(nx / 0.46, 2));
                z *= 1.0 - 0.24 * Math.pow(tJaw, 1.46) * (1.0 - 0.42 * centerW);
                y -= 0.009 * Math.pow(tJaw, 1.85) * centerW;
            } else {
                z *= 1.0 - 0.32 * Math.pow(tJaw, 1.28);
            }
            if (ny < -0.74) {
                const tBot = (-0.74 - ny) / 0.26;
                const underPull = 1.0 - 0.16 * tBot * tBot;
                x *= underPull;
                z *= underPull;
            }
        }

        if (nz > 0.55) {
            const fw = (nz - 0.55) / 0.45;
            z += 0.011 * (1.0 - nx * nx * 0.85) * (1.0 - ny * ny * 0.40) * fw;
            const noseX = Math.exp(-Math.pow(nx / 0.12, 2));
            const noseY = Math.exp(-Math.pow((ny + 0.38) / 0.14, 2));
            const bridgeY =
                ny > -0.38 && ny < -0.08 ? Math.exp(-Math.pow(nx / 0.10, 2)) * ((ny + 0.38) / 0.30) * 0.45 : 0;
            z += (0.013 * noseX * noseY + 0.005 * bridgeY) * fw;
        }

        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

/** Wajah 512x512 tajam berwibawa khas poster Wanted Bernadette Gustav */
function createBernadetteFaceTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#f0cab0';
    ctx.fillRect(0, 0, 512, 512);

    const hatShade = ctx.createLinearGradient(0, 0, 0, 214);
    hatShade.addColorStop(0, 'rgba(54, 28, 16, 0.36)');
    hatShade.addColorStop(0.55, 'rgba(92, 52, 34, 0.11)');
    hatShade.addColorStop(1, 'rgba(240, 202, 176, 0)');
    ctx.fillStyle = hatShade;
    ctx.fillRect(0, 0, 512, 214);

    const faceGlow = ctx.createRadialGradient(256, 284, 80, 256, 298, 280);
    faceGlow.addColorStop(0, 'rgba(255, 244, 236, 0.32)');
    faceGlow.addColorStop(0.60, 'rgba(240, 202, 176, 0)');
    faceGlow.addColorStop(1, 'rgba(146, 88, 66, 0.38)');
    ctx.fillStyle = faceGlow;
    ctx.fillRect(0, 0, 512, 512);

    const chinEdgeShade = ctx.createLinearGradient(0, 452, 0, 512);
    chinEdgeShade.addColorStop(0, 'rgba(132, 74, 54, 0)');
    chinEdgeShade.addColorStop(1, 'rgba(132, 74, 54, 0.34)');
    ctx.fillStyle = chinEdgeShade;
    ctx.fillRect(0, 452, 512, 60);

    const drawBlush = (cx: number, cy: number) => {
        const blush = ctx.createRadialGradient(cx, cy, 4, cx, cy, 44);
        blush.addColorStop(0, 'rgba(226, 108, 122, 0.25)');
        blush.addColorStop(0.56, 'rgba(236, 138, 146, 0.09)');
        blush.addColorStop(1, 'rgba(236, 138, 146, 0)');
        ctx.fillStyle = blush;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 44, 16, 0, 0, Math.PI * 2);
        ctx.fill();
    };
    drawBlush(114, 346);
    drawBlush(398, 346);

    const drawCaptainAmethystEye = (cx: number, isRight: boolean) => {
        const dir = isRight ? 1 : -1;
        const cy = 286;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx - 72 * dir, cy + 8);
        ctx.bezierCurveTo(cx - 36 * dir, cy - 34, cx + 36 * dir, cy - 34, cx + 78 * dir, cy - 14);
        ctx.bezierCurveTo(cx + 52 * dir, cy + 32, cx - 28 * dir, cy + 32, cx - 72 * dir, cy + 8);
        ctx.closePath();

        const scleraGrad = ctx.createLinearGradient(cx, cy - 32, cx, cy + 30);
        scleraGrad.addColorStop(0, '#b9c3db');
        scleraGrad.addColorStop(0.32, '#ffffff');
        scleraGrad.addColorStop(1, '#f3f6fd');
        ctx.fillStyle = scleraGrad;
        ctx.fill();
        ctx.clip();

        const ix = cx - 2 * dir;
        const iy = cy + 2;
        const irisGrad = ctx.createLinearGradient(ix, iy - 38, ix, iy + 38);
        irisGrad.addColorStop(0, '#180440');
        irisGrad.addColorStop(0.32, '#5a22bc');
        irisGrad.addColorStop(0.66, '#9c5ef5');
        irisGrad.addColorStop(1, '#efe2ff');
        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        ctx.ellipse(ix, iy, 39, 38, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#120330';
        ctx.lineWidth = 4.4;
        ctx.beginPath();
        ctx.ellipse(ix, iy, 39, 38, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#0c0224';
        ctx.beginPath();
        ctx.ellipse(ix, iy + 1, 15.5, 16.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(244, 228, 255, 0.94)';
        ctx.beginPath();
        ctx.ellipse(ix, iy + 20, 19, 7.6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(18, 5, 44, 0.38)';
        ctx.fillRect(cx - 82, cy - 40, 164, 24);

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ix - 14, iy - 10, 9.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ix + 12, iy + 10.5, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = '#160a08';
        ctx.lineWidth = 13.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 72 * dir, cy + 8);
        ctx.bezierCurveTo(cx - 36 * dir, cy - 34, cx + 36 * dir, cy - 34, cx + 80 * dir, cy - 15);
        ctx.stroke();

        ctx.lineWidth = 7.0;
        ctx.beginPath();
        ctx.moveTo(cx + 72 * dir, cy - 15);
        ctx.quadraticCurveTo(cx + 84 * dir, cy - 20, cx + 92 * dir, cy - 31);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(66, 36, 38, 0.70)';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(cx - 32 * dir, cy + 27);
        ctx.quadraticCurveTo(cx + 10 * dir, cy + 33, cx + 62 * dir, cy + 12);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(108, 60, 46, 0.72)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(cx - 50 * dir, cy - 24);
        ctx.quadraticCurveTo(cx, cy - 44, cx + 64 * dir, cy - 24);
        ctx.stroke();

        ctx.strokeStyle = '#331508';
        ctx.lineWidth = 8.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 58 * dir, cy - 45);
        ctx.quadraticCurveTo(cx + 10 * dir, cy - 66, cx + 74 * dir, cy - 52);
        ctx.stroke();
    };

    drawCaptainAmethystEye(142, false);
    drawCaptainAmethystEye(370, true);

    ctx.fillStyle = 'rgba(144, 86, 62, 0.50)';
    ctx.beginPath();
    ctx.moveTo(254, 312);
    ctx.lineTo(246, 360);
    ctx.lineTo(259, 362);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 246, 236, 0.62)';
    ctx.beginPath();
    ctx.ellipse(258, 352, 3.8, 7.4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(194, 72, 88, 0.56)';
    ctx.beginPath();
    ctx.ellipse(256, 412, 39, 11.4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#661b26';
    ctx.lineWidth = 6.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(210, 412);
    ctx.bezierCurveTo(240, 419, 274, 418, 304, 403);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 238, 240, 0.66)';
    ctx.beginPath();
    ctx.ellipse(256, 418, 16, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

function createBlousePleatTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#f4f6fa';
    ctx.fillRect(0, 0, 128, 128);
    for (let x = 8; x < 128; x += 14) {
        ctx.fillStyle = 'rgba(130, 144, 166, 0.26)';
        ctx.fillRect(x, 0, 3, 128);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.fillRect(x + 3, 0, 3, 128);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

/** Tekstur ekor mantel dengan sulur baroque emas halus dan garis tepi ganda */
function createBernadetteCoatTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#8d5126');
    grad.addColorStop(0.55, '#7c451f');
    grad.addColorStop(1, '#683816');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    for (let x = 14; x < 256; x += 32) {
        ctx.fillStyle = 'rgba(255, 220, 175, 0.05)';
        ctx.fillRect(x, 0, 8, 214);
        ctx.fillStyle = 'rgba(32, 14, 4, 0.14)';
        ctx.fillRect(x + 8, 0, 6, 214);
    }

    // Sulur emas baroque halus di sepanjang tepi bawah ekor mantel
    ctx.strokeStyle = 'rgba(244, 208, 102, 0.86)';
    ctx.lineWidth = 1.8;
    for (let x = 0; x < 256; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, 228);
        ctx.bezierCurveTo(x + 6, 216, x + 12, 216, x + 12, 224);
        ctx.bezierCurveTo(x + 12, 230, x + 18, 230, x + 24, 220);
        ctx.stroke();

        ctx.fillStyle = '#f7d876';
        ctx.beginPath();
        ctx.arc(x + 12, 214, 1.8, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.fillStyle = '#e8c156';
    ctx.fillRect(0, 236, 256, 4);
    ctx.fillStyle = '#582d10';
    ctx.fillRect(0, 240, 256, 4);
    ctx.fillStyle = '#d4a63c';
    ctx.fillRect(0, 244, 256, 12);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

/**
 * Tekstur mantel atas dengan sulaman baroque halus (fine acanthus scrollwork)
 * dan jahitan piping emas tipis — menggantikan lingkaran besar yang sebelumnya terlalu tebal.
 */
function createBernadetteUpperCoatTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#965629');
    grad.addColorStop(0.55, '#864b22');
    grad.addColorStop(1, '#75401b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Shading jahitan putri (princess seam) halus
    ctx.fillStyle = 'rgba(34, 14, 4, 0.16)';
    ctx.fillRect(36, 0, 3, 256);
    ctx.fillRect(217, 0, 3, 256);
    ctx.fillRect(126, 0, 4, 256);

    const drawBaroqueScrollEdge = (baseX: number, dir: number) => {
        // Garis piping emas tipis sejajar bukaan mantel
        ctx.fillStyle = 'rgba(242, 204, 96, 0.85)';
        ctx.fillRect(baseX + (dir > 0 ? 18 : -20), 6, 2, 244);

        // Sulur S baroque halus & titik filigri
        ctx.strokeStyle = 'rgba(246, 212, 108, 0.90)';
        ctx.lineWidth = 1.6;
        for (let y = 16; y < 240; y += 22) {
            ctx.beginPath();
            ctx.moveTo(baseX + dir * 4, y);
            ctx.bezierCurveTo(baseX + dir * 14, y + 2, baseX + dir * 15, y + 11, baseX + dir * 7, y + 12);
            ctx.bezierCurveTo(baseX + dir * 15, y + 13, baseX + dir * 16, y + 20, baseX + dir * 6, y + 22);
            ctx.stroke();

            ctx.fillStyle = '#fae084';
            ctx.beginPath();
            ctx.arc(baseX + dir * 12, y + 6, 1.4, 0, Math.PI * 2);
            ctx.arc(baseX + dir * 12, y + 17, 1.4, 0, Math.PI * 2);
            ctx.fill();
        }
    };
    drawBaroqueScrollEdge(2, 1);
    drawBaroqueScrollEdge(254, -1);

    // Ornamen sulur emas kecil di punggung atas
    ctx.strokeStyle = 'rgba(242, 204, 98, 0.56)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(96, 48);
    ctx.quadraticCurveTo(128, 66, 160, 48);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

function createCuffFiligreeTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#8b4e24';
    ctx.fillRect(0, 0, 128, 64);

    ctx.fillStyle = '#e8c156';
    ctx.fillRect(0, 0, 128, 8);
    ctx.fillRect(0, 56, 128, 8);

    ctx.strokeStyle = 'rgba(246, 212, 106, 0.88)';
    ctx.lineWidth = 1.8;
    for (let x = 0; x < 128; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x + 2, 32);
        ctx.bezierCurveTo(x + 8, 16, x + 16, 16, x + 22, 32);
        ctx.bezierCurveTo(x + 16, 48, x + 8, 48, x + 2, 32);
        ctx.stroke();
        ctx.fillStyle = '#fae084';
        ctx.beginPath();
        ctx.arc(x + 12, 32, 2.2, 0, Math.PI * 2);
        ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createWhiteSkirtPleatTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#e8eef5');
    grad.addColorStop(0.6, '#f6f9fd');
    grad.addColorStop(1, '#dae4f0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    for (let x = 0; x < 128; x += 16) {
        ctx.fillStyle = 'rgba(116, 134, 162, 0.16)';
        ctx.fillRect(x, 0, 5, 128);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillRect(x + 5, 0, 4, 128);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(2, 1);
    tex.needsUpdate = true;
    return tex;
}

function createBernadetteSparkTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.30, 'rgba(255, 232, 156, 0.92)');
    grad.addColorStop(0.68, 'rgba(228, 174, 62, 0.40)');
    grad.addColorStop(1, 'rgba(228, 174, 62, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createBernadetteMaterials() {
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xf0cab0, emissive: 0xf0cab0, emissiveIntensity: 0.09 });
    const neckSkinMat = new THREE.MeshLambertMaterial({ color: 0xd9ad90, emissive: 0xd9ad90, emissiveIntensity: 0.08 });
    const faceTex = createBernadetteFaceTexture();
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
            color: 0x65381e, emissive: 0x281308, emissiveIntensity: 0.22, roughness: 0.68, metalness: 0.04, side: THREE.DoubleSide,
        }),
        hairHighlightMat: new THREE.MeshStandardMaterial({
            color: 0x7c4828, emissive: 0x32190a, emissiveIntensity: 0.22, roughness: 0.62, metalness: 0.05, side: THREE.DoubleSide,
        }),
        hairInnerMat: new THREE.MeshStandardMaterial({
            color: 0x522b15, emissive: 0x200f06, emissiveIntensity: 0.20, roughness: 0.76, metalness: 0.03, side: THREE.DoubleSide,
        }),
        hatLeatherMat: new THREE.MeshLambertMaterial({
            color: 0x381e10, emissive: 0x160b05, emissiveIntensity: 0.18, side: THREE.DoubleSide,
        }),
        hatCrownMat: new THREE.MeshLambertMaterial({
            color: 0x2a150a, emissive: 0x100703, emissiveIntensity: 0.16, flatShading: true,
        }),
        plumeWhiteMat: new THREE.MeshStandardMaterial({
            color: 0xf8fafe, emissive: 0x7c8696, emissiveIntensity: 0.22, roughness: 0.52, metalness: 0.03, side: THREE.DoubleSide,
        }),
        plumeShadowMat: new THREE.MeshStandardMaterial({
            color: 0xdfe6f2, emissive: 0x626c7e, emissiveIntensity: 0.20, roughness: 0.58, metalness: 0.03, side: THREE.DoubleSide,
        }),
        coatCognacMat: new THREE.MeshLambertMaterial({
            color: 0x8c5027, emissive: 0x381e0c, emissiveIntensity: 0.18,
            side: THREE.DoubleSide, shadowSide: THREE.FrontSide,
        }),
        coatUpperTexMat: new THREE.MeshLambertMaterial({
            color: 0xffffff, map: createBernadetteUpperCoatTexture(), emissive: 0x381e0c, emissiveIntensity: 0.18,
            side: THREE.DoubleSide, shadowSide: THREE.FrontSide,
        }),
        coatTailTexMat: new THREE.MeshLambertMaterial({
            color: 0xffffff, map: createBernadetteCoatTexture(), emissive: 0x381e0c, emissiveIntensity: 0.18,
            side: THREE.DoubleSide, shadowSide: THREE.FrontSide,
        }),
        cuffFiligreeMat: new THREE.MeshLambertMaterial({
            color: 0xffffff, map: createCuffFiligreeTexture(), emissive: 0x381e0c, emissiveIntensity: 0.18, side: THREE.DoubleSide,
        }),
        shirtWhiteMat: new THREE.MeshLambertMaterial({ color: 0xf4f6fa, emissive: 0x5e6573, emissiveIntensity: 0.15, side: THREE.DoubleSide }),
        blousePleatMat: new THREE.MeshLambertMaterial({
            color: 0xffffff, map: createBlousePleatTexture(), emissive: 0x5c6472, emissiveIntensity: 0.15,
        }),
        vestNavyMat: new THREE.MeshLambertMaterial({ color: 0x1c3455, emissive: 0x0b1626, emissiveIntensity: 0.18 }),
        skirtWhiteMat: new THREE.MeshLambertMaterial({
            color: 0xffffff, map: createWhiteSkirtPleatTexture(), emissive: 0x566070, emissiveIntensity: 0.15,
            side: THREE.DoubleSide, shadowSide: THREE.FrontSide,
        }),
        skirtSlateBlueMat: new THREE.MeshLambertMaterial({
            color: 0x628ec4, emissive: 0x20354e, emissiveIntensity: 0.18,
            side: THREE.DoubleSide, shadowSide: THREE.FrontSide,
        }),
        pantsCharcoalMat: new THREE.MeshLambertMaterial({ color: 0x4b5563, emissive: 0x1a1e24, emissiveIntensity: 0.16, flatShading: true }),
        beltLeatherMat: new THREE.MeshLambertMaterial({ color: 0x452817, emissive: 0x1c0f08, emissiveIntensity: 0.16, flatShading: true }),
        brassGoldMat: new THREE.MeshStandardMaterial({
            color: 0xeac254, metalness: 0.78, roughness: 0.24, emissive: 0x7a5a14, emissiveIntensity: 0.32,
        }),
        silverMetalMat: new THREE.MeshStandardMaterial({
            color: 0xe8eef6, metalness: 0.88, roughness: 0.18, emissive: 0x647488, emissiveIntensity: 0.30,
        }),
        sapphireGemMat: new THREE.MeshStandardMaterial({
            color: 0x4f86f7, emissive: 0x1d4ed8, emissiveIntensity: 0.92, roughness: 0.15, metalness: 0.25,
        }),
        bootLeatherMat: new THREE.MeshLambertMaterial({ color: 0x4b2f1e, emissive: 0x1d110a, emissiveIntensity: 0.15, flatShading: true }),
        bootCuffMat: new THREE.MeshLambertMaterial({ color: 0x5e3b26, emissive: 0x24140c, emissiveIntensity: 0.15, flatShading: true }),
        bootSoleMat: new THREE.MeshLambertMaterial({ color: 0x28170e, flatShading: true }),
        rapierSteelMat: new THREE.MeshStandardMaterial({
            color: 0xf4f7fb, metalness: 0.92, roughness: 0.14, emissive: 0x6b7c93, emissiveIntensity: 0.36,
        }),
        rapierGripMat: new THREE.MeshLambertMaterial({ color: 0x1b2b42, flatShading: true }),
        gunmetalMat: new THREE.MeshStandardMaterial({
            color: 0x263140, metalness: 0.88, roughness: 0.24, emissive: 0x0f172a, emissiveIntensity: 0.18,
        }),
        mahoganyWoodMat: new THREE.MeshLambertMaterial({
            color: 0x5c2414, emissive: 0x220c06, emissiveIntensity: 0.14, flatShading: true,
        }),
        holsterLeatherMat: new THREE.MeshLambertMaterial({
            color: 0x361c0d, emissive: 0x140a04, emissiveIntensity: 0.15, flatShading: true,
        }),
        sparklePointsMat: new THREE.PointsMaterial({
            size: 0.088, map: createBernadetteSparkTexture(), vertexColors: true, transparent: true,
            opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false,
        }),
    };
}

function getBernadetteMaterials(): BernadetteMaterialPalette {
    if (!cachedBernadetteMaterials) cachedBernadetteMaterials = createBernadetteMaterials();
    return cachedBernadetteMaterials;
}

function buildBernadetteInnerHairWrapGeo(): THREE.BufferGeometry {
    const height = 0.205;
    const geo = new THREE.CylinderGeometry(1.0, 1.0, height, 26, 6, true, Math.PI * 0.24, Math.PI * 1.52);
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
        const maxAxis = Math.max(Math.abs(ux), Math.abs(uz)) || 1;
        const bx = ux / maxAxis;
        const bz = uz / maxAxis;
        const cornerRound = 1.0 - 0.12 * (bx * bx * bz * bz);
        const halfW = 0.132 * (1.0 + 0.03 * tY);
        const halfD = 0.128 * (uz < 0 ? 1.0 + 0.05 * tY : 1.0);
        y -= Math.max(0, -uz) * 0.042 * tY;
        pos.setXYZ(i, bx * halfW * cornerRound, y, bz * halfD * cornerRound);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

/**
 * Rambut Ikal Ramping & Mengalir Alami:
 * - Helaian tipis-elegan menempel rapi mengikuti kontur bahu & punggung (tidak mencuat ke belakang).
 * - Variasi panjang organik agar ujung rambut lembut natural, tidak kaku seperti sisik/cemara.
 */
function buildBernadetteSleekWavyHairGeos() {
    // 1. Poni menyamping halus di dahi bawah topi
    const foreheadWispsGeo = mergeParts([
        buildSculpted3DRibbonGeo({
            points: [[-0.030, 0.094, 0.112], [0.032, 0.076, 0.130], [0.090, 0.046, 0.120], [0.114, -0.012, 0.098]],
            width: 0.052, thickness: 0.018, outDir: [0.34, 0.18, 0.92], tubularSegments: 10, rootScale: 1.00,
        }),
        buildSculpted3DRibbonGeo({
            points: [[-0.032, 0.094, 0.112], [-0.074, 0.074, 0.126], [-0.106, 0.038, 0.114], [-0.118, -0.020, 0.092]],
            width: 0.048, thickness: 0.018, outDir: [-0.38, 0.18, 0.90], tubularSegments: 10, rootScale: 1.00,
        }),
        buildSculpted3DRibbonGeo({
            points: [[-0.018, 0.092, 0.118], [0.008, 0.062, 0.134], [0.030, 0.036, 0.128]],
            width: 0.024, thickness: 0.012, outDir: [0.14, 0.18, 0.98], tubularSegments: 8,
        }),
    ]);

    // 2. Rambut depan & samping ramping membingkai wajah lalu turun halus ke bahu (tidak tebal/mengembang kaku!)
    const frontMainParts: THREE.BufferGeometry[] = [];
    const frontHiParts: THREE.BufferGeometry[] = [];

    for (const sgn of [-1, 1]) {
        // Bingkai pipi tipis-lembut mengikuti rahang
        frontMainParts.push(
            buildSculpted3DRibbonGeo({
                points: [
                    [sgn * 0.088, 0.092, 0.094],
                    [sgn * 0.120, 0.024, 0.100],
                    [sgn * 0.114, -0.064, 0.094],
                    [sgn * 0.128, -0.148, 0.098],
                    [sgn * 0.146, -0.228, 0.090],
                ],
                width: 0.052, thickness: 0.020, outDir: [sgn * 0.66, 0.08, 0.74], tubularSegments: 13, taperExp: 0.90,
            }),
            // Jembatan telinga ramping meluncur mulus ke belakang bahu
            buildSculpted3DRibbonGeo({
                points: [
                    [sgn * 0.112, 0.090, 0.036],
                    [sgn * 0.140, -0.004, 0.022],
                    [sgn * 0.150, -0.118, 0.008],
                    [sgn * 0.168, -0.226, -0.032],
                    [sgn * 0.156, -0.336, -0.064],
                ],
                width: 0.082, thickness: 0.026, outDir: [sgn * 0.92, 0.06, 0.30], tubularSegments: 14, taperExp: 0.84,
            }),
            // Lapisan sisi belakang menyatu erat ke tirai punggung
            buildSculpted3DRibbonGeo({
                points: [
                    [sgn * 0.118, 0.090, -0.026],
                    [sgn * 0.148, -0.014, -0.058],
                    [sgn * 0.166, -0.140, -0.088],
                    [sgn * 0.178, -0.260, -0.120],
                    [sgn * 0.158, -0.376, -0.132],
                ],
                width: 0.088, thickness: 0.028, outDir: [sgn * 0.78, 0.06, -0.62], tubularSegments: 14, taperExp: 0.84,
            })
        );

        // Ikal S-wave ramping turun di depan dada kanan-kiri
        frontHiParts.push(
            buildSculpted3DRibbonGeo({
                points: [
                    [sgn * 0.100, 0.088, 0.072],
                    [sgn * 0.132, -0.004, 0.076],
                    [sgn * 0.142, -0.114, 0.088],
                    [sgn * 0.156, -0.214, 0.084],
                    [sgn * 0.134, -0.304, 0.096],
                ],
                width: 0.060, thickness: 0.022, outDir: [sgn * 0.72, 0.06, 0.68], tubularSegments: 13, taperExp: 0.88,
            })
        );
    }

    // 3. Tirai dalam punggung halus & tipis yang memeluk kontur mantel (z ~ -0.068 s/d -0.074 lokal, bebas rongga!)
    const backUnderGeo = new THREE.BoxGeometry(0.245, 0.42, 0.018, 16, 12, 1);
    const uPos = backUnderGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < uPos.count; i++) {
        let x = uPos.getX(i);
        let y = uPos.getY(i);
        let z = uPos.getZ(i);
        const tY = THREE.MathUtils.clamp((0.21 - y) / 0.42, 0, 1);
        const nx = x / 0.1225;

        const flareW =
            tY < 0.62 ? THREE.MathUtils.lerp(0.92, 1.30, tY / 0.62) : THREE.MathUtils.lerp(1.30, 1.06, (tY - 0.62) / 0.38);
        x = x * flareW + Math.sin(tY * Math.PI * 2.0) * 0.008 * nx;

        // Mengikuti lekuk punggung mantel secara lembut: keluar tipis di belikat lalu turun lurus di pinggang
        const cupZ = 0.034 * (1.0 - nx * nx * 0.96);
        const drapeZ = -0.058 * Math.pow(tY, 0.72) + Math.sin(tY * Math.PI * 2.2) * 0.008 * tY;
        z = z * (1.0 - 0.45 * tY) + cupZ + drapeZ;

        if (tY > 0.72) {
            const et = (tY - 0.72) / 0.28;
            y -= 0.052 * (1.0 - nx * nx * 0.85) * et;
        }
        uPos.setXYZ(i, x, y - 0.165, z - 0.004);
    }
    uPos.needsUpdate = true;
    backUnderGeo.computeVertexNormals();

    // 4. 7 Helaian Utama Punggung Berombak Alami (panjang organik asimetris, menempel lembut dekat punggung)
    const backMidSpecs = [
        { x0: -0.110, x1: -0.142, x2: -0.158, xTip: -0.140, yTip: -0.39, z1: -0.030, z2: -0.068, zTip: -0.072, w: 0.088 },
        { x0: -0.074, x1: -0.098, x2: -0.086, xTip: -0.104, yTip: -0.45, z1: -0.036, z2: -0.076, zTip: -0.082, w: 0.092 },
        { x0: -0.036, x1: -0.050, x2: -0.034, xTip: -0.048, yTip: -0.49, z1: -0.040, z2: -0.082, zTip: -0.086, w: 0.096 },
        { x0: 0.000, x1: 0.012, x2: -0.010, xTip: 0.006, yTip: -0.51, z1: -0.042, z2: -0.084, zTip: -0.088, w: 0.098 },
        { x0: 0.036, x1: 0.050, x2: 0.034, xTip: 0.048, yTip: -0.48, z1: -0.040, z2: -0.082, zTip: -0.086, w: 0.096 },
        { x0: 0.074, x1: 0.098, x2: 0.086, xTip: 0.104, yTip: -0.44, z1: -0.036, z2: -0.076, zTip: -0.082, w: 0.092 },
        { x0: 0.110, x1: 0.142, x2: 0.158, xTip: 0.140, yTip: -0.38, z1: -0.030, z2: -0.068, zTip: -0.072, w: 0.088 },
    ];
    const backMidParts = backMidSpecs.map((s) =>
        buildSculpted3DRibbonGeo({
            points: [
                [s.x0, 0.082, -0.006],
                [s.x1, -0.052, s.z1],
                [s.x2, -0.210, s.z2],
                [s.x1 * 1.02, s.yTip + 0.095, s.zTip - 0.004],
                [s.xTip, s.yTip, s.zTip],
            ],
            width: s.w, thickness: 0.024, outDir: [s.x0 * 1.8, 0.08, -1.0], tubularSegments: 14, taperExp: 0.72, minTipScale: 0.08,
        })
    );

    // 5. 5 Helaian Highlight S-Wave Tipis Organik (panjang bervariasi tidak sejajar baris -> bebas efek sisik!)
    const backOuterSpecs = [
        { x0: -0.088, x1: -0.116, x2: -0.102, xTip: -0.122, yTip: -0.27, zTip: -0.084, w: 0.062 },
        { x0: -0.044, x1: -0.060, x2: -0.042, xTip: -0.056, yTip: -0.35, zTip: -0.094, w: 0.066 },
        { x0: 0.002, x1: -0.010, x2: 0.014, xTip: -0.004, yTip: -0.39, zTip: -0.098, w: 0.068 },
        { x0: 0.046, x1: 0.062, x2: 0.044, xTip: 0.060, yTip: -0.33, zTip: -0.092, w: 0.064 },
        { x0: 0.088, x1: 0.114, x2: 0.100, xTip: 0.118, yTip: -0.26, zTip: -0.082, w: 0.060 },
    ];
    const backOuterParts = backOuterSpecs.map((s) =>
        buildSculpted3DRibbonGeo({
            points: [
                [s.x0, 0.082, -0.014],
                [s.x1, -0.044, -0.044],
                [s.x2, s.yTip * 0.56, s.zTip + 0.014],
                [s.xTip, s.yTip, s.zTip],
            ],
            width: s.w, thickness: 0.017, outDir: [s.x0 * 1.8, 0.12, -1.0], tubularSegments: 13, taperExp: 0.78, minTipScale: 0.06,
        })
    );

    return {
        foreheadWispsGeo,
        frontMainGeo: mergeParts(frontMainParts),
        frontHiGeo: mergeParts(frontHiParts),
        backInnerGeo: backUnderGeo,
        backMidGeo: mergeParts(backMidParts),
        backOuterGeo: mergeParts(backOuterParts),
    };
}

/**
 * Topi Tricorne Baroque Megah + Kipas Bulu Ostrich Putih Menyatu Lembut (bebas bentuk sisir/cakar!)
 */
function buildBernadetteTricorneHatGeos() {
    const crownGeo = new THREE.CylinderGeometry(0.152, 0.180, 0.098, 20);

    const getBrimHeightAtAngle = (ang: number): number => {
        const a = Math.abs(normalizeAngle(ang));
        return (
            0.078 +
            Math.exp(-Math.pow(a / 0.25, 2)) * 0.142 +
            Math.exp(-Math.pow((a - 0.84) / 0.24, 2)) * 0.104 +
            Math.exp(-Math.pow((Math.PI - a) / 0.56, 2)) * 0.044
        );
    };

    const getBrimPoint = (ang: number, tY: number): THREE.Vector3 => {
        const a = Math.abs(normalizeAngle(ang));
        const h = getBrimHeightAtAngle(ang);
        const rTop =
            0.220 +
            Math.exp(-Math.pow(a / 0.88, 2)) * 0.062 +
            Math.exp(-Math.pow((a - 1.72) / 0.52, 2)) * -0.012 +
            Math.exp(-Math.pow((Math.PI - a) / 0.76, 2)) * 0.028;
        const r = THREE.MathUtils.lerp(0.184, rTop, Math.pow(tY, 0.82));
        return new THREE.Vector3(Math.sin(ang) * r * 1.04, tY * h, Math.cos(ang) * r * 1.08);
    };

    const segAng = 60;
    const segH = 8;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let iy = 0; iy <= segH; iy++) {
        const tY = iy / segH;
        for (let ia = 0; ia <= segAng; ia++) {
            const u = ia / segAng;
            const p = getBrimPoint(u * Math.PI * 2, tY);
            positions.push(p.x, p.y, p.z);
            uvs.push(u, tY);
        }
    }
    const stride = segAng + 1;
    for (let iy = 0; iy < segH; iy++) {
        for (let ia = 0; ia < segAng; ia++) {
            const a = iy * stride + ia;
            const b = (iy + 1) * stride + ia;
            indices.push(a, a + 1, b, b, a + 1, b + 1);
        }
    }

    const brimWallGeo = new THREE.BufferGeometry();
    brimWallGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    brimWallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    brimWallGeo.setIndex(indices);
    brimWallGeo.computeVertexNormals();

    const baseFloor = new THREE.CylinderGeometry(0.188, 0.188, 0.012, 20);
    baseFloor.scale(1.04, 1.0, 1.08);
    baseFloor.translate(0, 0.004, 0);
    const brimContinuousGeo = mergeParts([brimWallGeo, baseFloor]);

    const rimPts: THREE.Vector3[] = [];
    for (let i = 0; i < 60; i++) {
        const p = getBrimPoint((i / 60) * Math.PI * 2, 1.0);
        p.x *= 1.01;
        p.z *= 1.01;
        rimPts.push(p);
    }
    const continuousGoldRim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true), 76, 0.011, 6, true);

    const pMid = getBrimPoint(0, 0.56);
    const crestSpear = new THREE.OctahedronGeometry(0.024, 0);
    crestSpear.scale(0.75, 2.35, 0.45);
    crestSpear.translate(pMid.x, pMid.y + 0.010, pMid.z + 0.009);

    const crestHalo = new THREE.TorusGeometry(0.032, 0.005, 6, 16);
    crestHalo.scale(0.85, 1.30, 1.0);
    crestHalo.translate(pMid.x, pMid.y - 0.004, pMid.z + 0.007);

    const trimParts: THREE.BufferGeometry[] = [continuousGoldRim, crestSpear, crestHalo];
    for (const side of [-1, 1]) {
        const ptsLow = [getBrimPoint(side * 0.05, 0.16), getBrimPoint(side * 0.46, 0.42), getBrimPoint(side * 0.84, 0.88)];
        ptsLow.forEach((p) => p.multiplyScalar(1.024));
        trimParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsLow), 12, 0.0068, 5, false));

        const ptsMid = [getBrimPoint(side * 0.12, 0.76), getBrimPoint(side * 0.44, 0.64), getBrimPoint(side * 0.76, 0.80)];
        ptsMid.forEach((p) => p.multiplyScalar(1.024));
        trimParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsMid), 10, 0.0058, 5, false));

        const pWing = getBrimPoint(side * 0.48, 0.44);
        const jewel = new THREE.OctahedronGeometry(0.014, 0);
        jewel.scale(0.8, 1.3, 0.6);
        jewel.translate(pWing.x * 1.03, pWing.y, pWing.z * 1.03);
        trimParts.push(jewel);
    }
    const goldTrimGeo = mergeParts(trimParts);

    const chainStart = getBrimPoint(-0.88, 0.14);
    const chainCurve = new THREE.CatmullRomCurve3([
        chainStart,
        new THREE.Vector3(chainStart.x - 0.018, -0.052, chainStart.z - 0.018),
        new THREE.Vector3(chainStart.x - 0.020, -0.114, chainStart.z - 0.034),
    ]);
    const chainCharm = new THREE.OctahedronGeometry(0.012, 0);
    chainCharm.scale(0.85, 1.45, 0.85);
    chainCharm.translate(chainStart.x - 0.020, -0.126, chainStart.z - 0.034);
    const sideChainGeo = mergeParts([new THREE.TubeGeometry(chainCurve, 10, 0.0026, 4, false), chainCharm]);

    // Rumpun Bulu Ostrich Putih Menyatu Lembut: 1 badan utama tebal melengkung + 3 helai pelapis rapat
    const plumesMainGeo = mergeParts([
        // Badan bulu utama lebar & padat melengkung anggun ke atas-belakang
        buildSculpted3DRibbonGeo({
            points: [[-0.098, 0.084, -0.048], [-0.188, 0.236, -0.132], [-0.268, 0.214, -0.244], [-0.276, 0.042, -0.308]],
            width: 0.210, thickness: 0.068, outDir: [-0.62, 0.58, -0.52], tubularSegments: 16, rootScale: 0.50, peakPos: 0.48, taperExp: 0.72, minTipScale: 0.06,
        }),
        // Lapisan atas lembut sedikit lebih tinggi & melengkung rapat di atas badan utama
        buildSculpted3DRibbonGeo({
            points: [[-0.092, 0.090, -0.060], [-0.168, 0.262, -0.154], [-0.234, 0.248, -0.264], [-0.236, 0.098, -0.326]],
            width: 0.168, thickness: 0.048, outDir: [-0.52, 0.64, -0.56], tubularSegments: 15, rootScale: 0.48, peakPos: 0.50, taperExp: 0.76, minTipScale: 0.05,
        }),
    ]);

    const plumesShadowGeo = mergeParts([
        // Lapisan pelapis samping-bawah menempel rapat (hanya memberi tekstur bulu lembut, tidak terpisah seperti sisir)
        buildSculpted3DRibbonGeo({
            points: [[-0.112, 0.078, -0.034], [-0.206, 0.204, -0.106], [-0.286, 0.168, -0.208], [-0.296, 0.004, -0.268]],
            width: 0.164, thickness: 0.046, outDir: [-0.74, 0.48, -0.46], tubularSegments: 15, rootScale: 0.48, peakPos: 0.46, taperExp: 0.76, minTipScale: 0.05,
        }),
        // Ujung kecil memanjang lembut di belakang
        buildSculpted3DRibbonGeo({
            points: [[-0.094, 0.082, -0.058], [-0.180, 0.222, -0.146], [-0.254, 0.190, -0.258], [-0.260, 0.008, -0.328]],
            width: 0.144, thickness: 0.042, outDir: [-0.58, 0.54, -0.60], tubularSegments: 14, rootScale: 0.46, peakPos: 0.46, taperExp: 0.78, minTipScale: 0.04,
        }),
    ]);

    return { crownGeo, brimContinuousGeo, goldTrimGeo, sideChainGeo, plumesMainGeo, plumesShadowGeo };
}

/** Mantel Kapten Ramping Berbordir Emas Halus (bebas kotak lapel yang menimpa bordir) */
function buildTailoredCaptainJacketGeos() {
    const height = 0.45;
    const halfH = height * 0.5;
    const segR = 28;
    const segH = 10;

    const getGapAtT = (tY: number) =>
        tY < 0.72 ? THREE.MathUtils.lerp(0.58, 0.28, Math.pow(tY / 0.72, 0.85)) : THREE.MathUtils.lerp(0.28, 0.42, (tY - 0.72) / 0.28);

    const getRadiusAtT = (tY: number) => {
        if (tY < 0.28) return THREE.MathUtils.lerp(0.166, 0.180, tY / 0.28);
        if (tY < 0.70) return THREE.MathUtils.lerp(0.180, 0.148, (tY - 0.28) / 0.42);
        return THREE.MathUtils.lerp(0.148, 0.192, (tY - 0.70) / 0.30);
    };

    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let iy = 0; iy <= segH; iy++) {
        const tY = iy / segH;
        const y = halfH - tY * height;
        const gap = getGapAtT(tY);
        const rBase = getRadiusAtT(tY);
        const thetaLen = Math.PI * 2 - gap * 2;
        for (let ix = 0; ix <= segR; ix++) {
            const u = ix / segR;
            const ang = gap + u * thetaLen;
            positions.push(Math.sin(ang) * rBase * 1.07, y, Math.cos(ang) * rBase * 0.88);
            uvs.push(u, 1 - tY);
        }
    }
    const stride = segR + 1;
    for (let iy = 0; iy < segH; iy++) {
        for (let ix = 0; ix < segR; ix++) {
            const a = iy * stride + ix;
            const b = (iy + 1) * stride + ix;
            indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
    }

    const upperShellGeo = new THREE.BufferGeometry();
    upperShellGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    upperShellGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    upperShellGeo.setIndex(indices);
    upperShellGeo.computeVertexNormals();

    const borderParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 8; k++) {
            const tY = k / 8;
            const ang = side * getGapAtT(tY);
            const rBase = getRadiusAtT(tY) + 0.004;
            pts.push(new THREE.Vector3(Math.sin(ang) * rBase * 1.07, halfH - tY * height, Math.cos(ang) * rBase * 0.88));
        }
        borderParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.009, 6, false));

        for (let b = 1; b <= 6; b++) {
            const tY = b / 7.5;
            const ang = side * (getGapAtT(tY) + 0.14);
            const rBase = getRadiusAtT(tY) + 0.006;
            const stud = new THREE.OctahedronGeometry(0.0085, 0);
            stud.scale(1.1, 0.9, 0.6);
            stud.translate(Math.sin(ang) * rBase * 1.07, halfH - tY * height, Math.cos(ang) * rBase * 0.88);
            borderParts.push(stud);
        }
    }

    return {
        upperShellGeo,
        frontGoldBorderGeo: mergeParts(borderParts),
    };
}

function buildFrontCorsetLacingGeo(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    const topTrim = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.072, 0.072, 0.122),
        new THREE.Vector3(0.0, 0.056, 0.128),
        new THREE.Vector3(0.072, 0.072, 0.122),
    ]);
    parts.push(new THREE.TubeGeometry(topTrim, 10, 0.0048, 5, false));

    const rows = [
        { yTop: 0.050, yBot: 0.006, zTop: 0.114, zBot: 0.104, w: 0.032 },
        { yTop: 0.006, yBot: -0.040, zTop: 0.104, zBot: 0.095, w: 0.028 },
        { yTop: -0.040, yBot: -0.088, zTop: 0.095, zBot: 0.092, w: 0.026 },
        { yTop: -0.088, yBot: -0.136, zTop: 0.092, zBot: 0.102, w: 0.028 },
    ];
    for (const r of rows) {
        parts.push(
            new THREE.TubeGeometry(
                new THREE.CatmullRomCurve3([new THREE.Vector3(-r.w, r.yTop, r.zTop), new THREE.Vector3(r.w, r.yBot, r.zBot)]),
                4, 0.0032, 4, false
            ),
            new THREE.TubeGeometry(
                new THREE.CatmullRomCurve3([new THREE.Vector3(r.w, r.yTop, r.zTop), new THREE.Vector3(-r.w, r.yBot, r.zBot)]),
                4, 0.0032, 4, false
            )
        );
    }
    return mergeParts(parts);
}

/** Sistem rok 3 lapis: ekor mantel lebih ramping-anggun + rok putih & biru swallowtail berkibar */
function buildBernadette3LayerSkirtSystem() {
    const height = 0.56;
    const halfH = height * 0.5;
    const gapFront = 0.66;

    const coatTailsGeo = new THREE.CylinderGeometry(1.0, 1.0, height, 32, 6, true, gapFront, Math.PI * 2 - gapFront * 2);
    const cPos = coatTailsGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cPos.count; i++) {
        const ang = normalizeAngle(Math.atan2(cPos.getX(i), cPos.getZ(i)));
        let y = cPos.getY(i);
        const tY = THREE.MathUtils.clamp((halfH - y) / height, 0, 1);
        const rx = THREE.MathUtils.lerp(0.206, 0.414, Math.pow(tY, 0.88));
        const rz = THREE.MathUtils.lerp(0.172, 0.312, Math.pow(tY, 0.88));
        const distBack = Math.PI - Math.abs(ang);
        if (distBack < 0.60) y += Math.pow(1.0 - distBack / 0.60, 1.30) * 0.28 * tY;
        cPos.setXYZ(i, Math.sin(ang) * rx, y, Math.cos(ang) * rz);
    }
    cPos.needsUpdate = true;
    coatTailsGeo.computeVertexNormals();

    const edgeParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
        const ang = side * gapFront;
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 6; k++) {
            const tY = k / 6;
            const rx = THREE.MathUtils.lerp(0.208, 0.416, Math.pow(tY, 0.88));
            const rz = THREE.MathUtils.lerp(0.174, 0.314, Math.pow(tY, 0.88));
            pts.push(new THREE.Vector3(Math.sin(ang) * rx, halfH - tY * height, Math.cos(ang) * rz));
        }
        edgeParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.009, 5, false));
    }
    const coatGoldEdgeGeo = mergeParts(edgeParts);

    const whiteH = 0.68;
    const whiteHalfH = whiteH * 0.5;
    const whiteSkirtGeo = new THREE.CylinderGeometry(1.0, 1.0, whiteH, 48, 8, true, -0.22, Math.PI * 1.56);
    const wPos = whiteSkirtGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < wPos.count; i++) {
        const ang = normalizeAngle(Math.atan2(wPos.getX(i), wPos.getZ(i)));
        let y = wPos.getY(i);
        const tY = THREE.MathUtils.clamp((whiteHalfH - y) / whiteH, 0, 1);

        const peaks = [0.42, 1.48, 2.52, -2.42];
        let dropBoost = 0;
        for (const pAng of peaks) {
            const d = Math.abs(normalizeAngle(ang - pAng));
            dropBoost = Math.max(dropBoost, Math.exp(-Math.pow(d / 0.34, 2)));
        }

        const flareOut = 1.0 + dropBoost * 0.10 * Math.pow(tY, 1.4);
        const rx = THREE.MathUtils.lerp(0.168, 0.344, Math.pow(tY, 0.88)) * flareOut;
        const rz = THREE.MathUtils.lerp(0.138, 0.258, Math.pow(tY, 0.88)) * flareOut;

        if (Math.cos(ang) > 0 && Math.sin(ang) < 0.26) {
            y += Math.max(0, (0.26 - Math.sin(ang)) / 0.68) * 0.26 * tY;
        }
        if (tY > 0.55) {
            const et = (tY - 0.55) / 0.45;
            y += (0.145 - dropBoost * 0.235) * et;
        }
        wPos.setXYZ(i, Math.sin(ang) * rx, y, Math.cos(ang) * rz);
    }
    wPos.needsUpdate = true;
    whiteSkirtGeo.computeVertexNormals();

    const blueH = 0.70;
    const blueHalfH = blueH * 0.5;
    const blueSkirtGeo = new THREE.CylinderGeometry(1.0, 1.0, blueH, 44, 8, true, 0.10, Math.PI * 1.62);
    const bPos = blueSkirtGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bPos.count; i++) {
        const ang = normalizeAngle(Math.atan2(bPos.getX(i), bPos.getZ(i)));
        let y = bPos.getY(i);
        const tY = THREE.MathUtils.clamp((blueHalfH - y) / blueH, 0, 1);

        const peaks = [0.85, 2.02, 2.95, -1.92];
        let dropBoost = 0;
        for (const pAng of peaks) {
            const d = Math.abs(normalizeAngle(ang - pAng));
            dropBoost = Math.max(dropBoost, Math.exp(-Math.pow(d / 0.36, 2)));
        }

        const flareOut = 1.0 + dropBoost * 0.08 * Math.pow(tY, 1.4);
        const rx = THREE.MathUtils.lerp(0.146, 0.302, Math.pow(tY, 0.88)) * flareOut;
        const rz = THREE.MathUtils.lerp(0.118, 0.226, Math.pow(tY, 0.88)) * flareOut;

        if (tY > 0.55) {
            const et = (tY - 0.55) / 0.45;
            y += (0.135 - dropBoost * 0.220) * et;
        }
        bPos.setXYZ(i, Math.sin(ang) * rx, y, Math.cos(ang) * rz);
    }
    bPos.needsUpdate = true;
    blueSkirtGeo.computeVertexNormals();

    return { coatTailsGeo, coatGoldEdgeGeo, whiteSkirtGeo, blueSkirtGeo };
}
function buildLeftHipScabbard(mats: BernadetteMaterialPalette): THREE.Group {
    const scabbard = new THREE.Group();
    scabbard.name = 'BernadetteHipScabbard';
    scabbard.position.set(0.256, -0.238, -0.022);
    scabbard.rotation.set(0.84, 0.14, 0.26);

    const locket = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.060, 8), mats.brassGoldMat);
    locket.position.y = 0.02;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.013, 0.70, 8), mats.beltLeatherMat);
    shaft.position.y = -0.34;
    const midRing = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.019, 0.028, 8), mats.brassGoldMat);
    midRing.position.y = -0.22;
    const chapeTip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.005, 0.072, 8), mats.brassGoldMat);
    chapeTip.position.y = -0.71;

    const sheathedSocket = new THREE.Group();
    sheathedSocket.name = 'BernadetteSheathedSwordSocket';
    sheathedSocket.position.set(0, 0.08, 0);
    sheathedSocket.rotation.set(Math.PI, 0, 0);

    scabbard.add(locket, shaft, midRing, chapeTip, sheathedSocket);
    scabbard.userData.basePos = scabbard.position.clone();
    scabbard.userData.baseRot = scabbard.rotation.clone();
    disableMeshShadows(scabbard);
    return scabbard;
}

function createOrganicPalmGeo(isLeft: boolean): THREE.BufferGeometry {
    const curlDir = isLeft ? -1 : 1;
    const geo = new THREE.SphereGeometry(1, 14, 12);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i); // +1 = pergelangan, -1 = buku jari
        const vz = pos.getZ(i); // +1 = sisi jempol/telunjuk, -1 = sisi kelingking

        const t = THREE.MathUtils.clamp((1 - vy) * 0.5, 0, 1);

        // Lebar telapak meramping halus ke pergelangan dan melebar organik di buku jari
        const halfW = 0.024 + Math.sin(Math.pow(t, 0.72) * Math.PI * 0.78) * 0.0175;
        // Ketebalan pipih alami (bukan bola menggembung)
        const halfT = THREE.MathUtils.lerp(0.0175, 0.0125, t);

        let x = vx * halfT;
        let y = vy * 0.044;
        let z = vz * halfW;

        // Kontur lembut otot pangkal jempol (thenar) & cekungan telapak dalam
        if (vx * curlDir > 0) {
            const thumbPad = Math.max(0, vz - 0.12) * Math.max(0, 1 - Math.abs(vy - 0.05) * 1.4);
            x += curlDir * thumbPad * 0.0075;
            const palmHollow = Math.max(0, 1 - Math.abs(vy + 0.15) * 1.8) * Math.max(0, 1 - Math.abs(vz) * 1.4);
            x -= curlDir * palmHollow * 0.0028;
        }

        // Lengkungan anatomi buku jari (sisi kelingking sedikit lebih naik)
        if (vy < 0) {
            const pinkyLift = Math.max(0, -vz) * (-vy) * 0.007;
            y += pinkyLift;
        }

        pos.setXYZ(i, x, y, z);
    }

    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function createTaperedFingerGeo(rBase: number, rTip: number, len: number): THREE.BufferGeometry {
    const pts: THREE.Vector2[] = [];

    // Ujung bawah membulat (terletak di y = -len)
    for (let k = 0; k <= 4; k++) {
        const a = -Math.PI * 0.5 + (k / 4) * (Math.PI * 0.5);
        pts.push(new THREE.Vector2(Math.max(0.0002, Math.cos(a) * rTip), -len + Math.sin(a) * rTip));
    }

    // Batang jari meruncing mulus ke ujung
    pts.push(new THREE.Vector2(THREE.MathUtils.lerp(rTip, rBase, 0.52), -len * 0.5));

    // Pangkal sendi atas membulat tepat di y = 0 (menyambung mulus tanpa cekungan saat ditekuk)
    for (let k = 0; k <= 4; k++) {
        const a = (k / 4) * (Math.PI * 0.5);
        pts.push(new THREE.Vector2(Math.max(0.0002, Math.cos(a) * rBase), Math.sin(a) * rBase));
    }

    const geo = new THREE.LatheGeometry(pts, 10);
    geo.computeVertexNormals();
    return geo;
}

function buildBernadetteArticulatedHand(
    isLeft: boolean,
    mats: BernadetteMaterialPalette
): THREE.Group {
    const sign = isLeft ? 1 : -1;
    // Arah menekuk jari ke dalam telapak: kanan (+X -> +rotZ), kiri (-X -> -rotZ)
    const curlDir = -sign;

    const handVisual = new THREE.Group();
    handVisual.name = isLeft ? 'BernadetteLeftHandVisual' : 'BernadetteRightHandVisual';

    // Pergelangan ramping menyatu mulus di balik renda manset
    const wristGeo = createTaperedFingerGeo(0.022, 0.020, 0.024);
    const wristMesh = new THREE.Mesh(wristGeo, mats.skinMat);
    wristMesh.scale.set(0.84, 1.0, 1.05);
    wristMesh.position.set(0, 0.004, 0.004);
    handVisual.add(wristMesh);

    // Telapak tangan organik terpahat
    const palm = new THREE.Mesh(createOrganicPalmGeo(isLeft), mats.skinMat);
    palm.position.set(0, -0.042, 0.005);
    handVisual.add(palm);

    // 4 Jari meruncing halus mengikuti lengkungan alami buku jari (tanpa jeda sendi)
    const fingerSpecs = [
        { z: 0.030, y: -0.072, len: 0.056, r: 0.0086, spreadDir: -1.0, hasRing: !isLeft },
        { z: 0.011, y: -0.076, len: 0.062, r: 0.0088, spreadDir: -0.22, hasRing: false },
        { z: -0.009, y: -0.073, len: 0.056, r: 0.0084, spreadDir: 0.26, hasRing: isLeft },
        { z: -0.026, y: -0.066, len: 0.045, r: 0.0074, spreadDir: 0.95, hasRing: false },
    ];

    const fingerKnuckles: THREE.Group[] = [];
    const fingerTips: THREE.Group[] = [];
    const fingerSpreadDirs: number[] = [];

    for (const f of fingerSpecs) {
        const knuckle = new THREE.Group();
        knuckle.position.set(0, f.y, f.z);

        const seg1Len = f.len * 0.54;
        const seg2Len = f.len * 0.46;
        const rMid = f.r * 0.84;
        const rTip = f.r * 0.62;

        const seg1 = new THREE.Mesh(createTaperedFingerGeo(f.r, rMid, seg1Len), mats.skinMat);
        knuckle.add(seg1);

        // Aksen cincin emas ramping khas Bernadette
        if (f.hasRing) {
            const ringMesh = new THREE.Mesh(
                new THREE.TorusGeometry(f.r * 0.98, 0.0018, 6, 12),
                mats.brassGoldMat
            );
            ringMesh.rotation.x = Math.PI * 0.5;
            ringMesh.position.y = -seg1Len * 0.42;
            knuckle.add(ringMesh);
        }

        // Ruas ujung berpusat tepat di ujung ruas 1 dengan radius identik (rMid) -> 0 cekungan sendi
        const tipGroup = new THREE.Group();
        tipGroup.position.set(0, -seg1Len, 0);
        const seg2 = new THREE.Mesh(createTaperedFingerGeo(rMid, rTip, seg2Len), mats.skinMat);
        tipGroup.add(seg2);

        knuckle.add(tipGroup);
        handVisual.add(knuckle);

        fingerKnuckles.push(knuckle);
        fingerTips.push(tipGroup);
        fingerSpreadDirs.push(f.spreadDir);
    }

    // Ibu jari menyatu mulus dari otot pangkal telapak
    const thumbPivot = new THREE.Group();
    thumbPivot.position.set(curlDir * 0.008, -0.036, 0.033);
    thumbPivot.rotation.set(-0.46, 0, curlDir * 0.24);

    const thumbSeg1 = new THREE.Mesh(createTaperedFingerGeo(0.0102, 0.0084, 0.028), mats.skinMat);
    const thumbTip = new THREE.Group();
    thumbTip.position.set(0, -0.028, 0);
    const thumbSeg2 = new THREE.Mesh(createTaperedFingerGeo(0.0084, 0.0064, 0.022), mats.skinMat);
    thumbTip.add(thumbSeg2);

    thumbPivot.add(thumbSeg1, thumbTip);
    handVisual.add(thumbPivot);

    handVisual.userData = {
        curlDir,
        fingerKnuckles,
        fingerTips,
        fingerSpreadDirs,
        thumbPivot,
        thumbTip,
    };

    handVisual.scale.setScalar(1.24);
    handVisual.position.set(0, 0.006, 0);
    disableMeshShadows(handVisual);
    return handVisual;

}

function buildRightHipHolster(mats: BernadetteMaterialPalette): {
    holster: THREE.Group;
    holsteredSocket: THREE.Group;
} {
    const holster = new THREE.Group();
    holster.name = 'BernadetteHipHolster';
    holster.position.set(-0.270, -0.232, -0.084);
    holster.rotation.set(0.34, 0.16, -0.26);

    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.068, 0.072), mats.holsterLeatherMat);
    strap.position.set(0.014, 0.025, 0);

    const mouthCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.040, 0.034, 10),
        mats.brassGoldMat
    );
    mouthCollar.scale.set(0.84, 1.0, 1.32);
    mouthCollar.position.set(0, 0.014, 0.006);

    const pouchUpper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.040, 0.032, 0.165, 10),
        mats.holsterLeatherMat
    );
    pouchUpper.scale.set(0.82, 1.0, 1.28);
    pouchUpper.position.set(0, -0.078, 0.006);

    const midTrim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.034, 0.032, 0.018, 10),
        mats.brassGoldMat
    );
    midTrim.scale.set(0.84, 1.0, 1.30);
    midTrim.position.set(0, -0.088, 0.006);

    const pouchLower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.031, 0.022, 0.128, 10),
        mats.holsterLeatherMat
    );
    pouchLower.scale.set(0.82, 1.0, 1.22);
    pouchLower.position.set(0, -0.205, 0.005);

    const chapeTip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.010, 0.044, 8),
        mats.brassGoldMat
    );
    chapeTip.scale.set(0.84, 1.0, 1.18);
    chapeTip.position.set(0, -0.278, 0.004);

    const holsteredSocket = new THREE.Group();
    holsteredSocket.name = 'BernadetteHolsteredRevolverSocket';
    // Tepat 90° sejajar sumbu sarung (-Y) dan digeser ke z = -0.036 agar laras & silinder masuk persis di tengah sarung,
    // sementara gagang kayu mahoni mencuat rapi ke atas-belakang siap quick-draw.
    holsteredSocket.position.set(0, 0.030, -0.036);
    holsteredSocket.rotation.set(Math.PI * 0.5, 0, 0);

    holster.add(strap, mouthCollar, pouchUpper, midTrim, pouchLower, chapeTip, holsteredSocket);
    disableMeshShadows(holster);
    return { holster, holsteredSocket };
}

function buildBernadetteAstralRevolver(mats: BernadetteMaterialPalette): THREE.Group {
    const revolver = new THREE.Group();
    revolver.name = 'BernadetteAstralRevolver';

    // Frame & under-lug (gunmetal steel with gold engraving ribs)
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.056, 0.132), mats.gunmetalMat);
    frame.position.set(0, 0.024, 0.022);

    const frameTopRib = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.010, 0.118), mats.brassGoldMat);
    frameTopRib.position.set(0, 0.055, 0.024);

    // 6-slot astral revolver cylinder (fluted gunmetal + sapphire & gold inlay core)
    const cylinderCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.027, 0.027, 0.068, 12),
        mats.gunmetalMat
    );
    cylinderCore.rotation.x = Math.PI * 0.5;
    cylinderCore.position.set(0, 0.036, 0.030);

    const cylinderGoldBandFront = new THREE.Mesh(
        new THREE.TorusGeometry(0.027, 0.0035, 6, 16),
        mats.brassGoldMat
    );
    cylinderGoldBandFront.position.set(0, 0.036, 0.062);

    const cylinderGoldBandBack = new THREE.Mesh(
        new THREE.TorusGeometry(0.027, 0.0035, 6, 16),
        mats.brassGoldMat
    );
    cylinderGoldBandBack.position.set(0, 0.036, -0.002);

    const chamberParts: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI * 2) / 6;
        const cx = Math.cos(ang) * 0.019;
        const cy = 0.036 + Math.sin(ang) * 0.019;
        const flute = new THREE.Mesh(
            new THREE.CylinderGeometry(0.008, 0.008, 0.064, 6),
            i % 2 === 0 ? mats.brassGoldMat : mats.sapphireGemMat
        );
        flute.rotation.x = Math.PI * 0.5;
        flute.position.set(cx, cy, 0.030);
        chamberParts.push(flute);
    }

    // Long octagonal gunmetal barrel + gold top rib & muzzle collar
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.215, 8), mats.gunmetalMat);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.044, 0.185);

    const underLug = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.175), mats.gunmetalMat);
    underLug.position.set(0, 0.026, 0.165);

    const barrelGoldRib = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.008, 0.205), mats.brassGoldMat);
    barrelGoldRib.position.set(0, 0.058, 0.182);

    const barrelMidBand = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0032, 6, 12), mats.brassGoldMat);
    barrelMidBand.position.set(0, 0.044, 0.165);

    const muzzleCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.020, 8), mats.brassGoldMat);
    muzzleCollar.rotation.x = Math.PI * 0.5;
    muzzleCollar.position.set(0, 0.044, 0.285);

    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.014, 0.014), mats.brassGoldMat);
    frontSight.position.set(0, 0.066, 0.275);

    // Hammer & gold trigger guard
    const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.026, 0.018), mats.brassGoldMat);
    hammer.position.set(0, 0.058, -0.042);
    hammer.rotation.x = -0.45;

    const triggerGuard = new THREE.Mesh(new THREE.TorusGeometry(0.020, 0.0038, 6, 12), mats.brassGoldMat);
    triggerGuard.rotation.y = Math.PI * 0.5;
    triggerGuard.position.set(0, -0.008, 0.016);

    const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.018, 0.006), mats.brassGoldMat);
    trigger.position.set(0, -0.006, 0.016);
    trigger.rotation.x = 0.28;

    // Curved mahogany grip with brass pommel cap
    const gripUpper = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.068, 0.036), mats.mahoganyWoodMat);
    gripUpper.position.set(0, -0.026, -0.048);
    gripUpper.rotation.x = -0.36;

    const gripLower = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.056, 0.040), mats.mahoganyWoodMat);
    gripLower.position.set(0, -0.072, -0.070);
    gripLower.rotation.x = -0.52;

    const gripPommel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.022, 8), mats.brassGoldMat);
    gripPommel.scale.set(0.75, 1.0, 1.12);
    gripPommel.position.set(0, -0.100, -0.086);
    gripPommel.rotation.x = -0.52;

    // Exact muzzle socket at front tip of barrel
    const muzzleSocket = new THREE.Group();
    muzzleSocket.name = 'BernadetteRevolverMuzzleSocket';
    muzzleSocket.position.set(0, 0.044, 0.300);

    revolver.add(
        frame,
        frameTopRib,
        cylinderCore,
        cylinderGoldBandFront,
        cylinderGoldBandBack,
        ...chamberParts,
        barrel,
        underLug,
        barrelGoldRib,
        barrelMidBand,
        muzzleCollar,
        frontSight,
        hammer,
        triggerGuard,
        trigger,
        gripUpper,
        gripLower,
        gripPommel,
        muzzleSocket
    );
    disableMeshShadows(revolver);
    return revolver;
}

function buildScallopedCuffLaceGeo(): THREE.BufferGeometry {
    const geo = new THREE.CylinderGeometry(0.064, 0.078, 0.042, 24, 3, true);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);
        const ang = Math.atan2(x, z);
        const tY = THREE.MathUtils.clamp((0.021 - y) / 0.042, 0, 1);
        const wave = 1.0 + Math.cos(ang * 8.0) * 0.11 * tY;
        y -= Math.abs(Math.sin(ang * 4.0)) * 0.010 * tY;
        pos.setXYZ(i, x * wave, y, z * wave);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildSleekPirateBootFootGeo(): THREE.BufferGeometry {
    const geo = new THREE.BoxGeometry(0.148, 0.118, 0.282, 2, 2, 5);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);
        if (z > 0.01) {
            const tToe = THREE.MathUtils.clamp((z - 0.01) / 0.131, 0, 1);
            if (y > -0.02) y -= tToe * tToe * 0.044;
            x *= 1.0 - tToe * 0.22;
        }
        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildFoldedBootCuffGeo(): THREE.BufferGeometry {
    const geo = new THREE.CylinderGeometry(0.108, 0.094, 0.086, 12, 3, false);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);
        if (y > 0) y += (z > 0 ? 0.016 : -0.008) * (y / 0.043);
        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildVNeckBustBlouseGeo(): THREE.BufferGeometry {
    const height = 0.148;
    const halfH = height * 0.5;
    const geo = new THREE.CylinderGeometry(1.0, 1.0, height, 22, 12, true);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);
        if (Math.hypot(x, z) < 0.0001) continue;

        const ang = Math.atan2(x, z);
        const tY = THREE.MathUtils.clamp((halfH - y) / height, 0, 1);
        const frontness = Math.max(0, Math.cos(ang));

        const rx =
            tY < 0.55
                ? THREE.MathUtils.lerp(0.132, 0.140, tY / 0.55)
                : THREE.MathUtils.lerp(0.140, 0.122, (tY - 0.55) / 0.45);

        // Tetap menutup penuh hingga garis emas (tY = 0.88), lalu melandai halus masuk di balik korset
        let rz: number;
        if (tY < 0.45) {
            rz = THREE.MathUtils.lerp(0.100, 0.118, tY / 0.45);
        } else if (tY < 0.88) {
            rz = 0.118;
        } else {
            rz = THREE.MathUtils.lerp(0.118, 0.100, (tY - 0.88) / 0.12);
        }

        rz += 0.008 * Math.pow(frontness, 1.3) * Math.sin(tY * Math.PI);

        if (tY < 0.34 && frontness > 0) {
            const topFactor = (0.34 - tY) / 0.34;
            y -= Math.exp(-Math.pow(Math.sin(ang) / 0.45, 2)) * 0.036 * topFactor * frontness;
        }

        if (tY > 0.76 && frontness > 0) {
            const botFactor = (tY - 0.76) / 0.24;
            y -= Math.pow(frontness, 1.6) * 0.012 * botFactor;
        }

        pos.setXYZ(i, Math.sin(ang) * rx, y, Math.cos(ang) * rz);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function createBernadetteGeometries() {
    const hairCrownGeo = new THREE.SphereGeometry(0.142, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.54);
    hairCrownGeo.scale(0.96, 0.76, 0.96);

    const chestSkinVGeo = new THREE.CylinderGeometry(0.064, 0.094, 0.118, 12);
    chestSkinVGeo.scale(1.06, 1.0, 0.86);

    const pelvisShortsGeo = new THREE.CylinderGeometry(0.158, 0.172, 0.195, 14);
    pelvisShortsGeo.scale(1.10, 1.0, 0.90);

    const collarParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
        const flap = new THREE.BoxGeometry(0.026, 0.072, 0.132);
        flap.rotateY(side * 0.38);
        flap.rotateZ(-side * 0.30);
        flap.translate(side * 0.088, 0.228, 0.016);
        collarParts.push(flap);
    }
    const backCollar = new THREE.BoxGeometry(0.162, 0.066, 0.024);
    backCollar.translate(0, 0.232, -0.056);
    collarParts.push(backCollar);

    const jabotParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
        const lapel = new THREE.BoxGeometry(0.042, 0.130, 0.018);
        lapel.rotateZ(-side * 0.36);
        lapel.translate(side * 0.052, 0.138, 0.120);
        jabotParts.push(lapel);
    }

    // Rantai kalung emas melingkar halus di tulang selangka menuju liontin safir
    const necklaceChainGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.058, 0.246, 0.028),
            new THREE.Vector3(-0.044, 0.214, 0.088),
            new THREE.Vector3(0.000, 0.198, 0.104),
            new THREE.Vector3(0.044, 0.214, 0.088),
            new THREE.Vector3(0.058, 0.246, 0.028),
        ]),
        18, 0.0028, 5, false
    );

    const earringParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
        const stem = new THREE.CylinderGeometry(0.0022, 0.0022, 0.028, 5);
        stem.translate(side * 0.120, -0.048, 0.014);
        const drop = new THREE.OctahedronGeometry(0.0085, 0);
        drop.scale(0.85, 1.45, 0.85);
        drop.translate(side * 0.120, -0.068, 0.014);
        earringParts.push(stem, drop);
    }

    const hair = buildBernadetteSleekWavyHairGeos();
    const hat = buildBernadetteTricorneHatGeos();
    const jacket = buildTailoredCaptainJacketGeos();
    const skirts = buildBernadette3LayerSkirtSystem();

    const epauletteParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
        const ep = new THREE.BoxGeometry(0.068, 0.018, 0.104);
        ep.rotateZ(-side * 0.22);
        ep.translate(side * 0.174, 0.214, 0.004);
        epauletteParts.push(ep);

        const wing = new THREE.OctahedronGeometry(0.026, 0);
        wing.scale(1.16, 0.46, 1.56);
        wing.rotateZ(-side * 0.28);
        wing.translate(side * 0.198, 0.204, 0.004);
        epauletteParts.push(wing);
    }

    const belt1 = new THREE.CylinderGeometry(0.190, 0.198, 0.044, 18);
    belt1.scale(1.10, 1.0, 0.90);
    belt1.translate(0, -0.182, 0.004);
    const belt2 = new THREE.CylinderGeometry(0.196, 0.206, 0.036, 18);
    belt2.scale(1.12, 1.0, 0.92);
    belt2.rotateZ(-0.18);
    belt2.translate(0, -0.214, 0.006);

    const buckle = new THREE.BoxGeometry(0.052, 0.052, 0.022);
    buckle.translate(-0.022, -0.192, 0.184);

    const chainFrontUpper = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.048, -0.198, 0.184),
        new THREE.Vector3(-0.145, -0.236, 0.172),
        new THREE.Vector3(-0.228, -0.238, 0.058),
        new THREE.Vector3(-0.246, -0.220, -0.124),
    ]);
    const chainFrontLower = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.048, -0.212, 0.182),
        new THREE.Vector3(-0.152, -0.272, 0.170),
        new THREE.Vector3(-0.236, -0.264, 0.054),
        new THREE.Vector3(-0.248, -0.232, -0.120),
    ]);
    const chainBack = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.246, -0.222, -0.128),
        new THREE.Vector3(-0.112, -0.280, -0.224),
        new THREE.Vector3(0.068, -0.276, -0.222),
        new THREE.Vector3(0.222, -0.226, -0.150),
    ]);

    const strapLeatherParts: THREE.BufferGeometry[] = [];
    const strapBuckleParts: THREE.BufferGeometry[] = [];
    for (const sy of [-0.15, -0.24]) {
        const band = new THREE.CylinderGeometry(0.083, 0.079, 0.024, 10);
        band.translate(0, sy, 0);
        strapLeatherParts.push(band);
        const bkl = new THREE.BoxGeometry(0.024, 0.028, 0.018);
        bkl.translate(0, sy, 0.080);
        strapBuckleParts.push(bkl);
    } // <--- PASTIKAN loop for ditutup dulu di sini

    const torsoCorsetGeo = createFemaleHourglassTorsoGeo({
        totalHeight: 0.40,
        widthScale: 1.02,
        depthScale: 0.80,
        shoulderR: 0.130,
        bustR: 0.138,
        waistR: 0.106,
        hipR: 0.140,
        segments: 12,
    });
    const cPos = torsoCorsetGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cPos.count; i++) {
        const cx = cPos.getX(i);
        const cy = cPos.getY(i);
        const cz = cPos.getZ(i);
        const yCut = 0.052 + Math.min(1, Math.abs(cx) / 0.075) * 0.014;
        if (cy > yCut && cz > 0) {
            const t = THREE.MathUtils.clamp((cy - yCut) / 0.020, 0, 1);
            cPos.setZ(i, cz * THREE.MathUtils.lerp(0.90, 0.70, t));
        }
    }
    cPos.needsUpdate = true;
    torsoCorsetGeo.computeVertexNormals();

    return {
        headGeo: createBernadetteSculptedHeadGeo(),
        neckGeo: new THREE.CylinderGeometry(0.046, 0.060, 0.145, 12),
        earringsGeo: mergeParts(earringParts),
        chestSkinVGeo,
        pelvisShortsGeo,
        shirtCollarGeo: mergeParts(collarParts),
        shirtJabotGeo: mergeParts(jabotParts),
        necklaceChainGeo,
        corsetFrontLacingGeo: buildFrontCorsetLacingGeo(),
        hairCrownGeo,
        hairInnerWrapGeo: buildBernadetteInnerHairWrapGeo(),
        hairForeheadWispsGeo: hair.foreheadWispsGeo,
        hairFrontMainGeo: hair.frontMainGeo,
        hairFrontHiGeo: hair.frontHiGeo,
        hairBackInnerGeo: hair.backInnerGeo,
        hairBackMidGeo: hair.backMidGeo,
        hairBackOuterGeo: hair.backOuterGeo,
        hatCrownGeo: hat.crownGeo,
        hatBrimContinuousGeo: hat.brimContinuousGeo,
        hatGoldTrimGeo: hat.goldTrimGeo,
        hatSideChainGeo: hat.sideChainGeo,
        hatPlumesMainGeo: hat.plumesMainGeo,
        hatPlumesShadowGeo: hat.plumesShadowGeo,
        torsoCorsetGeo,
        bustBlouseGeo: buildVNeckBustBlouseGeo(),
        coatUpperShellGeo: jacket.upperShellGeo,
        coatFrontGoldBorderGeo: jacket.frontGoldBorderGeo,
        coatEpaulettesGeo: mergeParts(epauletteParts),
        coatSkirtTailsGeo: skirts.coatTailsGeo,
        coatSkirtGoldEdgeGeo: skirts.coatGoldEdgeGeo,
        skirtAsymWhiteGeo: skirts.whiteSkirtGeo,
        skirtAsymBlueGeo: skirts.blueSkirtGeo,
        beltWaistGeo: mergeParts([belt1, belt2]),
        beltBuckleAndChainsGeo: mergeParts([
            buckle,
            new THREE.TubeGeometry(chainFrontUpper, 16, 0.0044, 5, false),
            new THREE.TubeGeometry(chainFrontLower, 16, 0.0040, 5, false),
            new THREE.TubeGeometry(chainBack, 16, 0.0046, 5, false),
        ]),
        shoulderCapGeo: new THREE.SphereGeometry(0.066, 12, 10),
        elbowJointGeo: new THREE.SphereGeometry(0.064, 12, 10),
        armUpperCoatGeo: createTaperedLimbGeo({ length: 0.212, radiusTop: 0.062, radiusMid: 0.063, radiusBot: 0.064, midFraction: 0.5, segments: 12 }),
        armForearmCoatGeo: createTaperedLimbGeo({ length: 0.206, radiusTop: 0.064, radiusMid: 0.067, radiusBot: 0.070, midFraction: 0.55, segments: 12 }),
        armTurnbackCuffGeo: new THREE.CylinderGeometry(0.090, 0.076, 0.088, 16),
        armLaceRuffleGeo: buildScallopedCuffLaceGeo(),
        handGeo: new THREE.BoxGeometry(0.074, 0.078, 0.074),
        thighPantsGeo: createTaperedLimbGeo({ length: 0.44, radiusTop: 0.084, radiusMid: 0.074, radiusBot: 0.066, midFraction: 0.48, segments: 10 }),
        thighStrapsLeatherGeo: mergeParts(strapLeatherParts),
        thighStrapsBuckleGeo: mergeParts(strapBuckleParts),
        bootShaftGeo: createTaperedLimbGeo({ length: 0.39, radiusTop: 0.090, radiusMid: 0.084, radiusBot: 0.074, midFraction: 0.42, segments: 10 }),
        bootCuffGeo: buildFoldedBootCuffGeo(),
        bootCuffBuckleGeo: new THREE.BoxGeometry(0.018, 0.032, 0.028),
        bootFootGeo: buildSleekPirateBootFootGeo(),
        bootSoleGeo: new THREE.BoxGeometry(0.156, 0.044, 0.292),
    };
}

function getBernadetteGeometries(): BernadetteGeometryPalette {
    if (!cachedBernadetteGeometries) cachedBernadetteGeometries = createBernadetteGeometries();
    return cachedBernadetteGeometries;
}

function buildBernadetteRapierSparkles(mats: BernadetteMaterialPalette): THREE.Points {
    const count = 24;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const baseOffsets = new Float32Array(count * 4);
    const warmGold = new THREE.Color(0xffe484);
    const starWhite = new THREE.Color(0xfffdf2);
    const amber = new THREE.Color(0xf5b841);

    for (let i = 0; i < count; i++) {
        const t = i / count;
        const angle = t * Math.PI * 4;
        const radius = 0.045 + (i % 4) * 0.034;
        const bx = Math.cos(angle) * radius;
        const by = 0.14 + t * 0.60;
        const bz = Math.sin(angle) * radius;
        positions.set([bx, by, bz], i * 3);
        baseOffsets.set([bx, by, bz, i * 0.65], i * 4);
        const col = i % 3 === 0 ? warmGold : i % 3 === 1 ? starWhite : amber;
        colors.set([col.r, col.g, col.b], i * 3);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const points = new THREE.Points(geo, mats.sparklePointsMat);
    points.name = 'BernadetteRapierSparkles';
    points.frustumCulled = false;
    points.userData.baseOffsets = baseOffsets;
    points.userData.sparkCount = count;
    return points;
}

function buildBernadetteSignatureRapier(mats: BernadetteMaterialPalette): {
    root: THREE.Group;
    sparkles: THREE.Points;
} {
    const root = new THREE.Group();
    root.name = 'SkinSignatureWeapon_bernadette_rapier';

    const rapierPoseGroup = new THREE.Group();
    rapierPoseGroup.name = 'BernadetteRapierDiagonalPivot';
    rapierPoseGroup.rotation.set(1.26, 0.22, 0.72);
    rapierPoseGroup.userData.drawnRot = rapierPoseGroup.rotation.clone();

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.13, 8), mats.rapierGripMat);
    grip.position.y = -0.02;
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.025, 0), mats.brassGoldMat);
    pommel.position.y = -0.095;

    const bellGuard = new THREE.Mesh(
        new THREE.SphereGeometry(0.070, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
        mats.brassGoldMat
    );
    bellGuard.rotation.x = Math.PI;
    bellGuard.position.y = 0.068;

    const bellRim = new THREE.Mesh(new THREE.TorusGeometry(0.069, 0.0055, 6, 18), mats.brassGoldMat);
    bellRim.rotation.x = Math.PI * 0.5;
    bellRim.position.y = 0.068;

    const crossGuard = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.016, 0.020), mats.brassGoldMat);
    crossGuard.position.y = 0.052;

    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.014, 0.74, 6), mats.rapierSteelMat);
    blade.scale.set(0.55, 1.0, 1.25);
    blade.position.y = 0.43;

    const sparkles = buildBernadetteRapierSparkles(mats);
    rapierPoseGroup.add(grip, pommel, bellGuard, bellRim, crossGuard, blade, sparkles);
    root.add(rapierPoseGroup);
    disableMeshShadows(root);
    return { root, sparkles };
}

export function buildBernadetteDetailedSkinModel(tier: number = 1): PlayerMeshObjects {
    const group = new THREE.Group();
    group.name = 'BernadetteSkinRoot';
    const charClass: CharacterClass = 'rogue';
    const mats = getBernadetteMaterials();
    const geos = getBernadetteGeometries();

    // 1. Torso Korset Navy + Blus V-Neck + Kalung Safir + Mantel Sulur Emas + Rok Swallowtail 3 Lapis
    const body = new THREE.Mesh(geos.torsoCorsetGeo, mats.vestNavyMat);
    body.name = 'BernadetteCaptainBody';
    body.position.set(0, 1.29, 0);
    body.userData.basePos = new THREE.Vector3(0, 1.29, 0);
    body.userData.defaultPos = body.userData.basePos.clone();
    body.castShadow = true;
    group.add(body);

    const pelvisShorts = new THREE.Mesh(geos.pelvisShortsGeo, mats.pantsCharcoalMat);
    pelvisShorts.position.set(0, -0.27, 0);

    const bustBlouse = new THREE.Mesh(geos.bustBlouseGeo, mats.blousePleatMat);
    bustBlouse.position.set(0, 0.126, 0.014);

    const chestSkinV = new THREE.Mesh(geos.chestSkinVGeo, mats.skinMat);
    chestSkinV.position.set(0, 0.214, 0.022);
    disableMeshShadows(chestSkinV);

    const pendantGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.014, 0), mats.sapphireGemMat);
    pendantGem.position.set(0, 0.196, 0.106);
    const pendantSetting = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0028, 6, 12), mats.brassGoldMat);
    pendantSetting.position.set(0, 0.196, 0.106);

    body.add(
        pelvisShorts,
        new THREE.Mesh(geos.corsetFrontLacingGeo, mats.brassGoldMat),
        bustBlouse,
        chestSkinV,
        new THREE.Mesh(geos.shirtCollarGeo, mats.shirtWhiteMat),
        new THREE.Mesh(geos.shirtJabotGeo, mats.shirtWhiteMat),
        new THREE.Mesh(geos.necklaceChainGeo, mats.brassGoldMat),
        pendantGem,
        pendantSetting
    );

    const coatUpperShell = new THREE.Mesh(geos.coatUpperShellGeo, mats.coatUpperTexMat);
    coatUpperShell.position.y = 0.010;
    coatUpperShell.castShadow = true;
    const coatFrontGoldBorder = new THREE.Mesh(geos.coatFrontGoldBorderGeo, mats.brassGoldMat);
    coatFrontGoldBorder.position.y = 0.010;
    const coatEpaulettes = new THREE.Mesh(geos.coatEpaulettesGeo, mats.brassGoldMat);
    coatEpaulettes.position.y = 0.010;
    body.add(coatUpperShell, coatFrontGoldBorder, coatEpaulettes);

    const coatTails = new THREE.Mesh(geos.coatSkirtTailsGeo, mats.coatTailTexMat);
    coatTails.position.set(0, -0.45, 0);
    coatTails.castShadow = true;
    const coatTailsGoldEdge = new THREE.Mesh(geos.coatSkirtGoldEdgeGeo, mats.brassGoldMat);
    coatTailsGoldEdge.position.set(0, -0.45, 0);

    const skirtWhite = new THREE.Mesh(geos.skirtAsymWhiteGeo, mats.skirtWhiteMat);
    skirtWhite.position.set(0, -0.50, 0);
    const skirtBlue = new THREE.Mesh(geos.skirtAsymBlueGeo, mats.skirtSlateBlueMat);
    skirtBlue.position.set(0, -0.51, 0);
    body.add(coatTails, coatTailsGoldEdge, skirtWhite, skirtBlue);

    const { holster: rightHipHolster, holsteredSocket } = buildRightHipHolster(mats);

    body.add(
        new THREE.Mesh(geos.beltWaistGeo, mats.beltLeatherMat),
        new THREE.Mesh(geos.beltBuckleAndChainsGeo, mats.brassGoldMat),
        rightHipHolster,
        buildLeftHipScabbard(mats)
    );

    const astralRevolver = buildBernadetteAstralRevolver(mats);
    astralRevolver.position.set(0, 0, 0);
    astralRevolver.rotation.set(0, 0, 0);
    astralRevolver.visible = true;
    holsteredSocket.add(astralRevolver);

    const cape = new THREE.Mesh();
    cape.name = 'BernadetteHiddenCapePivot';
    cape.position.set(0, 1.49, -0.15);
    cape.visible = false;
    group.add(cape);

    // 2. Head Group + Anting + Rambut Ikal Ramping Alami + Topi Tricorne & Bulu Ostrich Menyatu
    const headGroup = new THREE.Group();
    headGroup.name = 'BernadetteHeadGroup';
    headGroup.position.set(0, 1.714, 0);
    headGroup.userData.basePos = new THREE.Vector3(0, 1.714, 0);
    headGroup.userData.defaultPos = headGroup.userData.basePos.clone();

    const headMesh = new THREE.Mesh(geos.headGeo, mats.headSlotMaterials);
    headMesh.name = 'BernadetteHead';
    const neckMesh = new THREE.Mesh(geos.neckGeo, mats.neckSkinMat);
    neckMesh.position.set(0, -0.152, 0);
    const earringsMesh = new THREE.Mesh(geos.earringsGeo, mats.silverMetalMat);
    disableMeshShadows(headMesh);
    disableMeshShadows(neckMesh);
    disableMeshShadows(earringsMesh);
    headGroup.add(headMesh, neckMesh, earringsMesh);

    const hairCrown = new THREE.Mesh(geos.hairCrownGeo, mats.hairMainMat);
    hairCrown.position.set(0, 0.062, -0.008);
    const hairInnerWrap = new THREE.Mesh(geos.hairInnerWrapGeo, mats.hairInnerMat);
    hairInnerWrap.position.set(0, -0.012, -0.004);
    const hairForeheadWisps = new THREE.Mesh(geos.hairForeheadWispsGeo, mats.hairHighlightMat);
    const hairFrontMain = new THREE.Mesh(geos.hairFrontMainGeo, mats.hairMainMat);
    const hairFrontHi = new THREE.Mesh(geos.hairFrontHiGeo, mats.hairHighlightMat);
    [hairCrown, hairInnerWrap, hairForeheadWisps, hairFrontMain, hairFrontHi].forEach((m) => {
        disableMeshShadows(m);
        headGroup.add(m);
    });

    const hairGroup = new THREE.Group();
    hairGroup.name = 'BernadetteLongHair';
    hairGroup.position.set(0, 0.016, -0.100);
    const hairBackInner = new THREE.Mesh(geos.hairBackInnerGeo, mats.hairInnerMat);
    const hairBackMid = new THREE.Mesh(geos.hairBackMidGeo, mats.hairMainMat);
    const hairBackOuter = new THREE.Mesh(geos.hairBackOuterGeo, mats.hairHighlightMat);
    [hairBackInner, hairBackMid, hairBackOuter].forEach((m) => {
        disableMeshShadows(m);
        hairGroup.add(m);
    });
    headGroup.add(hairGroup);

    const hatGroup = new THREE.Group();
    hatGroup.name = 'BernadetteTricorneHat';
    hatGroup.position.set(0.004, 0.064, 0.000);
    hatGroup.rotation.set(0.036, 0.04, 0.052);

    const hatCrown = new THREE.Mesh(geos.hatCrownGeo, mats.hatCrownMat);
    hatCrown.position.y = 0.050;
    hatGroup.add(
        hatCrown,
        new THREE.Mesh(geos.hatBrimContinuousGeo, mats.hatLeatherMat),
        new THREE.Mesh(geos.hatGoldTrimGeo, mats.brassGoldMat),
        new THREE.Mesh(geos.hatSideChainGeo, mats.silverMetalMat),
        new THREE.Mesh(geos.hatPlumesMainGeo, mats.plumeWhiteMat),
        new THREE.Mesh(geos.hatPlumesShadowGeo, mats.plumeShadowMat)
    );
    disableMeshShadows(hatGroup);
    headGroup.add(hatGroup);
    group.add(headGroup);

    // 3. Lengan Mantel Kapten Bersendi Siku Mulus + Manset Bordir + Renda Pergelangan
    const buildBernadetteArm = (isLeft: boolean) => {
        const sign = isLeft ? 1 : -1;
        const armX = 0.226 * sign;
        const arm = new THREE.Group();
        arm.name = isLeft ? 'BernadetteLeftArm' : 'BernadetteRightArm';
        arm.position.set(armX, 1.466, 0.004);
        arm.userData.basePos = new THREE.Vector3(armX, 1.466, 0.004);
        arm.userData.defaultPos = arm.userData.basePos.clone();

        const shoulderCap = new THREE.Mesh(geos.shoulderCapGeo, mats.coatCognacMat);
        shoulderCap.position.set(-0.020 * sign, -0.004, 0);
        arm.add(shoulderCap);

        const armPoseGroup = new THREE.Group();
        armPoseGroup.name = isLeft ? 'BernadetteLeftArmPose' : 'BernadetteRightArmPose';
        armPoseGroup.rotation.z = isLeft ? 0.20 : -0.42;
        armPoseGroup.rotation.x = isLeft ? -0.06 : -0.20;
        armPoseGroup.userData.restRotX = isLeft ? -0.06 : -0.08;
        armPoseGroup.userData.restRotZ = isLeft ? 0.20 : -0.18;

        const upperSleeve = new THREE.Mesh(geos.armUpperCoatGeo, mats.coatCognacMat);
        upperSleeve.castShadow = true;
        armPoseGroup.add(upperSleeve);

        const forearm = new THREE.Group();
        forearm.name = isLeft ? 'BernadetteLeftForearm' : 'BernadetteRightForearm';
        forearm.position.set(0, -0.208, 0);
        forearm.rotation.x = isLeft ? -0.12 : -0.28;
        forearm.rotation.z = isLeft ? 0.04 : -0.06;
        forearm.userData.restRotX = forearm.rotation.x;
        forearm.userData.restRotZ = forearm.rotation.z;

        const elbowJoint = new THREE.Mesh(geos.elbowJointGeo, mats.coatCognacMat);
        const lowerSleeve = new THREE.Mesh(geos.armForearmCoatGeo, mats.coatCognacMat);
        lowerSleeve.castShadow = true;
        const turnbackCuff = new THREE.Mesh(geos.armTurnbackCuffGeo, mats.cuffFiligreeMat);
        turnbackCuff.position.set(0, -0.156, 0);
        const laceRuffle = new THREE.Mesh(geos.armLaceRuffleGeo, mats.shirtWhiteMat);
        laceRuffle.position.set(0, -0.212, 0);
        forearm.add(elbowJoint, lowerSleeve, turnbackCuff, laceRuffle);

        const hand = new THREE.Group();
        hand.position.set(0, -0.232, 0.004);
        const handVisual = buildBernadetteArticulatedHand(isLeft, mats);
        hand.add(handVisual);

        forearm.add(hand);
        armPoseGroup.add(forearm);
        arm.add(armPoseGroup);
        group.add(arm);
        return { arm, forearm, hand };
    };

    const { arm: rightArm, forearm: rightForearm, hand: rightHand } = buildBernadetteArm(false);
    const { arm: leftArm, forearm: leftForearm, hand: leftHand } = buildBernadetteArm(true);

    const revolverHandSocket = new THREE.Group();
    revolverHandSocket.name = 'BernadetteRevolverHandSocket';
    revolverHandSocket.position.set(0, -0.044, 0.012);
    revolverHandSocket.rotation.set(Math.PI * 0.5, 0, 0.06);
    rightHand.add(revolverHandSocket);

    const weapon = new THREE.Group();
    weapon.name = 'RogueDagger';
    weapon.visible = false;
    rightHand.add(weapon);

    const { root: skinSignatureWeapon, sparkles: skinParticles } = buildBernadetteSignatureRapier(mats);
    skinSignatureWeapon.position.set(-0.014, -0.040, 0.032);
    skinSignatureWeapon.visible = true;
    skinSignatureWeapon.userData.drawnParent = rightHand;
    skinSignatureWeapon.userData.drawnPos = skinSignatureWeapon.position.clone();
    skinSignatureWeapon.userData.drawnRot = skinSignatureWeapon.rotation.clone();
    rightHand.add(skinSignatureWeapon);

    // 4. Kaki & Sepatu Bot Kulit Berlipat Bergesper Emas (alas tepat di y = 0.000)
    const buildBernadetteLeg = (posX: number, isLeft: boolean): { leg: THREE.Group; knee: THREE.Group } => {
        const leg = new THREE.Group();
        leg.name = isLeft ? 'BernadetteLeftLeg' : 'BernadetteRightLeg';
        leg.position.set(posX, 0.96, 0);
        const sign = isLeft ? 1 : -1;
        leg.rotation.z = -0.020 * sign;
        leg.rotation.y = 0.028 * sign;
        leg.userData.restRotZ = leg.rotation.z;
        leg.userData.restRotY = leg.rotation.y;

        const thigh = new THREE.Mesh(geos.thighPantsGeo, mats.pantsCharcoalMat);
        thigh.castShadow = true;
        leg.add(thigh);
        const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.084, 10, 8), mats.pantsCharcoalMat);
        hipJoint.position.set(0, 0.0, 0);
        disableMeshShadows(hipJoint);
        leg.add(hipJoint);

        if (!isLeft) {
            leg.add(
                new THREE.Mesh(geos.thighStrapsLeatherGeo, mats.beltLeatherMat),
                new THREE.Mesh(geos.thighStrapsBuckleGeo, mats.brassGoldMat)
            );
        }

        const kneeGroup = new THREE.Group();
        kneeGroup.name = isLeft ? 'BernadetteLeftKnee' : 'BernadetteRightKnee';
        kneeGroup.position.set(0, -0.44, 0);

        const kneeCapJoint = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), mats.pantsCharcoalMat);
        kneeCapJoint.position.set(0, 0, 0);
        disableMeshShadows(kneeCapJoint);

        const bootShaft = new THREE.Mesh(geos.bootShaftGeo, mats.bootLeatherMat);
        bootShaft.castShadow = true;
        const bootCuff = new THREE.Mesh(geos.bootCuffGeo, mats.bootCuffMat);
        bootCuff.position.set(0, -0.024, 0);
        const bootCuffBuckle = new THREE.Mesh(geos.bootCuffBuckleGeo, mats.brassGoldMat);
        bootCuffBuckle.position.set(sign * 0.098, -0.020, 0.016);
        const bootFoot = new THREE.Mesh(geos.bootFootGeo, mats.bootLeatherMat);
        bootFoot.position.set(0, -0.432, 0.044);
        const sole = new THREE.Mesh(geos.bootSoleGeo, mats.bootSoleMat);
        sole.position.set(0, -0.498, 0.044);
        sole.receiveShadow = true;

        kneeGroup.add(kneeCapJoint, bootShaft, bootCuff, bootCuffBuckle, bootFoot, sole);
        leg.add(kneeGroup);
        group.add(leg);
        return { leg, knee: kneeGroup };
    };

    const leftLegObj = buildBernadetteLeg(0.120, true);
    const rightLegObj = buildBernadetteLeg(-0.120, false);

    let hunterWeaponMode: 'dagger' | 'bow' = 'dagger';
    const resultMesh: PlayerMeshObjects = {
        group,
        leftArm,
        rightArm,
        leftForearm,
        rightForearm,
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
        gender: 'female',
        skinId: 'bernadette_rogue_female',
        tier,
        hairGroup,
        skinParticles,
        hunterWeaponMode,
        setHunterWeaponMode: (mode: 'dagger' | 'bow') => {
            hunterWeaponMode = mode;
            resultMesh.hunterWeaponMode = mode;
        },
    };
    return resultMesh;
}