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
    const rings = opts.tubularSegments ?? 10;
    const radialSegs = 6;
    const rootScale = opts.rootScale ?? 0.84;
    const peakPos = opts.peakPos ?? 0.28;
    const taperExp = opts.taperExp ?? 1.08;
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
        [-0.58, -0.70],
        [0.58, -0.70],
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
                ? THREE.MathUtils.lerp(rootScale, 1.08, t / peakPos)
                : Math.max(minTipScale, 1.08 * Math.pow(1.0 - (t - peakPos) / (1.0 - peakPos), taperExp));
        const scaleT = Math.max(minTipScale, scaleW * (1.0 - 0.18 * t));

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

/**
 * Kepala 3D bangsawan proporsional (lebih seimbang, tidak memanjang):
 * tulang pipi tirus, dagu V tegas, dan hidung 3D mungil.
 */
function createBernadetteSculptedHeadGeo(): THREE.BufferGeometry {
    const hx = 0.125;
    const hy = 0.140;
    const hz = 0.122;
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

        if (ny < 0.05) x *= 1.0 - 0.12 * ((0.05 - ny) / 1.05);
        if (ny < -0.12) {
            const tJaw = (-0.12 - ny) / 0.88;
            x *= 1.0 - 0.46 * Math.pow(tJaw, 1.34);
            if (nz > 0) {
                const centerW = Math.exp(-Math.pow(nx / 0.48, 2));
                z *= 1.0 - 0.22 * Math.pow(tJaw, 1.45) * (1.0 - 0.42 * centerW);
                y -= 0.009 * Math.pow(tJaw, 1.9) * centerW;
            } else {
                z *= 1.0 - 0.30 * Math.pow(tJaw, 1.28);
            }
        }

        if (nz > 0.55) {
            const fw = (nz - 0.55) / 0.45;
            z += 0.011 * (1.0 - nx * nx * 0.85) * (1.0 - ny * ny * 0.40) * fw;
            const noseX = Math.exp(-Math.pow(nx / 0.13, 2));
            const noseY = Math.exp(-Math.pow((ny + 0.38) / 0.14, 2));
            const bridgeY =
                ny > -0.38 && ny < -0.10 ? Math.exp(-Math.pow(nx / 0.11, 2)) * ((ny + 0.38) / 0.28) * 0.42 : 0;
            z += (0.012 * noseX * noseY + 0.0045 * bridgeY) * fw;
        }

        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

/**
 * Tekstur wajah 512x512 Bernadette Gustav:
 * mata ungu ametis tajam, alis tegas, bayangan rahang bawah halus, serta bibir mawar berwibawa.
 */
function createBernadetteFaceTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#f2cfb5';
    ctx.fillRect(0, 0, 512, 512);

    // Bayangan lembut pinggiran topi tricorne & poni di dahi atas
    const hatShade = ctx.createLinearGradient(0, 0, 0, 210);
    hatShade.addColorStop(0, 'rgba(62, 32, 16, 0.34)');
    hatShade.addColorStop(0.55, 'rgba(98, 56, 36, 0.10)');
    hatShade.addColorStop(1, 'rgba(242, 207, 181, 0)');
    ctx.fillStyle = hatShade;
    ctx.fillRect(0, 0, 512, 210);

    // Kontur pencahayaan wajah & teduh halus di tepi rahang/dagu bawah
    const faceGlow = ctx.createRadialGradient(256, 286, 84, 256, 300, 286);
    faceGlow.addColorStop(0, 'rgba(255, 244, 234, 0.32)');
    faceGlow.addColorStop(0.62, 'rgba(242, 207, 181, 0)');
    faceGlow.addColorStop(1, 'rgba(150, 92, 68, 0.36)');
    ctx.fillStyle = faceGlow;
    ctx.fillRect(0, 0, 512, 512);

    const chinEdgeShade = ctx.createLinearGradient(0, 452, 0, 512);
    chinEdgeShade.addColorStop(0, 'rgba(136, 78, 56, 0)');
    chinEdgeShade.addColorStop(1, 'rgba(136, 78, 56, 0.34)');
    ctx.fillStyle = chinEdgeShade;
    ctx.fillRect(0, 452, 512, 60);

    const drawBlush = (cx: number, cy: number) => {
        const blush = ctx.createRadialGradient(cx, cy, 4, cx, cy, 44);
        blush.addColorStop(0, 'rgba(228, 114, 124, 0.24)');
        blush.addColorStop(0.56, 'rgba(236, 140, 146, 0.09)');
        blush.addColorStop(1, 'rgba(236, 140, 146, 0)');
        ctx.fillStyle = blush;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 44, 16, 0, 0, Math.PI * 2);
        ctx.fill();
    };
    drawBlush(110, 348);
    drawBlush(402, 348);

    const drawCaptainAmethystEye = (cx: number, isRight: boolean) => {
        const dir = isRight ? 1 : -1;
        const cy = 286;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx - 68 * dir, cy + 7);
        ctx.bezierCurveTo(cx - 34 * dir, cy - 32, cx + 34 * dir, cy - 32, cx + 74 * dir, cy - 12);
        ctx.bezierCurveTo(cx + 50 * dir, cy + 29, cx - 28 * dir, cy + 29, cx - 68 * dir, cy + 7);
        ctx.closePath();

        const scleraGrad = ctx.createLinearGradient(cx, cy - 30, cx, cy + 28);
        scleraGrad.addColorStop(0, '#bbc4da');
        scleraGrad.addColorStop(0.34, '#ffffff');
        scleraGrad.addColorStop(1, '#f2f5fc');
        ctx.fillStyle = scleraGrad;
        ctx.fill();
        ctx.clip();

        const ix = cx - 2 * dir;
        const iy = cy + 2;
        const irisGrad = ctx.createLinearGradient(ix, iy - 35, ix, iy + 35);
        irisGrad.addColorStop(0, '#17043b');
        irisGrad.addColorStop(0.34, '#521fad');
        irisGrad.addColorStop(0.68, '#8d52ec');
        irisGrad.addColorStop(1, '#e8d6ff');
        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        ctx.ellipse(ix, iy, 36, 35, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#12032e';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.ellipse(ix, iy, 36, 35, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#0c0221';
        ctx.beginPath();
        ctx.ellipse(ix, iy + 1, 14.5, 15.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(242, 224, 255, 0.90)';
        ctx.beginPath();
        ctx.ellipse(ix, iy + 18.5, 17.5, 6.8, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(18, 5, 44, 0.36)';
        ctx.fillRect(cx - 78, cy - 38, 156, 22);

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ix - 13, iy - 9.5, 8.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ix + 11.5, iy + 10, 4.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = '#1a0c0a';
        ctx.lineWidth = 12.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 68 * dir, cy + 7);
        ctx.bezierCurveTo(cx - 34 * dir, cy - 32, cx + 34 * dir, cy - 32, cx + 76 * dir, cy - 13);
        ctx.stroke();

        ctx.lineWidth = 6.6;
        ctx.beginPath();
        ctx.moveTo(cx + 68 * dir, cy - 13);
        ctx.quadraticCurveTo(cx + 78 * dir, cy - 17, cx + 86 * dir, cy - 27);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(66, 36, 38, 0.66)';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(cx - 32 * dir, cy + 25);
        ctx.quadraticCurveTo(cx + 10 * dir, cy + 30, cx + 58 * dir, cy + 12);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(108, 60, 46, 0.70)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(cx - 48 * dir, cy - 22);
        ctx.quadraticCurveTo(cx, cy - 40, cx + 60 * dir, cy - 22);
        ctx.stroke();

        ctx.strokeStyle = '#361709';
        ctx.lineWidth = 8.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 56 * dir, cy - 42);
        ctx.quadraticCurveTo(cx + 8 * dir, cy - 62, cx + 70 * dir, cy - 48);
        ctx.stroke();
    };

    drawCaptainAmethystEye(140, false);
    drawCaptainAmethystEye(372, true);

    ctx.fillStyle = 'rgba(146, 88, 64, 0.46)';
    ctx.beginPath();
    ctx.moveTo(254, 312);
    ctx.lineTo(246, 358);
    ctx.lineTo(259, 360);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 246, 236, 0.58)';
    ctx.beginPath();
    ctx.ellipse(258, 350, 3.8, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bibir mawar lebih berisi & tegas dengan lengkung percaya diri
    ctx.fillStyle = 'rgba(196, 78, 92, 0.56)';
    ctx.beginPath();
    ctx.ellipse(256, 412, 38, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#6c1f29';
    ctx.lineWidth = 6.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(212, 410);
    ctx.bezierCurveTo(240, 417, 272, 416, 302, 404);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 236, 238, 0.62)';
    ctx.beginPath();
    ctx.ellipse(256, 418, 15, 3.2, 0, 0, Math.PI * 2);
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
        ctx.fillStyle = 'rgba(130, 144, 166, 0.24)';
        ctx.fillRect(x, 0, 3, 128);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.fillRect(x + 3, 0, 3, 128);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createBernadetteCoatTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#8f5226');
    grad.addColorStop(0.55, '#7e4620');
    grad.addColorStop(1, '#6b3917');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    for (let x = 14; x < 256; x += 32) {
        ctx.fillStyle = 'rgba(255, 220, 175, 0.05)';
        ctx.fillRect(x, 0, 8, 226);
        ctx.fillStyle = 'rgba(32, 14, 4, 0.14)';
        ctx.fillRect(x + 8, 0, 6, 226);
    }

    ctx.strokeStyle = 'rgba(238, 200, 94, 0.68)';
    ctx.lineWidth = 2.6;
    for (let x = 16; x < 256; x += 32) {
        ctx.beginPath();
        ctx.arc(x, 228, 9, Math.PI, Math.PI * 2);
        ctx.stroke();
    }
    ctx.fillStyle = '#e6bf54';
    ctx.fillRect(0, 238, 256, 6);
    ctx.fillStyle = '#b88b2e';
    ctx.fillRect(0, 244, 256, 12);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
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
    grad.addColorStop(0.6, '#f4f7fb');
    grad.addColorStop(1, '#dce5f0');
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

function createCompassDialTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#f2dfa0';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#6b4c14';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(64, 64, 54, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(64, 64, 42, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#4a320c';
    for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 44 : 26;
        ctx.beginPath();
        ctx.moveTo(64, 64);
        ctx.lineTo(64 + Math.cos(ang - 0.16) * 10, 64 + Math.sin(ang - 0.16) * 10);
        ctx.lineTo(64 + Math.cos(ang) * r, 64 + Math.sin(ang) * r);
        ctx.lineTo(64 + Math.cos(ang + 0.16) * 10, 64 + Math.sin(ang + 0.16) * 10);
        ctx.closePath();
        ctx.fill();
    }
    ctx.fillStyle = '#c83228';
    ctx.beginPath();
    ctx.arc(64, 64, 6, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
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
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xf2cfb5, emissive: 0xf2cfb5, emissiveIntensity: 0.14 });
    // Warna leher sedikit lebih teduh agar bayangan bawah dagu (chin shadow) tampak alami
    const neckSkinMat = new THREE.MeshLambertMaterial({ color: 0xdfb699, emissive: 0xdfb699, emissiveIntensity: 0.12 });
    const faceTex = createBernadetteFaceTexture();
    const faceMat = new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: faceTex,
        emissive: 0xffffff,
        emissiveMap: faceTex,
        emissiveIntensity: 0.16,
    });

    return {
        skinMat,
        neckSkinMat,
        headSlotMaterials: [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat] as THREE.Material[],
        hairMainMat: new THREE.MeshStandardMaterial({
            color: 0x673a20, emissive: 0x2b150a, emissiveIntensity: 0.24, roughness: 0.54, metalness: 0.10, side: THREE.DoubleSide,
        }),
        hairHighlightMat: new THREE.MeshStandardMaterial({
            color: 0x824c2b, emissive: 0x361c0d, emissiveIntensity: 0.25, roughness: 0.48, metalness: 0.14, side: THREE.DoubleSide,
        }),
        hairInnerMat: new THREE.MeshStandardMaterial({
            color: 0x583019, emissive: 0x241107, emissiveIntensity: 0.22, roughness: 0.64, metalness: 0.08, side: THREE.DoubleSide,
        }),
        hatLeatherMat: new THREE.MeshLambertMaterial({
            color: 0x422515, emissive: 0x1b0e07, emissiveIntensity: 0.18, side: THREE.DoubleSide,
        }),
        hatCrownMat: new THREE.MeshLambertMaterial({
            color: 0x351d10, emissive: 0x140a05, emissiveIntensity: 0.16, flatShading: true,
        }),
        plumeWhiteMat: new THREE.MeshStandardMaterial({
            color: 0xf7f9fd, emissive: 0x768091, emissiveIntensity: 0.22, roughness: 0.44, metalness: 0.04, side: THREE.DoubleSide,
        }),
        plumeShadowMat: new THREE.MeshStandardMaterial({
            color: 0xdce3ef, emissive: 0x5c6678, emissiveIntensity: 0.20, roughness: 0.50, metalness: 0.04, side: THREE.DoubleSide,
        }),
        coatCognacMat: new THREE.MeshLambertMaterial({
            color: 0x8c5027, emissive: 0x381e0c, emissiveIntensity: 0.18, side: THREE.DoubleSide,
        }),
        coatTailTexMat: new THREE.MeshLambertMaterial({
            color: 0xffffff, map: createBernadetteCoatTexture(), emissive: 0x381e0c, emissiveIntensity: 0.18, side: THREE.DoubleSide,
        }),
        shirtWhiteMat: new THREE.MeshLambertMaterial({ color: 0xf4f6fa, emissive: 0x5e6573, emissiveIntensity: 0.15 }),
        blousePleatMat: new THREE.MeshLambertMaterial({
            color: 0xffffff, map: createBlousePleatTexture(), emissive: 0x5c6472, emissiveIntensity: 0.15,
        }),
        vestNavyMat: new THREE.MeshLambertMaterial({ color: 0x1c3455, emissive: 0x0b1626, emissiveIntensity: 0.18 }),
        skirtWhiteMat: new THREE.MeshLambertMaterial({
            color: 0xffffff, map: createWhiteSkirtPleatTexture(), emissive: 0x566070, emissiveIntensity: 0.15, side: THREE.DoubleSide,
        }),
        skirtSlateBlueMat: new THREE.MeshLambertMaterial({
            color: 0x5d82b0, emissive: 0x20324a, emissiveIntensity: 0.18, side: THREE.DoubleSide,
        }),
        pantsCharcoalMat: new THREE.MeshLambertMaterial({ color: 0x4b5563, emissive: 0x1a1e24, emissiveIntensity: 0.16, flatShading: true }),
        beltLeatherMat: new THREE.MeshLambertMaterial({ color: 0x452817, emissive: 0x1c0f08, emissiveIntensity: 0.16, flatShading: true }),
        hornNavyMat: new THREE.MeshLambertMaterial({ color: 0x203b5c, emissive: 0x0d1a2a, emissiveIntensity: 0.20 }),
        brassGoldMat: new THREE.MeshStandardMaterial({
            color: 0xeac254, metalness: 0.78, roughness: 0.24, emissive: 0x7a5a14, emissiveIntensity: 0.32,
        }),
        compassDialMat: new THREE.MeshLambertMaterial({
            color: 0xffffff, map: createCompassDialTexture(), emissive: 0x6b5822, emissiveIntensity: 0.20,
        }),
        silverMetalMat: new THREE.MeshStandardMaterial({
            color: 0xe0e7f0, metalness: 0.88, roughness: 0.20, emissive: 0x586678, emissiveIntensity: 0.28,
        }),
        sapphireGemMat: new THREE.MeshStandardMaterial({
            color: 0x4f86f7, emissive: 0x1d4ed8, emissiveIntensity: 0.92, roughness: 0.15, metalness: 0.25,
        }),
        bootLeatherMat: new THREE.MeshLambertMaterial({ color: 0x4b2f1e, emissive: 0x1d110a, emissiveIntensity: 0.15, flatShading: true }),
        bootSoleMat: new THREE.MeshLambertMaterial({ color: 0x28170e, flatShading: true }),
        rapierSteelMat: new THREE.MeshStandardMaterial({
            color: 0xf4f7fb, metalness: 0.92, roughness: 0.14, emissive: 0x6b7c93, emissiveIntensity: 0.36,
        }),
        rapierGripMat: new THREE.MeshLambertMaterial({ color: 0x1b2b42, flatShading: true }),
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
    const height = 0.240;
    const geo = new THREE.CylinderGeometry(1.0, 1.0, height, 24, 6, true, Math.PI * 0.34, Math.PI * 1.32);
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
        const halfW = 0.136 * (1.0 + 0.04 * tY);
        const halfD = 0.132 * (uz < 0 ? 1.0 + 0.06 * tY : 1.0);
        y -= Math.max(0, -uz) * 0.042 * tY;
        pos.setXYZ(i, bx * halfW * cornerRound, y, bz * halfD * cornerRound);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildBernadetteLushWavyHairGeos() {
    // Poni belah menyamping turun jelas di bawah pinggiran topi (membingkai dahi atas tanpa menutup alis)
    const foreheadWispsGeo = mergeParts([
        buildSculpted3DRibbonGeo({
            points: [[-0.026, 0.088, 0.118], [0.036, 0.072, 0.134], [0.092, 0.044, 0.126], [0.118, -0.012, 0.106]],
            width: 0.056, thickness: 0.024, outDir: [0.32, 0.18, 0.93], tubularSegments: 10,
        }),
        buildSculpted3DRibbonGeo({
            points: [[-0.030, 0.088, 0.118], [-0.074, 0.072, 0.132], [-0.110, 0.038, 0.120], [-0.124, -0.020, 0.100]],
            width: 0.052, thickness: 0.024, outDir: [-0.36, 0.18, 0.92], tubularSegments: 10,
        }),
        // Helai poni tipis asimetris di dahi kanan-tengah
        buildSculpted3DRibbonGeo({
            points: [[-0.018, 0.086, 0.124], [0.008, 0.058, 0.138], [0.032, 0.034, 0.134]],
            width: 0.026, thickness: 0.016, outDir: [0.12, 0.18, 0.98], tubularSegments: 8,
        }),
        buildSculpted3DRibbonGeo({
            points: [[-0.046, 0.084, 0.122], [-0.068, 0.054, 0.136], [-0.088, 0.028, 0.130]],
            width: 0.026, thickness: 0.015, outDir: [-0.24, 0.18, 0.95], tubularSegments: 8,
        }),
    ]);

    const frontCurtainsParts: THREE.BufferGeometry[] = [];
    const frontChestParts: THREE.BufferGeometry[] = [];
    const sideLayeredParts: THREE.BufferGeometry[] = [];

    for (const side of [-1, 1]) {
        frontCurtainsParts.push(
            buildSculpted3DRibbonGeo({
                points: [
                    [side * 0.084, 0.092, 0.104], [side * 0.122, 0.036, 0.114],
                    [side * 0.126, -0.040, 0.108], [side * 0.108, -0.114, 0.098], [side * 0.120, -0.190, 0.092],
                ],
                width: 0.066, thickness: 0.032, outDir: [side * 0.64, 0.10, 0.76], tubularSegments: 12,
            })
        );
        frontChestParts.push(
            buildSculpted3DRibbonGeo({
                points: [
                    [side * 0.104, 0.090, 0.088], [side * 0.144, 0.002, 0.090],
                    [side * 0.156, -0.112, 0.102], [side * 0.176, -0.228, 0.094], [side * 0.148, -0.328, 0.104],
                ],
                width: 0.082, thickness: 0.036, outDir: [side * 0.74, 0.06, 0.66], tubularSegments: 12,
            })
        );
        sideLayeredParts.push(
            buildSculpted3DRibbonGeo({
                points: [
                    [side * 0.122, 0.092, 0.040], [side * 0.162, 0.000, 0.028],
                    [side * 0.184, -0.124, 0.042], [side * 0.202, -0.256, 0.006], [side * 0.180, -0.372, -0.026],
                ],
                width: 0.102, thickness: 0.042, outDir: [side * 0.95, 0.04, 0.28], tubularSegments: 13,
            }),
            buildSculpted3DRibbonGeo({
                points: [
                    [side * 0.126, 0.092, -0.024], [side * 0.172, -0.004, -0.052],
                    [side * 0.198, -0.138, -0.068], [side * 0.216, -0.280, -0.114], [side * 0.188, -0.412, -0.126],
                ],
                width: 0.112, thickness: 0.046, outDir: [side * 0.84, 0.05, -0.54], tubularSegments: 13,
            })
        );
    }

    const buildSmoothWavyBackMantle = (width: number, length: number, zSlope: number, zOff: number) => {
        const geo = new THREE.BoxGeometry(width, length, 0.034, 18, 12, 1);
        const pos = geo.attributes.position as THREE.BufferAttribute;
        const halfLen = length * 0.5;
        const halfW = width * 0.5;

        for (let i = 0; i < pos.count; i++) {
            let x = pos.getX(i);
            let y = pos.getY(i);
            let z = pos.getZ(i);
            const tY = THREE.MathUtils.clamp((halfLen - y) / length, 0, 1);
            const nx = x / halfW;

            const flareW =
                tY < 0.65 ? THREE.MathUtils.lerp(0.88, 1.38, tY / 0.65) : THREE.MathUtils.lerp(1.38, 1.18, (tY - 0.65) / 0.35);
            x = x * flareW + Math.sin(tY * Math.PI * 2.2) * 0.014 * nx;

            const cupZ = 0.042 * (1.0 - nx * nx * 0.96);
            const waveZ = Math.sin(tY * Math.PI * 2.6 + Math.abs(nx) * 1.2) * 0.014 * tY;
            z = z * (1.0 - 0.46 * tY) + cupZ - zSlope * Math.pow(tY, 1.05) + waveZ + zOff;

            if (tY > 0.74) {
                const et = (tY - 0.74) / 0.26;
                y += (-0.056 * (1.0 - nx * nx * 0.85) + Math.cos(nx * Math.PI * 2.0) * 0.012) * et;
            }
            pos.setXYZ(i, x, y, z);
        }
        pos.needsUpdate = true;
        geo.computeVertexNormals();
        return geo;
    };

    const backUnderMantleGeo = buildSmoothWavyBackMantle(0.30, 0.45, 0.072, 0.0);
    const backWavyOuterGeo = buildSmoothWavyBackMantle(0.28, 0.40, 0.068, -0.014);

    const backWaveSpecs = [
        { x0: -0.128, x1: -0.166, x2: -0.184, xTip: -0.166, yTip: -0.40, z1: -0.022, z2: -0.052, zTip: -0.068, w: 0.098 },
        { x0: -0.088, x1: -0.118, x2: -0.104, xTip: -0.124, yTip: -0.44, z1: -0.032, z2: -0.064, zTip: -0.078, w: 0.096 },
        { x0: -0.044, x1: -0.062, x2: -0.042, xTip: -0.064, yTip: -0.47, z1: -0.038, z2: -0.072, zTip: -0.086, w: 0.098 },
        { x0: 0.000, x1: 0.014, x2: -0.012, xTip: 0.008, yTip: -0.49, z1: -0.042, z2: -0.076, zTip: -0.090, w: 0.102 },
        { x0: 0.044, x1: 0.062, x2: 0.042, xTip: 0.064, yTip: -0.47, z1: -0.038, z2: -0.072, zTip: -0.086, w: 0.098 },
        { x0: 0.088, x1: 0.118, x2: 0.104, xTip: 0.124, yTip: -0.44, z1: -0.032, z2: -0.064, zTip: -0.078, w: 0.096 },
        { x0: 0.128, x1: 0.166, x2: 0.184, xTip: 0.166, yTip: -0.40, z1: -0.022, z2: -0.052, zTip: -0.068, w: 0.098 },
    ];

    const backHighlightParts = backWaveSpecs.map((lk) =>
        buildSculpted3DRibbonGeo({
            points: [
                [lk.x0, 0.082, -0.006],
                [lk.x1, -0.034, lk.z1],
                [lk.x2, -0.182, lk.z2],
                [lk.x1 * 1.02, -0.320, lk.zTip + 0.006],
                [lk.xTip, lk.yTip, lk.zTip],
            ],
            width: lk.w, thickness: 0.026, outDir: [lk.x0 * 1.8, 0.08, -1.0], tubularSegments: 12, taperExp: 0.85,
        })
    );

    return {
        foreheadWispsGeo,
        frontCurtainsGeo: mergeParts(frontCurtainsParts),
        frontChestCurlsGeo: mergeParts(frontChestParts),
        sideLayeredGeo: mergeParts(sideLayeredParts),
        backUnderMantleGeo,
        backWavyOuterGeo,
        backHighlightsGeo: mergeParts(backHighlightParts),
    };
}

/**
 * Topi Tricorne + Gumpalan Bulu Ostrich Putih Lebar & Rapat (memeluk sisi kanan-belakang topi, bukan seperti cakar!)
 */
function buildBernadetteTricorneHatGeos() {
    const crownGeo = new THREE.CylinderGeometry(0.150, 0.176, 0.092, 18);

    const getBrimHeightAtAngle = (ang: number): number => {
        const a = Math.abs(normalizeAngle(ang));
        return (
            0.072 +
            Math.exp(-Math.pow(a / 0.30, 2)) * 0.072 +
            Math.exp(-Math.pow((a - 0.84) / 0.28, 2)) * 0.050 +
            Math.exp(-Math.pow((Math.PI - a) / 0.72, 2)) * 0.020
        );
    };

    const getBrimPoint = (ang: number, tY: number): THREE.Vector3 => {
        const a = Math.abs(normalizeAngle(ang));
        const h = getBrimHeightAtAngle(ang);
        const rTop =
            0.204 +
            Math.exp(-Math.pow(a / 0.95, 2)) * 0.044 +
            Math.exp(-Math.pow((a - 1.70) / 0.55, 2)) * -0.010 +
            Math.exp(-Math.pow((Math.PI - a) / 0.85, 2)) * 0.018;
        const r = THREE.MathUtils.lerp(0.180, rTop, Math.pow(tY, 0.85));
        return new THREE.Vector3(Math.sin(ang) * r * 1.02, tY * h, Math.cos(ang) * r * 1.07);
    };

    const segAng = 48;
    const segH = 6;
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

    const baseFloor = new THREE.CylinderGeometry(0.184, 0.184, 0.012, 20);
    baseFloor.scale(1.02, 1.0, 1.07);
    baseFloor.translate(0, 0.004, 0);
    const brimContinuousGeo = mergeParts([brimWallGeo, baseFloor]);

    const rimPts: THREE.Vector3[] = [];
    for (let i = 0; i < 48; i++) {
        const p = getBrimPoint((i / 48) * Math.PI * 2, 1.0);
        p.x *= 1.01;
        p.z *= 1.01;
        rimPts.push(p);
    }
    const continuousGoldRim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true), 64, 0.009, 6, true);

    const pMid = getBrimPoint(0, 0.56);
    const crestCenter = new THREE.OctahedronGeometry(0.019, 0);
    crestCenter.scale(0.85, 1.75, 0.50);
    crestCenter.translate(pMid.x, pMid.y, pMid.z + 0.007);

    const trimParts: THREE.BufferGeometry[] = [continuousGoldRim, crestCenter];
    for (const side of [-1, 1]) {
        const pts = [getBrimPoint(side * 0.08, 0.22), getBrimPoint(side * 0.42, 0.56), getBrimPoint(side * 0.78, 0.86)];
        pts.forEach((p) => p.multiplyScalar(1.025));
        trimParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.0058, 5, false));
    }
    const goldTrimGeo = mergeParts(trimParts);

    const chainStart = getBrimPoint(-0.88, 0.12);
    const chainCurve = new THREE.CatmullRomCurve3([
        chainStart,
        new THREE.Vector3(chainStart.x - 0.016, -0.044, chainStart.z - 0.020),
        new THREE.Vector3(chainStart.x - 0.018, -0.096, chainStart.z - 0.038),
    ]);
    const chainCharm = new THREE.OctahedronGeometry(0.010, 0);
    chainCharm.scale(0.85, 1.4, 0.85);
    chainCharm.translate(chainStart.x - 0.018, -0.106, chainStart.z - 0.038);
    const sideChainGeo = mergeParts([new THREE.TubeGeometry(chainCurve, 10, 0.0020, 4, false), chainCharm]);

    // Bulu ostrich putih tebal, lebar, & saling bertumpuk rapat (siluet lembut seperti bulu burung asli)
    const plumesMainGeo = mergeParts([
        buildSculpted3DRibbonGeo({
            points: [[-0.125, 0.056, -0.045], [-0.198, 0.168, -0.092], [-0.268, 0.152, -0.145], [-0.295, 0.025, -0.175]],
            width: 0.168, thickness: 0.056, outDir: [-0.78, 0.52, -0.35], tubularSegments: 12, rootScale: 0.68, peakPos: 0.42, taperExp: 0.58, minTipScale: 0.16,
        }),
        buildSculpted3DRibbonGeo({
            points: [[-0.112, 0.062, -0.068], [-0.172, 0.188, -0.125], [-0.228, 0.178, -0.182], [-0.245, 0.062, -0.215]],
            width: 0.158, thickness: 0.052, outDir: [-0.62, 0.60, -0.50], tubularSegments: 12, rootScale: 0.65, peakPos: 0.44, taperExp: 0.58, minTipScale: 0.16,
        }),
        buildSculpted3DRibbonGeo({
            points: [[-0.138, 0.050, -0.026], [-0.216, 0.128, -0.058], [-0.282, 0.092, -0.095], [-0.296, -0.025, -0.118]],
            width: 0.145, thickness: 0.048, outDir: [-0.88, 0.40, -0.24], tubularSegments: 11, rootScale: 0.64, peakPos: 0.40, taperExp: 0.60, minTipScale: 0.15,
        }),
    ]);

    const plumesShadowGeo = mergeParts([
        buildSculpted3DRibbonGeo({
            points: [[-0.120, 0.054, -0.056], [-0.188, 0.154, -0.108], [-0.252, 0.132, -0.162], [-0.275, 0.008, -0.194]],
            width: 0.156, thickness: 0.050, outDir: [-0.72, 0.54, -0.44], tubularSegments: 11, rootScale: 0.64, peakPos: 0.42, taperExp: 0.60, minTipScale: 0.15,
        }),
        buildSculpted3DRibbonGeo({
            points: [[-0.105, 0.058, -0.082], [-0.156, 0.162, -0.142], [-0.202, 0.136, -0.198], [-0.212, 0.022, -0.232]],
            width: 0.142, thickness: 0.046, outDir: [-0.52, 0.56, -0.64], tubularSegments: 11, rootScale: 0.62, peakPos: 0.42, taperExp: 0.60, minTipScale: 0.15,
        }),
    ]);

    return { crownGeo, brimContinuousGeo, goldTrimGeo, sideChainGeo, plumesMainGeo, plumesShadowGeo };
}

function buildTailoredCaptainJacketGeos() {
    const height = 0.45;
    const halfH = height * 0.5;
    const segR = 26;
    const segH = 10;

    const getGapAtT = (tY: number) =>
        tY < 0.72 ? THREE.MathUtils.lerp(0.60, 0.28, Math.pow(tY / 0.72, 0.85)) : THREE.MathUtils.lerp(0.28, 0.42, (tY - 0.72) / 0.28);

    const getRadiusAtT = (tY: number) => {
        if (tY < 0.28) return THREE.MathUtils.lerp(0.166, 0.180, tY / 0.28);
        if (tY < 0.70) return THREE.MathUtils.lerp(0.180, 0.148, (tY - 0.28) / 0.42);
        return THREE.MathUtils.lerp(0.148, 0.194, (tY - 0.70) / 0.30);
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
        borderParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.010, 6, false));

        for (let b = 1; b <= 6; b++) {
            const tY = b / 7.5;
            const ang = side * (getGapAtT(tY) + 0.16);
            const rBase = getRadiusAtT(tY) + 0.006;
            const stud = new THREE.OctahedronGeometry(0.010, 0);
            stud.scale(1.1, 0.9, 0.6);
            stud.translate(Math.sin(ang) * rBase * 1.07, halfH - tY * height, Math.cos(ang) * rBase * 0.88);
            borderParts.push(stud);
        }
    }

    return { upperShellGeo, frontGoldBorderGeo: mergeParts(borderParts) };
}

function buildFrontCorsetLacingGeo(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    const topTrim = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.072, 0.072, 0.114),
        new THREE.Vector3(0.0, 0.056, 0.119),
        new THREE.Vector3(0.072, 0.072, 0.114),
    ]);
    parts.push(new THREE.TubeGeometry(topTrim, 10, 0.0045, 5, false));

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

function buildBernadette3LayerSkirtSystem() {
    const height = 0.56;
    const halfH = height * 0.5;
    const gapFront = 0.68;

    const coatTailsGeo = new THREE.CylinderGeometry(1.0, 1.0, height, 28, 6, true, gapFront, Math.PI * 2 - gapFront * 2);
    const cPos = coatTailsGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cPos.count; i++) {
        const ang = normalizeAngle(Math.atan2(cPos.getX(i), cPos.getZ(i)));
        let y = cPos.getY(i);
        const tY = THREE.MathUtils.clamp((halfH - y) / height, 0, 1);
        const rx = THREE.MathUtils.lerp(0.206, 0.395, Math.pow(tY, 0.88));
        const rz = THREE.MathUtils.lerp(0.170, 0.315, Math.pow(tY, 0.88));
        const distBack = Math.PI - Math.abs(ang);
        if (distBack < 0.58) y += Math.pow(1.0 - distBack / 0.58, 1.4) * 0.25 * tY;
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
            const rx = THREE.MathUtils.lerp(0.208, 0.397, Math.pow(tY, 0.88));
            const rz = THREE.MathUtils.lerp(0.172, 0.317, Math.pow(tY, 0.88));
            pts.push(new THREE.Vector3(Math.sin(ang) * rx, halfH - tY * height, Math.cos(ang) * rz));
        }
        edgeParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.009, 5, false));
    }
    const coatGoldEdgeGeo = mergeParts(edgeParts);

    const whiteH = 0.62;
    const whiteHalfH = whiteH * 0.5;
    const whiteSkirtGeo = new THREE.CylinderGeometry(1.0, 1.0, whiteH, 26, 6, true, -0.18, Math.PI * 1.48);
    const wPos = whiteSkirtGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < wPos.count; i++) {
        const ang = normalizeAngle(Math.atan2(wPos.getX(i), wPos.getZ(i)));
        let y = wPos.getY(i);
        const tY = THREE.MathUtils.clamp((whiteHalfH - y) / whiteH, 0, 1);
        const rx = THREE.MathUtils.lerp(0.160, 0.326, Math.pow(tY, 0.90));
        const rz = THREE.MathUtils.lerp(0.130, 0.258, Math.pow(tY, 0.90));
        if (Math.cos(ang) > 0 && Math.sin(ang) < 0.35) y += Math.max(0, (0.35 - Math.sin(ang)) / 0.75) * 0.22 * tY;
        if (tY > 0.70) y += Math.cos(ang * 4.0 + 0.5) * 0.052 * ((tY - 0.70) / 0.30);
        wPos.setXYZ(i, Math.sin(ang) * rx, y, Math.cos(ang) * rz);
    }
    wPos.needsUpdate = true;
    whiteSkirtGeo.computeVertexNormals();

    const blueH = 0.64;
    const blueHalfH = blueH * 0.5;
    const blueSkirtGeo = new THREE.CylinderGeometry(1.0, 1.0, blueH, 24, 6, true, 0.22, Math.PI * 1.38);
    const bPos = blueSkirtGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bPos.count; i++) {
        const ang = normalizeAngle(Math.atan2(bPos.getX(i), bPos.getZ(i)));
        let y = bPos.getY(i);
        const tY = THREE.MathUtils.clamp((blueHalfH - y) / blueH, 0, 1);
        const rx = THREE.MathUtils.lerp(0.148, 0.302, Math.pow(tY, 0.90));
        const rz = THREE.MathUtils.lerp(0.120, 0.238, Math.pow(tY, 0.90));
        if (tY > 0.70) y += Math.sin(ang * 4.0 + 0.8) * 0.048 * ((tY - 0.70) / 0.30);
        bPos.setXYZ(i, Math.sin(ang) * rx, y, Math.cos(ang) * rz);
    }
    bPos.needsUpdate = true;
    blueSkirtGeo.computeVertexNormals();

    return { coatTailsGeo, coatGoldEdgeGeo, whiteSkirtGeo, blueSkirtGeo };
}

function buildRightHipHornAndCompass(mats: BernadetteMaterialPalette): THREE.Group {
    const hipGroup = new THREE.Group();
    hipGroup.name = 'BernadetteHornAndCompass';
    hipGroup.position.set(-0.294, -0.258, 0.048);

    const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.035, 0.045, 0.055),
        new THREE.Vector3(-0.022, -0.025, 0.025),
        new THREE.Vector3(-0.052, -0.105, -0.025),
    ]);
    const hornBody = new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 12, 0.024, 8, false), mats.hornNavyMat);

    const mouthTip = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.020, 0.045, 8), mats.brassGoldMat);
    mouthTip.position.set(0.045, 0.058, 0.064);
    mouthTip.rotation.set(0.45, 0, 0.52);

    const midBand = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 6, 12), mats.brassGoldMat);
    midBand.position.set(-0.022, -0.025, 0.025);
    midBand.rotation.set(0.95, 0.35, 0.25);

    const bellFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.050, 0.074, 12), mats.brassGoldMat);
    bellFlare.position.set(-0.062, -0.132, -0.044);
    bellFlare.rotation.set(0.55, 0.22, -0.28);

    const bellRim = new THREE.Mesh(new THREE.TorusGeometry(0.049, 0.0055, 6, 14), mats.brassGoldMat);
    bellRim.position.set(-0.072, -0.162, -0.062);
    bellRim.rotation.set(Math.PI * 0.5 + 0.55, 0.22, -0.28);

    const compassChain = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.082, 5), mats.brassGoldMat);
    compassChain.position.set(-0.030, -0.155, -0.015);

    const compassCase = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.015, 16), [
        mats.brassGoldMat,
        mats.compassDialMat,
        mats.compassDialMat,
    ]);
    compassCase.rotation.z = Math.PI * 0.5;
    compassCase.rotation.y = 0.24;
    compassCase.position.set(-0.034, -0.215, -0.015);

    const compassRim = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0045, 6, 16), mats.brassGoldMat);
    compassRim.rotation.y = Math.PI * 0.5 + 0.24;
    compassRim.position.set(-0.034, -0.215, -0.015);

    hipGroup.add(hornBody, mouthTip, midBand, bellFlare, bellRim, compassChain, compassCase, compassRim);
    disableMeshShadows(hipGroup);
    return hipGroup;
}

function buildLeftHipScabbard(mats: BernadetteMaterialPalette): THREE.Group {
    const scabbard = new THREE.Group();
    scabbard.name = 'BernadetteRapierScabbard';
    scabbard.position.set(0.258, -0.238, -0.022);
    scabbard.rotation.set(0.84, 0.14, 0.26);

    const locket = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.020, 0.055, 8), mats.brassGoldMat);
    locket.position.y = 0.02;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.011, 0.50, 8), mats.beltLeatherMat);
    shaft.position.y = -0.24;
    const midRing = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.017, 0.026, 8), mats.brassGoldMat);
    midRing.position.y = -0.17;
    const chapeTip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.005, 0.068, 8), mats.brassGoldMat);
    chapeTip.position.y = -0.51;

    scabbard.add(locket, shaft, midRing, chapeTip);
    disableMeshShadows(scabbard);
    return scabbard;
}

function buildSleekPirateBootFootGeo(): THREE.BufferGeometry {
    const geo = new THREE.BoxGeometry(0.156, 0.124, 0.285, 2, 2, 4);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);
        if (z > 0.02) {
            const tToe = THREE.MathUtils.clamp((z - 0.02) / 0.1225, 0, 1);
            if (y > -0.02) y -= tToe * tToe * 0.036;
            x *= 1.0 - tToe * 0.12;
        }
        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildVNeckBustBlouseGeo(): THREE.BufferGeometry {
    const geo = new THREE.CylinderGeometry(0.104, 0.120, 0.124, 16, 4, false);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);
        if (y > 0.02 && z > 0.01) {
            y -= Math.exp(-Math.pow(x / 0.056, 2)) * 0.048 * ((y - 0.02) / 0.042);
        }
        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function createBernadetteGeometries() {
    const hairCrownGeo = new THREE.SphereGeometry(0.142, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48);
    hairCrownGeo.scale(0.95, 0.72, 0.94);

    const chestSkinVGeo = new THREE.CylinderGeometry(0.064, 0.094, 0.118, 12);
    chestSkinVGeo.scale(1.06, 1.0, 0.86);

    // Pelvis bridge menyambungkan pinggul & pangkal paha kanan secara mulus tanpa potongan datar
    const pelvisShortsGeo = new THREE.CylinderGeometry(0.148, 0.158, 0.165, 14);
    pelvisShortsGeo.scale(1.06, 1.0, 0.84);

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

    const hair = buildBernadetteLushWavyHairGeos();
    const hat = buildBernadetteTricorneHatGeos();
    const jacket = buildTailoredCaptainJacketGeos();
    const skirts = buildBernadette3LayerSkirtSystem();

    const epauletteParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
        const ep = new THREE.BoxGeometry(0.060, 0.018, 0.096);
        ep.rotateZ(-side * 0.22);
        ep.translate(side * 0.172, 0.214, 0.004);
        epauletteParts.push(ep);
    }

    const belt1 = new THREE.CylinderGeometry(0.192, 0.200, 0.044, 18);
    belt1.scale(1.10, 1.0, 0.90);
    belt1.translate(0, -0.182, 0.004);
    const belt2 = new THREE.CylinderGeometry(0.198, 0.208, 0.036, 18);
    belt2.scale(1.12, 1.0, 0.92);
    belt2.rotateZ(-0.18);
    belt2.translate(0, -0.214, 0.006);

    const buckle = new THREE.BoxGeometry(0.054, 0.054, 0.022);
    buckle.translate(-0.022, -0.192, 0.186);

    // Rantai emas pinggul ditarik mulus di luar ekor mantel belakang (0% terpotong kain!)
    const chainFront = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.048, -0.204, 0.186),
        new THREE.Vector3(-0.145, -0.248, 0.174),
        new THREE.Vector3(-0.232, -0.246, 0.060),
        new THREE.Vector3(-0.252, -0.222, -0.128),
    ]);
    const chainBack = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.252, -0.222, -0.132),
        new THREE.Vector3(-0.115, -0.282, -0.236),
        new THREE.Vector3(0.068, -0.278, -0.234),
        new THREE.Vector3(0.228, -0.226, -0.156),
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
    }

    return {
        headGeo: createBernadetteSculptedHeadGeo(),
        neckGeo: new THREE.CylinderGeometry(0.050, 0.064, 0.150, 10),
        chestSkinVGeo,
        pelvisShortsGeo,
        shirtCollarGeo: mergeParts(collarParts),
        shirtJabotGeo: mergeParts(jabotParts),
        corsetFrontLacingGeo: buildFrontCorsetLacingGeo(),
        hairCrownGeo,
        hairInnerWrapGeo: buildBernadetteInnerHairWrapGeo(),
        hairForeheadWispsGeo: hair.foreheadWispsGeo,
        hairFrontCurtainsGeo: hair.frontCurtainsGeo,
        hairFrontChestCurlsGeo: hair.frontChestCurlsGeo,
        hairSideLayeredGeo: hair.sideLayeredGeo,
        hairBackUnderMantleGeo: hair.backUnderMantleGeo,
        hairBackWavyOuterGeo: hair.backWavyOuterGeo,
        hairBackHighlightsGeo: hair.backHighlightsGeo,
        hatCrownGeo: hat.crownGeo,
        hatBrimContinuousGeo: hat.brimContinuousGeo,
        hatGoldTrimGeo: hat.goldTrimGeo,
        hatSideChainGeo: hat.sideChainGeo,
        hatPlumesMainGeo: hat.plumesMainGeo,
        hatPlumesShadowGeo: hat.plumesShadowGeo,
        torsoCorsetGeo: createFemaleHourglassTorsoGeo({
            totalHeight: 0.40, widthScale: 1.02, depthScale: 0.80,
            shoulderR: 0.130, bustR: 0.138, waistR: 0.106, hipR: 0.140, segments: 12,
        }),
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
            new THREE.TubeGeometry(chainFront, 16, 0.0046, 5, false),
            new THREE.TubeGeometry(chainBack, 16, 0.0046, 5, false),
        ]),
        shoulderCapGeo: new THREE.SphereGeometry(0.066, 8, 8),
        armUpperCoatGeo: createTaperedLimbGeo({ length: 0.215, radiusTop: 0.062, radiusMid: 0.064, radiusBot: 0.066, midFraction: 0.5, segments: 10 }),
        armForearmCoatGeo: createTaperedLimbGeo({ length: 0.210, radiusTop: 0.066, radiusMid: 0.070, radiusBot: 0.074, midFraction: 0.55, segments: 10 }),
        armTurnbackCuffGeo: new THREE.CylinderGeometry(0.086, 0.080, 0.068, 12),
        armCuffGoldTopGeo: new THREE.CylinderGeometry(0.089, 0.089, 0.015, 12),
        armCuffGoldBotGeo: new THREE.CylinderGeometry(0.083, 0.083, 0.014, 12),
        armLaceRuffleGeo: new THREE.CylinderGeometry(0.072, 0.060, 0.032, 12),
        handGeo: new THREE.BoxGeometry(0.074, 0.078, 0.074),
        thighPantsGeo: createTaperedLimbGeo({ length: 0.44, radiusTop: 0.084, radiusMid: 0.074, radiusBot: 0.066, midFraction: 0.48, segments: 8 }),
        thighStrapsLeatherGeo: mergeParts(strapLeatherParts),
        thighStrapsBuckleGeo: mergeParts(strapBuckleParts),
        bootShaftGeo: createTaperedLimbGeo({ length: 0.39, radiusTop: 0.092, radiusMid: 0.086, radiusBot: 0.076, midFraction: 0.42, segments: 8 }),
        bootCuffGeo: new THREE.CylinderGeometry(0.102, 0.094, 0.056, 8),
        bootFootGeo: buildSleekPirateBootFootGeo(),
        bootSoleGeo: new THREE.BoxGeometry(0.166, 0.046, 0.296),
    };
}

function getBernadetteGeometries(): BernadetteGeometryPalette {
    if (!cachedBernadetteGeometries) cachedBernadetteGeometries = createBernadetteGeometries();
    return cachedBernadetteGeometries;
}

function buildBernadetteRapierSparkles(mats: BernadetteMaterialPalette): THREE.Points {
    const count = 22;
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

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.13, 8), mats.rapierGripMat);
    grip.position.y = -0.02;
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.025, 0), mats.brassGoldMat);
    pommel.position.y = -0.095;

    const bellGuard = new THREE.Mesh(
        new THREE.SphereGeometry(0.068, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
        mats.brassGoldMat
    );
    bellGuard.rotation.x = Math.PI;
    bellGuard.position.y = 0.068;

    const bellRim = new THREE.Mesh(new THREE.TorusGeometry(0.067, 0.0055, 6, 18), mats.brassGoldMat);
    bellRim.rotation.x = Math.PI * 0.5;
    bellRim.position.y = 0.068;

    const crossGuard = new THREE.Mesh(new THREE.BoxGeometry(0.160, 0.016, 0.020), mats.brassGoldMat);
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

    const body = new THREE.Mesh(geos.torsoCorsetGeo, mats.vestNavyMat);
    body.name = 'BernadetteCaptainBody';
    body.position.set(0, 1.29, 0);
    body.userData.basePos = new THREE.Vector3(0, 1.29, 0);
    body.userData.defaultPos = body.userData.basePos.clone();
    body.castShadow = true;
    group.add(body);

    const pelvisShorts = new THREE.Mesh(geos.pelvisShortsGeo, mats.pantsCharcoalMat);
    pelvisShorts.position.set(0, -0.27, 0);

    const corsetFrontLacing = new THREE.Mesh(geos.corsetFrontLacingGeo, mats.brassGoldMat);
    const bustBlouse = new THREE.Mesh(geos.bustBlouseGeo, mats.blousePleatMat);
    bustBlouse.position.set(0, 0.130, 0.056);
    bustBlouse.scale.set(1.06, 1.0, 0.86);

    const chestSkinV = new THREE.Mesh(geos.chestSkinVGeo, mats.skinMat);
    chestSkinV.position.set(0, 0.214, 0.022);
    disableMeshShadows(chestSkinV);

    const shirtCollar = new THREE.Mesh(geos.shirtCollarGeo, mats.shirtWhiteMat);
    const shirtJabot = new THREE.Mesh(geos.shirtJabotGeo, mats.shirtWhiteMat);

    const pendantGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.015, 0), mats.sapphireGemMat);
    pendantGem.position.set(0, 0.194, 0.118);
    const pendantSetting = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.0028, 6, 12), mats.brassGoldMat);
    pendantSetting.position.set(0, 0.194, 0.118);

    body.add(
        pelvisShorts,
        corsetFrontLacing,
        bustBlouse,
        chestSkinV,
        shirtCollar,
        shirtJabot,
        pendantGem,
        pendantSetting
    );

    const coatUpperShell = new THREE.Mesh(geos.coatUpperShellGeo, mats.coatCognacMat);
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
    skirtWhite.position.set(0, -0.48, 0);
    const skirtBlue = new THREE.Mesh(geos.skirtAsymBlueGeo, mats.skirtSlateBlueMat);
    skirtBlue.position.set(0, -0.49, 0);
    body.add(coatTails, coatTailsGoldEdge, skirtWhite, skirtBlue);

    const beltWaist = new THREE.Mesh(geos.beltWaistGeo, mats.beltLeatherMat);
    const beltChains = new THREE.Mesh(geos.beltBuckleAndChainsGeo, mats.brassGoldMat);
    const rightHipAccessories = buildRightHipHornAndCompass(mats);
    const leftHipScabbard = buildLeftHipScabbard(mats);
    body.add(beltWaist, beltChains, rightHipAccessories, leftHipScabbard);

    const cape = new THREE.Mesh();
    cape.name = 'BernadetteHiddenCapePivot';
    cape.position.set(0, 1.49, -0.15);
    cape.visible = false;
    group.add(cape);

    const headGroup = new THREE.Group();
    headGroup.name = 'BernadetteHeadGroup';
    headGroup.position.set(0, 1.714, 0);
    headGroup.userData.basePos = new THREE.Vector3(0, 1.714, 0);
    headGroup.userData.defaultPos = headGroup.userData.basePos.clone();

    const headMesh = new THREE.Mesh(geos.headGeo, mats.headSlotMaterials);
    headMesh.name = 'BernadetteHead';
    const neckMesh = new THREE.Mesh(geos.neckGeo, mats.neckSkinMat);
    neckMesh.position.set(0, -0.156, 0);
    disableMeshShadows(headMesh);
    disableMeshShadows(neckMesh);
    headGroup.add(headMesh, neckMesh);

    const hairCrown = new THREE.Mesh(geos.hairCrownGeo, mats.hairMainMat);
    hairCrown.position.set(0, 0.064, -0.008);
    const hairInnerWrap = new THREE.Mesh(geos.hairInnerWrapGeo, mats.hairInnerMat);
    hairInnerWrap.position.set(0, -0.020, -0.004);
    const hairForeheadWisps = new THREE.Mesh(geos.hairForeheadWispsGeo, mats.hairHighlightMat);
    const hairFrontCurtains = new THREE.Mesh(geos.hairFrontCurtainsGeo, mats.hairMainMat);
    const hairFrontChestCurls = new THREE.Mesh(geos.hairFrontChestCurlsGeo, mats.hairHighlightMat);
    const hairSideLayered = new THREE.Mesh(geos.hairSideLayeredGeo, mats.hairMainMat);
    [hairCrown, hairInnerWrap, hairForeheadWisps, hairFrontCurtains, hairFrontChestCurls, hairSideLayered].forEach(
        (m) => {
            disableMeshShadows(m);
            headGroup.add(m);
        }
    );

    const hairGroup = new THREE.Group();
    hairGroup.name = 'BernadetteLongHair';
    hairGroup.position.set(0, 0.016, -0.104);
    const hairBackUnder = new THREE.Mesh(geos.hairBackUnderMantleGeo, mats.hairInnerMat);
    hairBackUnder.position.set(0, -0.20, 0.004);
    const hairBackOuter = new THREE.Mesh(geos.hairBackWavyOuterGeo, mats.hairMainMat);
    hairBackOuter.position.set(0, -0.16, -0.008);
    const hairBackHighlights = new THREE.Mesh(geos.hairBackHighlightsGeo, mats.hairHighlightMat);
    [hairBackUnder, hairBackOuter, hairBackHighlights].forEach((m) => {
        disableMeshShadows(m);
        hairGroup.add(m);
    });
    headGroup.add(hairGroup);

    const hatGroup = new THREE.Group();
    hatGroup.name = 'BernadetteTricorneHat';
    hatGroup.position.set(0.004, 0.068, -0.002);
    hatGroup.rotation.set(0.032, 0.05, 0.052);

    const hatCrown = new THREE.Mesh(geos.hatCrownGeo, mats.hatCrownMat);
    hatCrown.position.y = 0.048;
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

    const buildBernadetteArm = (isLeft: boolean) => {
        const sign = isLeft ? 1 : -1;
        const armX = 0.228 * sign;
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
        armPoseGroup.rotation.z = isLeft ? 0.22 : -0.44;
        armPoseGroup.rotation.x = isLeft ? -0.06 : -0.22;

        const upperSleeve = new THREE.Mesh(geos.armUpperCoatGeo, mats.coatCognacMat);
        upperSleeve.castShadow = true;
        armPoseGroup.add(upperSleeve);

        const forearm = new THREE.Group();
        forearm.position.set(0, -0.215, 0);
        forearm.rotation.x = isLeft ? -0.14 : -0.34;
        forearm.rotation.z = isLeft ? 0.04 : -0.08;

        const lowerSleeve = new THREE.Mesh(geos.armForearmCoatGeo, mats.coatCognacMat);
        lowerSleeve.castShadow = true;
        const turnbackCuff = new THREE.Mesh(geos.armTurnbackCuffGeo, mats.coatCognacMat);
        turnbackCuff.position.set(0, -0.168, 0);
        const cuffGoldTop = new THREE.Mesh(geos.armCuffGoldTopGeo, mats.brassGoldMat);
        cuffGoldTop.position.set(0, -0.136, 0);
        const cuffGoldBot = new THREE.Mesh(geos.armCuffGoldBotGeo, mats.brassGoldMat);
        cuffGoldBot.position.set(0, -0.198, 0);
        const laceRuffle = new THREE.Mesh(geos.armLaceRuffleGeo, mats.shirtWhiteMat);
        laceRuffle.position.set(0, -0.214, 0);
        forearm.add(lowerSleeve, turnbackCuff, cuffGoldTop, cuffGoldBot, laceRuffle);

        const hand = new THREE.Group();
        hand.position.set(0, -0.232, 0.004);
        const handMesh = new THREE.Mesh(geos.handGeo, mats.skinMat);
        handMesh.position.set(0, -0.036, 0.008);
        disableMeshShadows(handMesh);
        hand.add(handMesh);

        forearm.add(hand);
        armPoseGroup.add(forearm);
        arm.add(armPoseGroup);
        group.add(arm);
        return { arm, forearm, hand };
    };

    const { arm: rightArm, hand: rightHand } = buildBernadetteArm(false);
    const { arm: leftArm, forearm: leftForearm, hand: leftHand } = buildBernadetteArm(true);

    const weapon = new THREE.Group();
    weapon.name = 'RogueDagger';
    weapon.visible = false;
    rightHand.add(weapon);

    const { root: skinSignatureWeapon, sparkles: skinParticles } = buildBernadetteSignatureRapier(mats);
    skinSignatureWeapon.position.set(-0.014, -0.040, 0.032);
    skinSignatureWeapon.visible = true;
    rightHand.add(skinSignatureWeapon);

    const buildBernadetteLeg = (posX: number, isLeft: boolean): { leg: THREE.Group; knee: THREE.Group } => {
        const leg = new THREE.Group();
        leg.position.set(posX, 0.96, 0);
        const sign = isLeft ? 1 : -1;
        leg.rotation.z = -0.020 * sign;
        leg.rotation.y = 0.028 * sign;

        const thigh = new THREE.Mesh(geos.thighPantsGeo, mats.pantsCharcoalMat);
        thigh.castShadow = true;
        leg.add(thigh);

        if (!isLeft) {
            leg.add(
                new THREE.Mesh(geos.thighStrapsLeatherGeo, mats.beltLeatherMat),
                new THREE.Mesh(geos.thighStrapsBuckleGeo, mats.brassGoldMat)
            );
        }

        const kneeGroup = new THREE.Group();
        kneeGroup.position.set(0, -0.44, 0);

        const bootShaft = new THREE.Mesh(geos.bootShaftGeo, mats.bootLeatherMat);
        bootShaft.castShadow = true;
        const bootCuff = new THREE.Mesh(geos.bootCuffGeo, mats.bootLeatherMat);
        bootCuff.position.set(0, -0.015, 0);
        const bootFoot = new THREE.Mesh(geos.bootFootGeo, mats.bootLeatherMat);
        bootFoot.position.set(0, -0.428, 0.044);
        const sole = new THREE.Mesh(geos.bootSoleGeo, mats.bootSoleMat);
        sole.position.set(0, -0.497, 0.044);
        sole.receiveShadow = true;

        kneeGroup.add(bootShaft, bootCuff, bootFoot, sole);
        leg.add(kneeGroup);
        group.add(leg);
        return { leg, knee: kneeGroup };
    };

    const leftLegObj = buildBernadetteLeg(0.120, true);
    const rightLegObj = buildBernadetteLeg(-0.120, false);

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
        gender: 'female',
        skinId: 'bernadette_rogue_female',
        tier,
        hairGroup,
        skinParticles,
    };
}