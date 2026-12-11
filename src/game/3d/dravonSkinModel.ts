import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CharacterClass } from '../../types/game';
import { PlayerMeshObjects } from './models';
import { createTaperedLimbGeo, disableMeshShadows } from './femaleAvatarPrimitives';

const DRAVON_SCALE = 1.25;

type DravonMaterialPalette = ReturnType<typeof createDravonMaterials>;
type DravonGeometryPalette = ReturnType<typeof createDravonGeometries>;

let cachedDravonMaterials: DravonMaterialPalette | null = null;
let cachedDravonGeometries: DravonGeometryPalette | null = null;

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

/**
 * Helai rambut / bilah zirah low-poly pahatan (profil 6-sisi berpunggungan tajam)
 * agar tumpukan surai merah tampak tebal, menyatu, dan bergerigi maskulin.
 */
function buildChunkyJaggedLockGeo(opts: {
    points: [number, number, number][];
    width: number;
    thickness: number;
    outDir: [number, number, number];
    tubularSegments?: number;
    rootScale?: number;
    peakPos?: number;
    taperExp?: number;
}): THREE.BufferGeometry {
    const curve = new THREE.CatmullRomCurve3(
        opts.points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
        false,
        'centripetal',
        0.5
    );
    const rings = opts.tubularSegments ?? 9;
    const radialSegs = 6;
    const rootScale = opts.rootScale ?? 0.84;
    const peakPos = opts.peakPos ?? 0.34;
    const taperExp = opts.taperExp ?? 1.02;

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
        [1.0, -0.18],
        [0.54, 0.56],
        [0.0, 0.94],
        [-0.54, 0.56],
        [-1.0, -0.18],
        [0.0, -0.50],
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
                ? THREE.MathUtils.lerp(rootScale, 1.10, t / peakPos)
                : Math.max(0.02, 1.10 * Math.pow(1.0 - (t - peakPos) / (1.0 - peakPos), taperExp));
        const scaleT = Math.max(0.02, scaleW * (1.0 - 0.16 * t));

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

/** Rantai besi 3D dengan mata rantai torus saling berkait */
function buildIronChainGeo(
    points: [number, number, number][],
    linkCount: number,
    linkRadius = 0.012,
    tubeRadius = 0.0040
): THREE.BufferGeometry {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const parts: THREE.BufferGeometry[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    const pt = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const twist = new THREE.Quaternion();

    for (let i = 0; i < linkCount; i++) {
        const t = linkCount > 1 ? i / (linkCount - 1) : 0.5;
        curve.getPoint(t, pt);
        curve.getTangent(t, tan).normalize();

        const link = new THREE.TorusGeometry(linkRadius, tubeRadius, 5, 8);
        link.scale(0.76, 1.34, 1.0);

        quat.setFromUnitVectors(up, tan);
        twist.setFromAxisAngle(tan, (i % 2) * (Math.PI * 0.5));
        quat.premultiply(twist);

        const mat = new THREE.Matrix4().compose(pt, quat, new THREE.Vector3(1, 1, 1));
        link.applyMatrix4(mat);
        parts.push(link);
    }
    return mergeParts(parts);
}

/** Kepala pria tegas & maskulin khas Medici/Dravon dengan puncak tengkorak membulat aman dari clipping rambut */
function createDravonSculptedHeadGeo(): THREE.BufferGeometry {
    const hx = 0.120;
    const hy = 0.134;
    const hz = 0.118;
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

        if (ny > 0.35) {
            const tTop = (ny - 0.35) / 0.65;
            const dome = Math.sqrt(Math.max(0.08, 1.0 - 0.72 * tTop * tTop));
            x *= dome;
            z *= dome;
        }

        if (ny < 0.04) x *= 1.0 - 0.06 * ((0.04 - ny) / 1.04);
        if (ny < -0.22) {
            const tJaw = (-0.22 - ny) / 0.78;
            x *= 1.0 - 0.30 * Math.pow(tJaw, 1.55);
            if (nz > 0) {
                const centerW = Math.exp(-Math.pow(nx / 0.56, 2));
                z *= 1.0 - 0.16 * Math.pow(tJaw, 1.50) * (1.0 - 0.48 * centerW);
                y -= 0.007 * Math.pow(tJaw, 1.9) * centerW;
            } else {
                z *= 1.0 - 0.25 * Math.pow(tJaw, 1.32);
            }
            if (ny < -0.80) {
                const tBot = (-0.80 - ny) / 0.20;
                const underPull = 1.0 - 0.12 * tBot * tBot;
                x *= underPull;
                z *= underPull;
            }
        }

        if (nz > 0.55) {
            const fw = (nz - 0.55) / 0.45;
            const browBoost = Math.exp(-Math.pow((ny - 0.12) / 0.16, 2)) * 0.008;
            z += (0.010 * (1.0 - nx * nx * 0.80) * (1.0 - ny * ny * 0.38) + browBoost) * fw;

            const noseX = Math.exp(-Math.pow(nx / 0.12, 2));
            const noseY = Math.exp(-Math.pow((ny + 0.34) / 0.14, 2));
            const bridgeY =
                ny > -0.34 && ny < 0.0 ? Math.exp(-Math.pow(nx / 0.11, 2)) * ((ny + 0.34) / 0.34) * 0.54 : 0;
            z += (0.016 * noseX * noseY + 0.006 * bridgeY) * fw;
        }

        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

/** Tekstur wajah 512x512 Dravon (Medici): tatapan tajam, rune darah dahi, seringai & luka pipi */
function createDravonFaceTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#e2bba2';
    ctx.fillRect(0, 0, 512, 512);

    const hairShade = ctx.createLinearGradient(0, 0, 0, 210);
    hairShade.addColorStop(0, 'rgba(54, 12, 18, 0.44)');
    hairShade.addColorStop(0.55, 'rgba(84, 34, 32, 0.14)');
    hairShade.addColorStop(1, 'rgba(226, 187, 162, 0)');
    ctx.fillStyle = hairShade;
    ctx.fillRect(0, 0, 512, 210);

    const faceContour = ctx.createRadialGradient(256, 282, 74, 256, 300, 272);
    faceContour.addColorStop(0, 'rgba(255, 238, 226, 0.22)');
    faceContour.addColorStop(0.54, 'rgba(226, 187, 162, 0)');
    faceContour.addColorStop(1, 'rgba(116, 66, 50, 0.46)');
    ctx.fillStyle = faceContour;
    ctx.fillRect(0, 0, 512, 512);

    // Tanda rune darah merah Medici tepat di tengah dahi
    ctx.fillStyle = '#a8121e';
    ctx.beginPath();
    ctx.moveTo(257, 178);
    ctx.lineTo(265, 206);
    ctx.lineTo(256, 220);
    ctx.lineTo(248, 205);
    ctx.closePath();
    ctx.fill();

    // Bekas luka abu/bakar gelap khas Medici di rahang/pipi kiri bawah
    const drawScarPatch = (x: number, y: number, rx: number, ry: number, rot: number, alpha: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.fillStyle = `rgba(60, 28, 30, ${alpha})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    };
    drawScarPatch(362, 396, 30, 15, -0.35, 0.46);
    drawScarPatch(390, 376, 24, 12, -0.52, 0.50);
    drawScarPatch(344, 418, 22, 10, -0.22, 0.40);
    ctx.strokeStyle = 'rgba(42, 14, 16, 0.72)';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(334, 414);
    ctx.lineTo(366, 392);
    ctx.lineTo(398, 366);
    ctx.moveTo(354, 422);
    ctx.lineTo(384, 398);
    ctx.stroke();

    const drawFierceEye = (cx: number, isRight: boolean) => {
        const dir = isRight ? 1 : -1;
        const cy = 286;

        ctx.fillStyle = 'rgba(104, 44, 40, 0.30)';
        ctx.beginPath();
        ctx.ellipse(cx + 4 * dir, cy + 4, 68, 26, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx - 64 * dir, cy + 10);
        ctx.bezierCurveTo(cx - 28 * dir, cy - 20, cx + 32 * dir, cy - 22, cx + 70 * dir, cy - 10);
        ctx.bezierCurveTo(cx + 46 * dir, cy + 19, cx - 26 * dir, cy + 21, cx - 64 * dir, cy + 10);
        ctx.closePath();

        const scleraGrad = ctx.createLinearGradient(cx, cy - 20, cx, cy + 19);
        scleraGrad.addColorStop(0, '#b2b8c4');
        scleraGrad.addColorStop(0.38, '#f6f8fc');
        scleraGrad.addColorStop(1, '#eaeef6');
        ctx.fillStyle = scleraGrad;
        ctx.fill();
        ctx.clip();

        const ix = cx - 2 * dir;
        const iy = cy + 1;
        const irisGrad = ctx.createLinearGradient(ix, iy - 26, ix, iy + 26);
        irisGrad.addColorStop(0, '#2a0406');
        irisGrad.addColorStop(0.36, '#7a1216');
        irisGrad.addColorStop(0.72, '#c82e24');
        irisGrad.addColorStop(1, '#ff8e42');
        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        ctx.ellipse(ix, iy, 26, 25, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#1a0405';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.ellipse(ix, iy, 26, 25, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#120203';
        ctx.beginPath();
        ctx.ellipse(ix, iy + 1, 10, 11, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 198, 128, 0.72)';
        ctx.beginPath();
        ctx.ellipse(ix, iy + 12, 11, 4.6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(26, 8, 8, 0.38)';
        ctx.fillRect(cx - 72, cy - 28, 144, 16);

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ix - 9.5, iy - 6, 5.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ix + 8.5, iy + 6.5, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = '#1b0d0e';
        ctx.lineWidth = 11.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 64 * dir, cy + 10);
        ctx.bezierCurveTo(cx - 28 * dir, cy - 20, cx + 32 * dir, cy - 22, cx + 72 * dir, cy - 11);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(72, 34, 32, 0.58)';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(cx - 28 * dir, cy + 18);
        ctx.quadraticCurveTo(cx + 12 * dir, cy + 21, cx + 52 * dir, cy + 10);
        ctx.stroke();

        ctx.strokeStyle = '#5e1118';
        ctx.lineWidth = 11.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 60 * dir, cy - 22);
        ctx.quadraticCurveTo(cx + 2 * dir, cy - 44, cx + 70 * dir, cy - 40);
        ctx.stroke();
    };

    drawFierceEye(146, false);
    drawFierceEye(366, true);

    ctx.fillStyle = 'rgba(126, 76, 58, 0.54)';
    ctx.beginPath();
    ctx.moveTo(254, 300);
    ctx.lineTo(244, 362);
    ctx.lineTo(260, 366);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 240, 232, 0.46)';
    ctx.beginPath();
    ctx.ellipse(258, 354, 3.6, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff5f2';
    ctx.beginPath();
    ctx.moveTo(212, 412);
    ctx.quadraticCurveTo(258, 418, 306, 398);
    ctx.quadraticCurveTo(264, 434, 212, 412);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#5c2022';
    ctx.lineWidth = 5.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(206, 412);
    ctx.bezierCurveTo(242, 420, 278, 414, 310, 396);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(116, 56, 52, 0.58)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(220, 420);
    ctx.quadraticCurveTo(262, 434, 300, 408);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(118, 70, 54, 0.42)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(238, 444);
    ctx.quadraticCurveTo(256, 450, 274, 444);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

/**
 * Tekstur 360° (512x256) untuk zirah dada anatomis melengkung (tanpa bingkai kotak!).
 * Pada CylinderGeometry(..., thetaStart = Math.PI), tepat tengah depan (+Z) berada di x = 256 (u = 0.5).
 */
function createDravonCuirassTextures(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
    const W = 512;
    const H = 256;
    const cMap = document.createElement('canvas');
    cMap.width = W;
    cMap.height = H;
    const ctx = cMap.getContext('2d')!;

    const cEm = document.createElement('canvas');
    cEm.width = W;
    cEm.height = H;
    const eCtx = cEm.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, W, H);

    const vGrad = ctx.createLinearGradient(0, 0, 0, H);
    vGrad.addColorStop(0, '#4d5362');
    vGrad.addColorStop(0.35, '#3b404c');
    vGrad.addColorStop(0.75, '#2b2f38');
    vGrad.addColorStop(1, '#20232b');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, W, H);

    for (const sx of [128, 384]) {
        const sideShade = ctx.createRadialGradient(sx, 128, 12, sx, 128, 86);
        sideShade.addColorStop(0, 'rgba(12, 14, 18, 0.55)');
        sideShade.addColorStop(1, 'rgba(12, 14, 18, 0)');
        ctx.fillStyle = sideShade;
        ctx.fillRect(sx - 90, 0, 180, H);
    }

    ctx.strokeStyle = 'rgba(156, 166, 188, 0.55)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(256, 16);
    ctx.lineTo(256, 240);
    ctx.stroke();

    const plateRows = [
        { ySide: 44, yCenter: 78, w: 120 },
        { ySide: 102, yCenter: 134, w: 112 },
        { ySide: 152, yCenter: 180, w: 98 },
        { ySide: 196, yCenter: 222, w: 88 },
    ];
    for (const row of plateRows) {
        ctx.strokeStyle = 'rgba(10, 12, 16, 0.85)';
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(256 - row.w, row.ySide);
        ctx.quadraticCurveTo(256 - row.w * 0.45, row.yCenter - 6, 256, row.yCenter);
        ctx.quadraticCurveTo(256 + row.w * 0.45, row.yCenter - 6, 256 + row.w, row.ySide);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(164, 174, 196, 0.42)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(256 - row.w, row.ySide - 3);
        ctx.quadraticCurveTo(256 - row.w * 0.45, row.yCenter - 9, 256, row.yCenter - 3);
        ctx.quadraticCurveTo(256 + row.w * 0.45, row.yCenter - 9, 256 + row.w, row.ySide - 3);
        ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(14, 16, 22, 0.65)';
    ctx.lineWidth = 4;
    for (const by of [76, 138, 194]) {
        ctx.beginPath();
        ctx.moveTo(0, by);
        ctx.lineTo(68, by - 12);
        ctx.moveTo(W, by);
        ctx.lineTo(W - 68, by - 12);
        ctx.stroke();
    }

    const drawFlameSlit = (pts: [number, number][]) => {
        const drawPath = (g: CanvasRenderingContext2D, color: string, blur: number) => {
            g.save();
            g.shadowColor = '#ff3006';
            g.shadowBlur = blur;
            g.fillStyle = color;
            g.beginPath();
            g.moveTo(pts[0][0], pts[0][1]);
            for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
            g.closePath();
            g.fill();
            g.restore();
        };
        drawPath(ctx, '#ff4810', 8);
        drawPath(ctx, '#ffae44', 0);
        drawPath(eCtx, '#ff3608', 14);
        drawPath(eCtx, '#ffa63a', 4);
    };

    for (const s of [-1, 1]) {
        const mx = (dx: number) => 256 + s * dx;
        drawFlameSlit([
            [mx(10), 54],
            [mx(42), 34],
            [mx(74), 44],
            [mx(44), 48],
            [mx(14), 68],
        ]);
        drawFlameSlit([
            [mx(10), 96],
            [mx(48), 78],
            [mx(78), 94],
            [mx(46), 96],
            [mx(14), 112],
        ]);
        drawFlameSlit([
            [mx(8), 148],
            [mx(34), 136],
            [mx(44), 148],
            [mx(18), 160],
        ]);
        drawFlameSlit([
            [mx(7), 188],
            [mx(28), 178],
            [mx(36), 190],
            [mx(14), 200],
        ]);
    }

    drawFlameSlit([
        [256, 72],
        [262, 108],
        [256, 134],
        [250, 108],
    ]);

    const map = new THREE.CanvasTexture(cMap);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    map.needsUpdate = true;

    const emissiveMap = new THREE.CanvasTexture(cEm);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = 4;
    emissiveMap.needsUpdate = true;

    return { map, emissiveMap };
}

function createTatteredCrimsonClothTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#781818');
    grad.addColorStop(0.45, '#b2291e');
    grad.addColorStop(0.84, '#9a1e18');
    grad.addColorStop(1, '#360a0b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    for (let x = 0; x < 128; x += 32) {
        const fold = ctx.createLinearGradient(x, 0, x + 32, 0);
        fold.addColorStop(0, 'rgba(24, 4, 5, 0.24)');
        fold.addColorStop(0.5, 'rgba(255, 116, 86, 0.08)');
        fold.addColorStop(1, 'rgba(24, 4, 5, 0.24)');
        ctx.fillStyle = fold;
        ctx.fillRect(x, 0, 32, 128);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(2, 1);
    tex.needsUpdate = true;
    return tex;
}

function createDravonEmberTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 240, 195, 1)');
    grad.addColorStop(0.28, 'rgba(255, 86, 22, 0.94)');
    grad.addColorStop(0.62, 'rgba(130, 16, 12, 0.48)');
    grad.addColorStop(1, 'rgba(14, 4, 4, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createDarkSmokeTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(16, 5, 8, 0.92)');
    grad.addColorStop(0.48, 'rgba(38, 9, 12, 0.62)');
    grad.addColorStop(1, 'rgba(16, 5, 8, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createDravonMaterials() {
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xe2bba2, emissive: 0xe2bba2, emissiveIntensity: 0.08 });
    const neckSkinMat = new THREE.MeshLambertMaterial({ color: 0xc59d84, emissive: 0xc59d84, emissiveIntensity: 0.07 });

    const faceTex = createDravonFaceTexture();
    const faceMat = new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: faceTex,
        emissive: 0xffffff,
        emissiveMap: faceTex,
        emissiveIntensity: 0.09,
    });

    const cuirassTex = createDravonCuirassTextures();
    const cuirassBodyMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: cuirassTex.map,
        emissive: 0xff4c14,
        emissiveMap: cuirassTex.emissiveMap,
        emissiveIntensity: 1.55,
        roughness: 0.38,
        metalness: 0.62,
    });

    const armorDarkMat = new THREE.MeshStandardMaterial({
        color: 0x3a3f4b,
        emissive: 0x13161d,
        emissiveIntensity: 0.22,
        roughness: 0.44,
        metalness: 0.60,
        flatShading: true,
        side: THREE.DoubleSide,
    });

    // Trim gunmetal elegan (tidak memantulkan kilau abu-abu pucat di bahu & pinggang)
    const armorTrimMat = new THREE.MeshStandardMaterial({
        color: 0x525968,
        emissive: 0x161920,
        emissiveIntensity: 0.20,
        roughness: 0.36,
        metalness: 0.72,
        flatShading: true,
        side: THREE.DoubleSide,
    });

    const hairDarkMat = new THREE.MeshStandardMaterial({
        color: 0x6b1020,
        emissive: 0x240409,
        emissiveIntensity: 0.20,
        roughness: 0.76,
        metalness: 0.03,
        flatShading: true,
        side: THREE.DoubleSide,
    });

    return {
        skinMat,
        neckSkinMat,
        headSlotMaterials: [skinMat, skinMat, hairDarkMat, skinMat, faceMat, hairDarkMat] as THREE.Material[],
        hairMainMat: new THREE.MeshStandardMaterial({
            color: 0x91182c,
            emissive: 0x36070f,
            emissiveIntensity: 0.24,
            roughness: 0.70,
            metalness: 0.04,
            flatShading: true,
            side: THREE.DoubleSide,
        }),
        hairDarkMat,
        hairTipMat: new THREE.MeshStandardMaterial({
            color: 0x9d1c32,
            emissive: 0x3a0811,
            emissiveIntensity: 0.24,
            roughness: 0.68,
            metalness: 0.04,
            flatShading: true,
            side: THREE.DoubleSide,
        }),
        cuirassBodyMat,
        cuirassSlotMaterials: [cuirassBodyMat, armorDarkMat, armorDarkMat] as THREE.Material[],
        armorDarkMat,
        armorTrimMat,
        underArmorMat: new THREE.MeshLambertMaterial({
            color: 0x272a32,
            emissive: 0x0e1014,
            emissiveIntensity: 0.16,
            flatShading: true,
        }),
        chainIronMat: new THREE.MeshStandardMaterial({
            color: 0x9aa2b2,
            metalness: 0.84,
            roughness: 0.24,
            emissive: 0x2a2f3a,
            emissiveIntensity: 0.26,
        }),
        emberGlowMat: new THREE.MeshStandardMaterial({
            color: 0xff4816,
            emissive: 0xff3b0c,
            emissiveIntensity: 1.75,
            roughness: 0.20,
            metalness: 0.18,
            flatShading: true,
        }),
        crystalRubyMat: new THREE.MeshStandardMaterial({
            color: 0xff2414,
            emissive: 0xe61c0e,
            emissiveIntensity: 1.55,
            roughness: 0.14,
            metalness: 0.20,
            flatShading: true,
        }),
        crimsonClothMat: new THREE.MeshLambertMaterial({
            color: 0xffffff,
            map: createTatteredCrimsonClothTexture(),
            emissive: 0x380a0b,
            emissiveIntensity: 0.18,
            flatShading: true,
            side: THREE.DoubleSide,
        }),
        leatherBeltMat: new THREE.MeshLambertMaterial({
            color: 0x4a3126,
            emissive: 0x1a100c,
            emissiveIntensity: 0.18,
            flatShading: true,
        }),
        swordBladeMat: new THREE.MeshStandardMaterial({
            color: 0xeaf0f8,
            metalness: 0.90,
            roughness: 0.16,
            emissive: 0x627082,
            emissiveIntensity: 0.32,
            flatShading: true,
        }),
        swordHiltMat: new THREE.MeshStandardMaterial({
            color: 0x2c303a,
            metalness: 0.74,
            roughness: 0.30,
            emissive: 0x0e1015,
            emissiveIntensity: 0.20,
            flatShading: true,
        }),
        swordGripMat: new THREE.MeshLambertMaterial({
            color: 0x5c2c24,
            flatShading: true,
        }),
        bootSoleMat: new THREE.MeshLambertMaterial({
            color: 0x181a20,
            flatShading: true,
        }),
        emberPointsMat: new THREE.PointsMaterial({
            size: 0.125,
            map: createDravonEmberTexture(),
            vertexColors: true,
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        }),
        smokePointsMat: new THREE.PointsMaterial({
            size: 0.21,
            map: createDarkSmokeTexture(),
            transparent: true,
            opacity: 0.82,
            depthWrite: false,
        }),
    };
}

function getDravonMaterials(): DravonMaterialPalette {
    if (!cachedDravonMaterials) cachedDravonMaterials = createDravonMaterials();
    return cachedDravonMaterials;
}

/**
 * Inner Skull Liner ketat (sewarna hairMainMat agar 0% celah gelap di belahan ubun-ubun,
 * menutup penuh tengkorak & pelipis tanpa pernah menyembul keluar dari helaian luar).
 */
function buildSculptedSkullHairBaseGeo(): THREE.BufferGeometry {
    const geo = new THREE.SphereGeometry(1.0, 20, 14);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        const ux = pos.getX(i);
        const uy = pos.getY(i);
        const uz = pos.getZ(i);

        const ang = Math.atan2(ux, uz);
        const absAng = Math.abs(ang);
        const sq = 1.0 + 0.08 * Math.pow(Math.sin(2 * ang), 2);

        let x = ux * 0.132 * sq;
        let y = 0.008 + uy * (uy >= 0 ? 0.142 : 0.138);
        let z = uz * (uz >= 0 ? 0.127 : 0.140) * sq - 0.006;

        if (uz < 0.0 && uy < 0.05) {
            const tBack = THREE.MathUtils.clamp((0.05 - uy) / 1.05, 0, 1);
            z -= tBack * 0.024 * (-uz);
        }

        const angMask = 1.0 - THREE.MathUtils.smoothstep(absAng, 0.56, 0.78);
        const topMask = 1.0 - THREE.MathUtils.smoothstep(uy, 0.36, 0.54);
        const frontMask = THREE.MathUtils.smoothstep(uz, 0.22, 0.52);
        const faceOpen = angMask * topMask * frontMask;
        if (faceOpen > 0.001) {
            z = THREE.MathUtils.lerp(z, 0.028, faceOpen);
            x = THREE.MathUtils.lerp(x, x * 0.74, faceOpen);
        }

        if (uz > -0.15 && uy < -0.58) {
            const tUnder = THREE.MathUtils.smoothstep(-uy, 0.58, 0.96);
            y = THREE.MathUtils.lerp(y, -0.092, tUnder);
            if (uz > 0.05) z = THREE.MathUtils.lerp(z, 0.022, tUnder);
        }

        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

/**
 * Surai Merah Kasar Menyatu Penuh 360° (0% Celah Ubun-Ubun & 0% Tonjolan Sayap dari Atas):
 * - Seluruh akar poni depan, pita samping, dan crest tengah bertaut rapat di z = 0.054..0.058.
 * - Lebar bahu-atas surai dirampingkan sehingga dari tampak atas melengkung alami seperti surai tersapu angin.
 */
function buildDravonSpikyHairGeos() {
    const hairBaseGeo = buildSculptedSkullHairBaseGeo();

    // 1. Poni depan asimetris + 3 pita samping menyapu mulus dari mahkota atas ke surai punggung
    const frontMain: THREE.BufferGeometry[] = [
        // Helai poni kanan ikonik: turun tegas di atas zirah dada kanan (-X)
        buildChunkyJaggedLockGeo({
            points: [
                [-0.006, 0.156, 0.056],
                [-0.070, 0.106, 0.122],
                [-0.114, -0.008, 0.128],
                [-0.110, -0.150, 0.180],
                [-0.082, -0.340, 0.204],
            ],
            width: 0.112, thickness: 0.042, outDir: [-0.36, 0.18, 0.92], tubularSegments: 10, rootScale: 0.76, peakPos: 0.30, taperExp: 0.94,
        }),
        // Poni kiri: membingkai pipi & rahang kiri (+X) dengan ujung runcing rapi menyapu ke belakang
        buildChunkyJaggedLockGeo({
            points: [
                [0.006, 0.156, 0.056],
                [0.072, 0.104, 0.120],
                [0.118, -0.006, 0.106],
                [0.130, -0.145, 0.036],
            ],
            width: 0.104, thickness: 0.038, outDir: [0.46, 0.20, 0.86], tubularSegments: 8, rootScale: 0.76, peakPos: 0.28,
        }),
    ];

    // Tiga pita samping per sisi (dirampingkan di sudut belakang-atas agar bebas tonjolan telinga dari tampak atas!)
    for (const sgn of [-1, 1]) {
        frontMain.push(
            // Pita Samping A (pelipis depan tepat di belakang poni -> mengalir ke belakang rahang)
            buildChunkyJaggedLockGeo({
                points: [
                    [sgn * 0.016, 0.158, 0.044],
                    [sgn * 0.102, 0.108, 0.072],
                    [sgn * 0.136, -0.010, 0.030],
                    [sgn * 0.144, -0.150, -0.048],
                    [sgn * 0.158, -0.275, -0.135],
                ],
                width: 0.116, thickness: 0.044, outDir: [sgn * 0.88, 0.30, 0.25], tubularSegments: 9, rootScale: 0.72, peakPos: 0.34, taperExp: 0.96,
            }),
            // Pita Samping B (sisi tengah kepala -> menjembatani pelipis & belakang tanpa mekar di atas!)
            buildChunkyJaggedLockGeo({
                points: [
                    [sgn * 0.014, 0.160, 0.008],
                    [sgn * 0.098, 0.116, 0.002],
                    [sgn * 0.138, -0.010, -0.068],
                    [sgn * 0.164, -0.165, -0.154],
                    [sgn * 0.184, -0.335, -0.222],
                ],
                width: 0.130, thickness: 0.046, outDir: [sgn * 0.85, 0.34, -0.25], tubularSegments: 9, rootScale: 0.74, peakPos: 0.36, taperExp: 0.96,
            }),
            // Pita Samping C (sisi belakang kepala -> melengkung mulus dari ubun-ubun menyatu ke surai punggung!)
            buildChunkyJaggedLockGeo({
                points: [
                    [sgn * 0.012, 0.160, -0.022],
                    [sgn * 0.084, 0.120, -0.072],
                    [sgn * 0.134, -0.020, -0.148],
                    [sgn * 0.172, -0.205, -0.222],
                    [sgn * 0.192, -0.420, -0.256],
                ],
                width: 0.136, thickness: 0.048, outDir: [sgn * 0.72, 0.32, -0.58], tubularSegments: 9, rootScale: 0.74, peakPos: 0.38, taperExp: 0.96,
            })
        );
    }

    // 2. Kipas Mahkota Atas (Crest tengah dimajukan tepat ke z=0.056 -> 0% celah segitiga di belahan ubun-ubun!)
    const frontTips: THREE.BufferGeometry[] = [
        buildChunkyJaggedLockGeo({
            points: [[-0.004, 0.158, 0.064], [-0.044, 0.120, 0.124], [-0.082, 0.066, 0.132]],
            width: 0.058, thickness: 0.024, outDir: [-0.22, 0.38, 0.89], tubularSegments: 7, rootScale: 0.70,
        }),
        buildChunkyJaggedLockGeo({
            points: [[0.006, 0.158, 0.064], [0.048, 0.118, 0.122], [0.086, 0.064, 0.128]],
            width: 0.056, thickness: 0.024, outDir: [0.24, 0.38, 0.89], tubularSegments: 7, rootScale: 0.70,
        }),
        // Crest tengah: berawal langsung di titik belahan dahi (z=0.056), menutup total lubang ubun-ubun!
        buildChunkyJaggedLockGeo({
            points: [
                [0.000, 0.158, 0.056],
                [0.000, 0.168, -0.020],
                [0.000, 0.140, -0.105],
                [0.000, 0.025, -0.188],
                [0.000, -0.185, -0.258],
            ],
            width: 0.150, thickness: 0.050, outDir: [0.0, 0.62, -0.78], tubularSegments: 10, rootScale: 0.64, peakPos: 0.36, taperExp: 0.96,
        }),
    ];

    // Dua pengapit mahkota atas menyapu rapat tepat di antara crest tengah & Pita Samping C
    for (const sgn of [-1, 1]) {
        frontTips.push(
            buildChunkyJaggedLockGeo({
                points: [
                    [sgn * 0.012, 0.158, 0.042],
                    [sgn * 0.054, 0.144, -0.068],
                    [sgn * 0.096, 0.024, -0.172],
                    [sgn * 0.128, -0.155, -0.248],
                ],
                width: 0.136, thickness: 0.046, outDir: [sgn * 0.34, 0.56, -0.75], tubularSegments: 9, rootScale: 0.68, peakPos: 0.40, taperExp: 0.96,
            })
        );
    }

    // 3. Mantel Backing Padat Punggung (ramping di dalam lebar bahu, mencegah celah cahaya dari belakang)
    const backBackingGeo = new THREE.BoxGeometry(0.24, 0.70, 0.062, 8, 8, 2);
    const bPos = backBackingGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bPos.count; i++) {
        let x = bPos.getX(i);
        let y = bPos.getY(i);
        let z = bPos.getZ(i);
        const tY = THREE.MathUtils.clamp((0.35 - y) / 0.70, 0, 1);
        const nx = x / 0.12;

        const wScale =
            tY < 0.45
                ? THREE.MathUtils.lerp(0.82, 1.30, Math.pow(tY / 0.45, 0.85))
                : THREE.MathUtils.lerp(1.30, 0.32, Math.pow((tY - 0.45) / 0.55, 1.15));
        x *= wScale;

        const archBack = -0.135 * Math.pow(tY, 0.52) - 0.042 * tY;
        const cupZ = 0.036 * (1.0 - nx * nx * 0.95);
        z = z * THREE.MathUtils.lerp(1.0, 0.35, tY) + archBack + cupZ - 0.092;

        if (tY > 0.62) {
            const et = (tY - 0.62) / 0.38;
            y -= (1.0 - Math.abs(nx)) * 0.145 * et;
        }
        bPos.setXYZ(i, x, y - 0.265, z);
    }
    bPos.needsUpdate = true;
    backBackingGeo.computeVertexNormals();

    // 4. Surai Belakang 4 Tingkat Bertangga Rapi (lebar proporsional di dalam bahu, 0% sudut telinga!)
    const backDarkParts: THREE.BufferGeometry[] = [backBackingGeo];
    const backMainParts: THREE.BufferGeometry[] = [];
    const backTipParts: THREE.BufferGeometry[] = [];

    // Tier 4 (Terpanjang di lapisan dalam, meruncing tajam ke pinggang)
    const tier4 = [
        { x0: -0.062, x1: -0.124, x2: -0.156, xTip: -0.168, yTip: -0.565, z2: -0.204, zTip: -0.214, w: 0.160 },
        { x0: -0.032, x1: -0.072, x2: -0.094, xTip: -0.100, yTip: -0.665, z2: -0.216, zTip: -0.228, w: 0.172 },
        { x0: 0.000, x1: 0.000, x2: 0.000, xTip: 0.000, yTip: -0.750, z2: -0.225, zTip: -0.238, w: 0.184 },
        { x0: 0.032, x1: 0.072, x2: 0.094, xTip: 0.100, yTip: -0.665, z2: -0.216, zTip: -0.228, w: 0.172 },
        { x0: 0.062, x1: 0.124, x2: 0.156, xTip: 0.168, yTip: -0.565, z2: -0.204, zTip: -0.214, w: 0.160 },
    ];
    for (const s of tier4) {
        backDarkParts.push(
            buildChunkyJaggedLockGeo({
                points: [
                    [s.x0, 0.015, -0.106],
                    [s.x1, -0.175, -0.180],
                    [s.x2, s.yTip * 0.64, s.z2],
                    [s.xTip, s.yTip, s.zTip],
                ],
                width: s.w, thickness: 0.064, outDir: [s.x0 * 1.4, 0.10, -1.0], tubularSegments: 9, rootScale: 0.72, peakPos: 0.36, taperExp: 0.90,
            })
        );
    }

    // Tier 3 (Punggung tengah-bawah bergerigi V tegas)
    const tier3 = [
        { x0: -0.064, x1: -0.128, x2: -0.180, xTip: -0.212, yTip: -0.440, zTip: -0.262, w: 0.152 },
        { x0: -0.034, x1: -0.076, x2: -0.110, xTip: -0.132, yTip: -0.535, zTip: -0.282, w: 0.164 },
        { x0: 0.000, x1: 0.000, x2: 0.000, xTip: 0.000, yTip: -0.595, zTip: -0.292, w: 0.174 },
        { x0: 0.034, x1: 0.076, x2: 0.110, xTip: 0.132, yTip: -0.535, zTip: -0.282, w: 0.164 },
        { x0: 0.064, x1: 0.128, x2: 0.180, xTip: 0.212, yTip: -0.440, zTip: -0.262, w: 0.152 },
    ];
    for (const s of tier3) {
        backMainParts.push(
            buildChunkyJaggedLockGeo({
                points: [
                    [s.x0, 0.055, -0.094],
                    [s.x1, -0.115, -0.188],
                    [s.x2, s.yTip * 0.62, s.zTip + 0.022],
                    [s.xTip, s.yTip, s.zTip],
                ],
                width: s.w, thickness: 0.058, outDir: [s.x0 * 1.4, 0.14, -1.0], tubularSegments: 9, rootScale: 0.68, peakPos: 0.38, taperExp: 0.92,
            })
        );
    }

    // Tier 2 (Punggung atas-tengah bertumpuk berundak mencuat rapi ke belakang)
    const tier2 = [
        { x0: -0.058, x1: -0.114, x2: -0.162, xTip: -0.194, yTip: -0.275, zTip: -0.272, w: 0.142 },
        { x0: -0.032, x1: -0.068, x2: -0.100, xTip: -0.118, yTip: -0.355, zTip: -0.292, w: 0.154 },
        { x0: 0.000, x1: 0.000, x2: 0.000, xTip: 0.000, yTip: -0.395, zTip: -0.308, w: 0.164 },
        { x0: 0.032, x1: 0.068, x2: 0.100, xTip: 0.118, yTip: -0.355, zTip: -0.292, w: 0.154 },
        { x0: 0.058, x1: 0.114, x2: 0.162, xTip: 0.194, yTip: -0.275, zTip: -0.272, w: 0.142 },
    ];
    for (const s of tier2) {
        backMainParts.push(
            buildChunkyJaggedLockGeo({
                points: [
                    [s.x0, 0.112, -0.070],
                    [s.x1, 0.008, -0.166],
                    [s.x2, s.yTip * 0.48, s.zTip + 0.038],
                    [s.xTip, s.yTip, s.zTip],
                ],
                width: s.w, thickness: 0.054, outDir: [s.x0 * 1.4, 0.22, -1.0], tubularSegments: 9, rootScale: 0.66, peakPos: 0.38, taperExp: 0.96,
            })
        );
    }

    // Tier 1 aksen belakang (ujung gerigi rapi di atas Tier 2 agar tampak belakang kaya berlapis)
    const tier1Accent = [
        { x0: -0.046, x1: -0.094, xTip: -0.142, yTip: -0.165, zTip: -0.264, w: 0.124 },
        { x0: -0.018, x1: -0.044, xTip: -0.068, yTip: -0.225, zTip: -0.282, w: 0.136 },
        { x0: 0.018, x1: 0.044, xTip: 0.068, yTip: -0.225, zTip: -0.282, w: 0.136 },
        { x0: 0.046, x1: 0.094, xTip: 0.142, yTip: -0.165, zTip: -0.264, w: 0.124 },
    ];
    for (const s of tier1Accent) {
        backTipParts.push(
            buildChunkyJaggedLockGeo({
                points: [
                    [s.x0, 0.132, -0.068],
                    [s.x1, 0.042, -0.172],
                    [s.xTip, s.yTip, s.zTip],
                ],
                width: s.w, thickness: 0.048, outDir: [s.x0 * 1.3, 0.32, -0.94], tubularSegments: 8, rootScale: 0.62, peakPos: 0.38, taperExp: 0.98,
            })
        );
    }

    return {
        hairCrownGeo: hairBaseGeo,
        hairFrontMainGeo: mergeParts(frontMain),
        hairFrontTipsGeo: mergeParts(frontTips),
        hairBackDarkGeo: mergeParts(backDarkParts),
        hairBackMainGeo: mergeParts(backMainParts),
        hairBackTipsGeo: mergeParts(backTipParts),
    };
}

/**
 * Zirah Dada Anatomis Melengkung (Sculpted Athletic Breastplate — 0% Bentuk Kotak!):
 * Menggunakan CylinderGeometry dengan thetaStart = Math.PI sehingga tepat depan (+Z) berada di u = 0.5.
 */
function buildSculptedBreastplateGeo(): THREE.BufferGeometry {
    const height = 0.53;
    const halfH = height * 0.5;
    const geo = new THREE.CylinderGeometry(1.0, 1.0, height, 24, 12, false, Math.PI, Math.PI * 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const rHoriz = Math.hypot(x, z);
        if (rHoriz < 0.0001) continue;

        const ang = Math.atan2(x, z);
        const sinA = Math.sin(ang);
        const cosA = Math.cos(ang);
        const tY = THREE.MathUtils.clamp((halfH - y) / height, 0, 1);

        let rx: number;
        let rz: number;
        if (tY < 0.24) {
            const k = tY / 0.24;
            rx = THREE.MathUtils.lerp(0.242, 0.264, Math.sin(k * Math.PI * 0.5));
            rz = THREE.MathUtils.lerp(0.146, 0.168, Math.sin(k * Math.PI * 0.5));
        } else if (tY < 0.84) {
            const k = (tY - 0.24) / 0.60;
            rx = THREE.MathUtils.lerp(0.264, 0.194, Math.pow(k, 0.92));
            rz = THREE.MathUtils.lerp(0.168, 0.132, Math.pow(k, 0.96));
        } else {
            const k = (tY - 0.84) / 0.16;
            rx = THREE.MathUtils.lerp(0.194, 0.204, k);
            rz = THREE.MathUtils.lerp(0.132, 0.138, k);
        }

        const frontFactor = Math.max(0, cosA);
        const pecBand = Math.exp(-Math.pow((tY - 0.28) / 0.20, 2));
        const pecBulge = pecBand * Math.pow(frontFactor, 1.35) * 0.028;

        const centerKeel = Math.pow(frontFactor, 5.5) * (1.0 - tY * 0.35) * 0.018;

        const backFactor = Math.max(0, -cosA);
        const backCurve = Math.exp(-Math.pow((tY - 0.30) / 0.24, 2)) * Math.pow(backFactor, 1.5) * 0.016;

        const squircle = 1.0 + 0.045 * Math.pow(Math.sin(2 * ang), 2);

        const finalX = sinA * rx * squircle;
        const finalZ = cosA * (rz * squircle + pecBulge + centerKeel + backCurve);
        pos.setXYZ(i, finalX, y, finalZ);
    }

    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

/** Pelat bahu-dada 3D (collar bevel & waist V-plackart) berdimensi gunmetal gelap */
function buildTorsoArmorTrimGeo(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];

    const collarTrim = new THREE.TorusGeometry(0.184, 0.016, 6, 16);
    collarTrim.scale(1.12, 0.78, 0.85);
    collarTrim.rotateX(Math.PI * 0.5);
    collarTrim.translate(0, 0.258, 0.008);
    parts.push(collarTrim);

    const plackart = new THREE.CylinderGeometry(0.204, 0.212, 0.062, 14, 1, true, -Math.PI * 0.44, Math.PI * 0.88);
    const pPos = plackart.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pPos.count; i++) {
        const px = pPos.getX(i);
        let py = pPos.getY(i);
        const pz = pPos.getZ(i);
        const frontness = Math.max(0, pz / 0.212);
        if (py < 0) py -= Math.pow(frontness, 1.8) * 0.032;
        pPos.setXYZ(i, px, py, pz * 0.72);
    }
    pPos.needsUpdate = true;
    plackart.translate(0, -0.216, 0.006);
    parts.push(plackart);

    return mergeParts(parts);
}

/** Pelat lengkung gotik bersegmen bersih */
function buildCrispPauldronLame(opts: {
    side: 1 | -1;
    radiusTop: number;
    radiusBot: number;
    height: number;
    yOffset: number;
    xOffset: number;
    tiltZ: number;
    chevronDrop: number;
    arcHalf?: number;
}): THREE.BufferGeometry {
    const arcHalf = opts.arcHalf ?? 1.32;
    const centerAngle = opts.side === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    const geo = new THREE.CylinderGeometry(
        opts.radiusTop,
        opts.radiusBot,
        opts.height,
        8,
        1,
        true,
        centerAngle - arcHalf,
        arcHalf * 2
    );
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const halfH = opts.height * 0.5;

    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);

        const ang = Math.atan2(x, z);
        const dCenter = Math.abs(normalizeAngle(ang - centerAngle));
        const centerFactor = Math.max(0, 1.0 - dCenter / arcHalf);
        const tY = THREE.MathUtils.clamp((halfH - y) / opts.height, 0, 1);

        y -= centerFactor * opts.chevronDrop * tY;
        const bulge = 1.0 + centerFactor * 0.10;
        x *= bulge;
        z *= bulge * 1.08;

        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.rotateZ(-opts.side * opts.tiltZ);
    geo.translate(opts.side * opts.xOffset, opts.yOffset, 0);
    geo.computeVertexNormals();
    return geo;
}

/** Pauldron Sayap Gotik 3 Lapis Rapi + Tutup Rendah + Duri Sayap + Bezel Rubi Merah */
function buildDravonPauldronMesh(side: 1 | -1, mats: DravonMaterialPalette): THREE.Group {
    const pauldron = new THREE.Group();
    pauldron.name = side === 1 ? 'DravonLeftPauldron' : 'DravonRightPauldron';

    const shellParts: THREE.BufferGeometry[] = [];
    const trimParts: THREE.BufferGeometry[] = [];
    const glowParts: THREE.BufferGeometry[] = [];

    shellParts.push(
        buildCrispPauldronLame({
            side, radiusTop: 0.122, radiusBot: 0.188, height: 0.136, yOffset: 0.062, xOffset: 0.002, tiltZ: 0.22, chevronDrop: 0.048, arcHalf: 1.38,
        }),
        buildCrispPauldronLame({
            side, radiusTop: 0.142, radiusBot: 0.194, height: 0.104, yOffset: -0.020, xOffset: 0.010, tiltZ: 0.16, chevronDrop: 0.044, arcHalf: 1.32,
        }),
        buildCrispPauldronLame({
            side, radiusTop: 0.132, radiusBot: 0.168, height: 0.088, yOffset: -0.094, xOffset: 0.010, tiltZ: 0.10, chevronDrop: 0.038, arcHalf: 1.24,
        })
    );

    // Tutup atas rendah menyatu rapat ke pelat atas (bebas kilau kerucut menonjol!)
    const cap = new THREE.ConeGeometry(0.118, 0.046, 6);
    cap.scale(1.18, 1.0, 1.12);
    cap.rotateZ(-side * 0.24);
    cap.translate(side * 0.014, 0.122, 0);
    shellParts.push(cap);

    // Tiga bilah sayap gotik menyatu pada material baja gelap (bebas kilau pucat di samping leher)
    shellParts.push(
        buildChunkyJaggedLockGeo({
            points: [
                [side * 0.022, 0.074, 0.0],
                [side * 0.092, 0.184, 0.0],
                [side * 0.128, 0.324, -0.008],
            ],
            width: 0.158, thickness: 0.046, outDir: [0, 0, 1], tubularSegments: 5, rootScale: 0.96, peakPos: 0.25, taperExp: 1.08,
        }),
        buildChunkyJaggedLockGeo({
            points: [
                [side * 0.090, 0.034, -0.008],
                [side * 0.180, 0.104, -0.014],
                [side * 0.258, 0.188, -0.022],
            ],
            width: 0.124, thickness: 0.038, outDir: [0, 0, 1], tubularSegments: 5, rootScale: 0.92, peakPos: 0.25, taperExp: 1.10,
        }),
        buildChunkyJaggedLockGeo({
            points: [
                [-side * 0.008, 0.082, 0.008],
                [side * 0.010, 0.168, 0.010],
                [side * 0.004, 0.246, 0.008],
            ],
            width: 0.086, thickness: 0.028, outDir: [0, 0, 1], tubularSegments: 5, rootScale: 0.90, peakPos: 0.22, taperExp: 1.10,
        })
    );

    for (const rz of [-1, 1]) {
        const glowCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.024, 0.088, rz * 0.118),
            new THREE.Vector3(side * 0.086, 0.046, rz * 0.140),
            new THREE.Vector3(side * 0.128, -0.006, rz * 0.128),
        ]);
        glowParts.push(new THREE.TubeGeometry(glowCurve, 6, 0.0072, 4, false));
    }

    const bezel = new THREE.OctahedronGeometry(0.068, 0);
    bezel.scale(0.54, 1.38, 0.92);
    bezel.rotateZ(-side * 0.22);
    bezel.translate(side * 0.180, 0.024, 0.002);
    trimParts.push(bezel);

    const crystalMain = new THREE.OctahedronGeometry(0.056, 0);
    crystalMain.scale(0.62, 1.36, 0.78);
    crystalMain.rotateZ(-side * 0.22);
    crystalMain.translate(side * 0.194, 0.024, 0.002);

    const dropChainGeo = buildIronChainGeo(
        [
            [side * 0.048, -0.094, 0.106],
            [side * 0.062, -0.174, 0.096],
            [side * 0.054, -0.254, 0.082],
        ],
        8,
        0.011,
        0.0036
    );

    const shellGeo = mergeParts(shellParts);
    const trimGeo = mergeParts(trimParts);
    const glowGeo = mergeParts(glowParts);
    [shellGeo, trimGeo, glowGeo, crystalMain, dropChainGeo].forEach((g) =>
        g.scale(DRAVON_SCALE, DRAVON_SCALE, DRAVON_SCALE)
    );

    pauldron.add(
        new THREE.Mesh(shellGeo, mats.armorDarkMat),
        new THREE.Mesh(trimGeo, mats.armorTrimMat),
        new THREE.Mesh(glowGeo, mats.emberGlowMat),
        new THREE.Mesh(crystalMain, mats.crystalRubyMat),
        new THREE.Mesh(dropChainGeo, mats.chainIronMat)
    );
    return pauldron;
}

/**
 * Kain Perang Merah Sobek Bergigi Tajam + Flap Tengah Ber-UV Selaras + Rantai Pinggang 3D Rapi
 * (ujung rantai kiri & kanan bertemu presisi di 1 cincin besi tengah belakang tanpa tumpang tindih!)
 */
function buildDravonTatteredSkirtGeos() {
    const gapFront = 0.56;
    const height = 0.73;
    const halfH = height * 0.5;

    const getSkirtRadii = (tY: number) => {
        const k = Math.pow(THREE.MathUtils.clamp(tY, 0, 1), 0.74);
        return {
            rx: THREE.MathUtils.lerp(0.222, 0.435, k),
            rz: THREE.MathUtils.lerp(0.152, 0.318, k),
        };
    };

    const skirtWrapGeo = new THREE.CylinderGeometry(1.0, 1.0, height, 40, 10, true, gapFront, Math.PI * 2 - gapFront * 2);
    const pos = skirtWrapGeo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        const ang = normalizeAngle(Math.atan2(pos.getX(i), pos.getZ(i)));
        let y = pos.getY(i);
        const tY = THREE.MathUtils.clamp((halfH - y) / height, 0, 1);
        const { rx, rz } = getSkirtRadii(tY);

        if (tY > 0.62) {
            const et = (tY - 0.62) / 0.38;
            const toothA = Math.abs(Math.sin(ang * 4.0 + 0.35));
            const toothB = Math.abs(Math.cos(ang * 6.5 - 0.20));
            const tearUp = (toothA * 0.68 + toothB * 0.32) * 0.195;
            y += tearUp * et;
        }

        pos.setXYZ(i, Math.sin(ang) * rx, y, Math.cos(ang) * rz);
    }
    pos.needsUpdate = true;
    skirtWrapGeo.computeVertexNormals();

    const flapH = 0.50;
    const flapGeo = new THREE.PlaneGeometry(0.22, flapH, 8, 6);
    const fPos = flapGeo.attributes.position as THREE.BufferAttribute;
    const fUv = flapGeo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < fPos.count; i++) {
        let x = fPos.getX(i);
        let y = fPos.getY(i);
        const tY = THREE.MathUtils.clamp((flapH * 0.5 - y) / flapH, 0, 1);
        x *= THREE.MathUtils.lerp(0.84, 1.18, tY);

        const { rz } = getSkirtRadii(tY * 0.70);
        const z = rz + 0.008 - (x * x) * 1.1;
        if (tY > 0.54) {
            const et = (tY - 0.54) / 0.46;
            const jag = Math.abs(Math.sin(x * 32.0 + 0.5)) * 0.155;
            y += jag * et;
        }
        fPos.setXYZ(i, x, y + 0.11, z);
        fUv.setX(i, fUv.getX(i) * 0.22);
    }
    fPos.needsUpdate = true;
    fUv.needsUpdate = true;
    flapGeo.computeVertexNormals();

    const waistChainParts: THREE.BufferGeometry[] = [];
    const sampleSkirtOuter = (ang: number, tY: number, extra = 0.032): [number, number, number] => {
        const { rx, rz } = getSkirtRadii(tY);
        return [Math.sin(ang) * (rx + extra), halfH - tY * height, Math.cos(ang) * (rz + extra)];
    };

    for (const side of [-1, 1]) {
        waistChainParts.push(
            buildIronChainGeo(
                [
                    sampleSkirtOuter(side * 0.24, 0.04, 0.022),
                    sampleSkirtOuter(side * 0.78, 0.26, 0.028),
                    sampleSkirtOuter(side * 1.48, 0.44, 0.032),
                    sampleSkirtOuter(side * 2.24, 0.48, 0.034),
                    sampleSkirtOuter(side * 2.76, 0.38, 0.034),
                    sampleSkirtOuter(side * 3.04, 0.34, 0.034),
                ],
                21,
                0.013,
                0.0042
            )
        );
    }

    // Cincin besi penghubung di tengah belakang (menyatukan rantai kiri & kanan dengan bersih)
    const [cx, cy, cz] = sampleSkirtOuter(Math.PI, 0.33, 0.035);
    const backClaspRing = new THREE.TorusGeometry(0.018, 0.0048, 6, 10);
    backClaspRing.translate(cx, cy, cz);
    waistChainParts.push(backClaspRing);

    return {
        skirtCrimsonGeo: mergeParts([skirtWrapGeo, flapGeo]),
        waistChainsGeo: mergeParts(waistChainParts),
    };
}

function buildGothicSabatonFootGeo(): THREE.BufferGeometry {
    const geo = new THREE.BoxGeometry(0.205, 0.130, 0.325, 2, 2, 4);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);
        if (z > 0.03) {
            const tToe = THREE.MathUtils.clamp((z - 0.03) / 0.1325, 0, 1);
            if (y > -0.02) y -= tToe * tToe * 0.042;
            x *= 1.0 - tToe * 0.16;
        }
        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function createDravonGeometries() {
    const hair = buildDravonSpikyHairGeos();
    const skirt = buildDravonTatteredSkirtGeos();

    const gorgetGeo = new THREE.CylinderGeometry(0.128, 0.194, 0.068, 12);
    gorgetGeo.scale(1.12, 1.0, 0.86);

    const beltGeo = new THREE.CylinderGeometry(0.212, 0.220, 0.070, 16);
    beltGeo.scale(1.04, 1.0, 0.72);

    // Gesper pelat gotik V-shield dengan bingkai tegas
    const buckleGeo = new THREE.OctahedronGeometry(0.052, 0);
    buckleGeo.scale(1.22, 1.12, 0.40);
    buckleGeo.translate(0, -0.004, 0.156);

    const buildSpikedVambrace = (side: 1 | -1) => {
        const parts: THREE.BufferGeometry[] = [];
        const sleeve = createTaperedLimbGeo({
            length: 0.232, radiusTop: 0.086, radiusMid: 0.096, radiusBot: 0.104, midFraction: 0.5, segments: 10,
        });
        parts.push(sleeve);

        const fin1 = new THREE.ConeGeometry(0.036, 0.118, 4);
        fin1.scale(0.60, 1.0, 1.25);
        fin1.rotateZ(-side * 1.18);
        fin1.translate(side * 0.114, -0.065, -0.012);
        parts.push(fin1);

        const fin2 = new THREE.ConeGeometry(0.032, 0.100, 4);
        fin2.scale(0.60, 1.0, 1.20);
        fin2.rotateZ(-side * 1.28);
        fin2.translate(side * 0.120, -0.150, -0.010);
        parts.push(fin2);

        const elbow = new THREE.OctahedronGeometry(0.078, 0);
        elbow.scale(1.06, 1.16, 1.16);
        elbow.translate(side * 0.014, 0.004, -0.018);
        parts.push(elbow);

        return mergeParts(parts);
    };

    const wristChainLeftGeo = buildIronChainGeo(
        [[0.02, -0.212, -0.036], [0.025, -0.305, -0.042], [0.02, -0.388, -0.036]],
        7, 0.011, 0.0034
    );
    const wristChainRightGeo = buildIronChainGeo(
        [[-0.02, -0.212, -0.036], [-0.025, -0.305, -0.042], [-0.02, -0.388, -0.036]],
        7, 0.011, 0.0034
    );

    const buildGauntletHand = () => {
        const parts: THREE.BufferGeometry[] = [new THREE.BoxGeometry(0.096, 0.094, 0.090)];
        for (let f = -1; f <= 1; f++) {
            const claw = new THREE.ConeGeometry(0.016, 0.058, 4);
            claw.rotateX(Math.PI * 0.88);
            claw.translate(f * 0.026, -0.064, 0.022);
            parts.push(claw);
        }
        return mergeParts(parts);
    };

    const kneeGuardGeo = new THREE.OctahedronGeometry(0.086, 0);
    kneeGuardGeo.scale(1.10, 1.30, 0.88);
    kneeGuardGeo.translate(0, -0.006, 0.068);

    const rawGeos = {
        headGeo: createDravonSculptedHeadGeo(),
        neckGeo: new THREE.CylinderGeometry(0.062, 0.082, 0.135, 10),
        hairCrownGeo: hair.hairCrownGeo,
        hairFrontMainGeo: hair.hairFrontMainGeo,
        hairFrontTipsGeo: hair.hairFrontTipsGeo,
        hairBackMainGeo: hair.hairBackMainGeo,
        hairBackDarkGeo: hair.hairBackDarkGeo,
        hairBackTipsGeo: hair.hairBackTipsGeo,
        cuirassGeo: buildSculptedBreastplateGeo(),
        torsoTrimGeo: buildTorsoArmorTrimGeo(),
        gorgetGeo,
        beltGeo,
        buckleGeo,
        pelvisArmorGeo: new THREE.CylinderGeometry(0.182, 0.172, 0.16, 12),
        skirtCrimsonGeo: skirt.skirtCrimsonGeo,
        waistChainsGeo: skirt.waistChainsGeo,
        shoulderJointGeo: new THREE.SphereGeometry(0.102, 10, 8),
        armUpperGeo: createTaperedLimbGeo({
            length: 0.236, radiusTop: 0.090, radiusMid: 0.088, radiusBot: 0.084, midFraction: 0.5, segments: 10,
        }),
        vambraceLeftGeo: buildSpikedVambrace(1),
        vambraceRightGeo: buildSpikedVambrace(-1),
        wristChainLeftGeo,
        wristChainRightGeo,
        gauntletHandGeo: buildGauntletHand(),
        gauntletGlowGeo: new THREE.BoxGeometry(0.062, 0.016, 0.016),
        thighArmorGeo: createTaperedLimbGeo({
            length: 0.40, radiusTop: 0.100, radiusMid: 0.096, radiusBot: 0.090, midFraction: 0.5, segments: 10,
        }),
        kneeGuardGeo,
        shinArmorGeo: createTaperedLimbGeo({
            length: 0.35, radiusTop: 0.100, radiusMid: 0.098, radiusBot: 0.094, midFraction: 0.45, segments: 10,
        }),
        bootCuffGeo: new THREE.CylinderGeometry(0.122, 0.112, 0.080, 10),
        bootFootGeo: buildGothicSabatonFootGeo(),
        bootSoleGeo: new THREE.BoxGeometry(0.214, 0.044, 0.338),
    };

    rawGeos.pelvisArmorGeo.scale(1.06, 1.0, 0.72);
    Object.values(rawGeos).forEach((g) => g.scale(DRAVON_SCALE, DRAVON_SCALE, DRAVON_SCALE));
    return rawGeos;
}

function getDravonGeometries(): DravonGeometryPalette {
    if (!cachedDravonGeometries) cachedDravonGeometries = createDravonGeometries();
    return cachedDravonGeometries;
}

/** Aura asap gelap lembut + partikel bara api oranye-merah berpusar di telapak tangan kiri */
function buildDravonEmberParticles(mats: DravonMaterialPalette): {
    emberPoints: THREE.Points;
    smokePoints: THREE.Points;
} {
    const S = DRAVON_SCALE;
    const count = 24;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const baseOffsets = new Float32Array(count * 4);

    const emberOrange = new THREE.Color(0xff5e18);
    const crimsonRed = new THREE.Color(0xe61c14);
    const emberGold = new THREE.Color(0xffb444);

    for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const radius = (0.045 + (i % 4) * 0.046) * S;
        const bx = Math.cos(angle) * radius;
        const by = (0.08 + ((i % 5) - 1) * 0.056) * S;
        const bz = Math.sin(angle) * radius;

        positions.set([bx, by, bz], i * 3);
        baseOffsets.set([bx, by, bz, i * 0.55], i * 4);
        const col = i % 3 === 0 ? emberOrange : i % 3 === 1 ? crimsonRed : emberGold;
        colors.set([col.r, col.g, col.b], i * 3);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const emberPoints = new THREE.Points(geo, mats.emberPointsMat);
    emberPoints.name = 'DravonEmberParticles';
    emberPoints.frustumCulled = false;
    emberPoints.userData.baseOffsets = baseOffsets;
    emberPoints.userData.sparkCount = count;

    const smokeCount = 10;
    const sPos = new Float32Array(smokeCount * 3);
    const sOffsets = new Float32Array(smokeCount * 4);
    for (let i = 0; i < smokeCount; i++) {
        const a = (i / smokeCount) * Math.PI * 2;
        const r = (0.025 + (i % 3) * 0.036) * S;
        const sx = Math.cos(a) * r;
        const sy = (0.08 + (i % 4) * 0.048) * S;
        const sz = Math.sin(a) * r;
        sPos.set([sx, sy, sz], i * 3);
        sOffsets.set([sx, sy, sz, i * 0.8], i * 4);
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    const smokePoints = new THREE.Points(sGeo, mats.smokePointsMat);
    smokePoints.name = 'DravonSmokeParticles';
    smokePoints.frustumCulled = false;
    smokePoints.userData.baseOffsets = sOffsets;
    smokePoints.userData.sparkCount = smokeCount;

    emberPoints.userData.secondaryPoints = smokePoints;
    return { emberPoints, smokePoints };
}

/** Pedang Lebar Gotik Baja Perak + Crossguard Cakar Hitam Berbatu Rubi (skala native 1.25x) */
function buildDravonSignatureSword(mats: DravonMaterialPalette): THREE.Group {
    const S = DRAVON_SCALE;
    const root = new THREE.Group();
    root.name = 'SkinSignatureWeapon_dravon_sword';

    const swordPivot = new THREE.Group();
    swordPivot.name = 'DravonSwordPivot';

    const localBladeDir = new THREE.Vector3(-0.62, -0.70, 0.34).normalize();
    swordPivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), localBladeDir);
    swordPivot.rotateY(0.28);

    const gripGeo = new THREE.CylinderGeometry(0.020, 0.023, 0.22, 6);
    gripGeo.translate(0, -0.055, 0);
    gripGeo.scale(S, S, S);

    const pommelGeo = new THREE.OctahedronGeometry(0.038, 0);
    pommelGeo.scale(1.0, 1.35, 0.85);
    pommelGeo.translate(0, -0.180, 0);
    pommelGeo.scale(S, S, S);

    const guardParts: THREE.BufferGeometry[] = [];
    const guardCore = new THREE.BoxGeometry(0.28, 0.052, 0.042);
    guardCore.translate(0, 0.056, 0);
    guardParts.push(guardCore);

    for (const s of [-1, 1]) {
        const clawUp = new THREE.ConeGeometry(0.028, 0.145, 4);
        clawUp.rotateZ(-s * 1.08);
        clawUp.translate(s * 0.165, 0.098, 0);
        guardParts.push(clawUp);

        const clawDown = new THREE.ConeGeometry(0.022, 0.110, 4);
        clawDown.rotateZ(s * 2.38);
        clawDown.translate(s * 0.132, 0.016, 0);
        guardParts.push(clawDown);
    }
    const guardGeo = mergeParts(guardParts);
    guardGeo.scale(S, S, S);

    const guardRubyGeo = new THREE.OctahedronGeometry(0.032, 0);
    guardRubyGeo.scale(1.0, 1.38, 0.68);
    guardRubyGeo.translate(0, 0.058, 0);
    guardRubyGeo.scale(S, S, S);

    const bladeBody = new THREE.CylinderGeometry(0.042, 0.064, 0.86, 4);
    bladeBody.scale(1.0, 1.0, 0.26);
    bladeBody.translate(0, 0.50, 0);

    const bladeTip = new THREE.ConeGeometry(0.042, 0.20, 4);
    bladeTip.scale(1.0, 1.0, 0.26);
    bladeTip.translate(0, 1.03, 0);

    const bladeGeo = mergeParts([bladeBody, bladeTip]);
    bladeGeo.scale(S, S, S);

    swordPivot.add(
        new THREE.Mesh(gripGeo, mats.swordGripMat),
        new THREE.Mesh(pommelGeo, mats.swordHiltMat),
        new THREE.Mesh(guardGeo, mats.swordHiltMat),
        new THREE.Mesh(guardRubyGeo, mats.crystalRubyMat),
        new THREE.Mesh(bladeGeo, mats.swordBladeMat)
    );
    root.add(swordPivot);
    disableMeshShadows(root);
    return root;
}

export function buildDravonDetailedSkinModel(tier: number = 1): PlayerMeshObjects {
    const group = new THREE.Group();
    group.name = 'DravonSkinRoot';
    const charClass: CharacterClass = 'warrior';
    const mats = getDravonMaterials();
    const geos = getDravonGeometries();
    const S = DRAVON_SCALE;

    // 1. Torso Zirah Dada Anatomis Melengkung + Trim Gunmetal Gelap + Rok Perang Merah + Rantai Utuh
    const body = new THREE.Mesh(geos.cuirassGeo, mats.cuirassSlotMaterials);
    body.name = 'DravonArmorBody';
    body.position.set(0, 1.20 * S, 0);
    body.userData.basePos = new THREE.Vector3(0, 1.20 * S, 0);
    body.userData.defaultPos = body.userData.basePos.clone();
    body.castShadow = true;
    group.add(body);

    const torsoTrim = new THREE.Mesh(geos.torsoTrimGeo, mats.armorDarkMat);
    const gorget = new THREE.Mesh(geos.gorgetGeo, mats.armorDarkMat);
    gorget.position.set(0, 0.265 * S, 0);

    const belt = new THREE.Mesh(geos.beltGeo, mats.leatherBeltMat);
    belt.position.set(0, -0.252 * S, 0);
    const buckle = new THREE.Mesh(geos.buckleGeo, mats.armorTrimMat);
    buckle.position.set(0, -0.252 * S, 0);

    const pelvisArmor = new THREE.Mesh(geos.pelvisArmorGeo, mats.underArmorMat);
    pelvisArmor.position.set(0, -0.30 * S, 0);

    const skirtCrimson = new THREE.Mesh(geos.skirtCrimsonGeo, mats.crimsonClothMat);
    skirtCrimson.position.set(0, -0.60 * S, 0);
    skirtCrimson.castShadow = true;

    const waistChains = new THREE.Mesh(geos.waistChainsGeo, mats.chainIronMat);
    waistChains.position.set(0, -0.60 * S, 0);

    body.add(torsoTrim, gorget, belt, buckle, pelvisArmor, skirtCrimson, waistChains);

    const cape = new THREE.Mesh();
    cape.name = 'DravonHiddenCapePivot';
    cape.position.set(0, 1.42 * S, -0.15 * S);
    cape.visible = false;
    group.add(cape);

    // 2. Head Group + Surai Merah Menyatu 360° (hairCrown sewarna hairMainMat -> 0% celah gelap ubun-ubun!)
    const headGroup = new THREE.Group();
    headGroup.name = 'DravonHeadGroup';
    headGroup.position.set(0, 1.682 * S, 0);
    headGroup.userData.basePos = new THREE.Vector3(0, 1.682 * S, 0);
    headGroup.userData.defaultPos = headGroup.userData.basePos.clone();

    const headMesh = new THREE.Mesh(geos.headGeo, mats.headSlotMaterials);
    headMesh.name = 'DravonHead';
    const neckMesh = new THREE.Mesh(geos.neckGeo, mats.neckSkinMat);
    neckMesh.position.set(0, -0.152 * S, 0);
    disableMeshShadows(headMesh);
    disableMeshShadows(neckMesh);
    headGroup.add(headMesh, neckMesh);

    const hairCrown = new THREE.Mesh(geos.hairCrownGeo, mats.hairMainMat);
    const hairFrontMain = new THREE.Mesh(geos.hairFrontMainGeo, mats.hairMainMat);
    const hairFrontTips = new THREE.Mesh(geos.hairFrontTipsGeo, mats.hairMainMat);
    [hairCrown, hairFrontMain, hairFrontTips].forEach((m) => {
        disableMeshShadows(m);
        headGroup.add(m);
    });

    const hairGroup = new THREE.Group();
    hairGroup.name = 'DravonWildBackHair';
    hairGroup.position.set(0, 0, 0);
    const hairBackDark = new THREE.Mesh(geos.hairBackDarkGeo, mats.hairDarkMat);
    const hairBackMain = new THREE.Mesh(geos.hairBackMainGeo, mats.hairMainMat);
    const hairBackTips = new THREE.Mesh(geos.hairBackTipsGeo, mats.hairTipMat);
    [hairBackDark, hairBackMain, hairBackTips].forEach((m) => {
        disableMeshShadows(m);
        hairGroup.add(m);
    });
    headGroup.add(hairGroup);
    group.add(headGroup);

    // 3. Lengan Kekar + Pauldron Sayap Gotik + Vambrace Berduri
    const buildDravonArm = (isLeft: boolean) => {
        const sign: 1 | -1 = isLeft ? 1 : -1;
        const armX = 0.278 * sign;
        const arm = new THREE.Group();
        arm.name = isLeft ? 'DravonLeftArm' : 'DravonRightArm';
        arm.position.set(armX * S, 1.395 * S, 0.004 * S);
        arm.userData.basePos = new THREE.Vector3(armX * S, 1.395 * S, 0.004 * S);
        arm.userData.defaultPos = arm.userData.basePos.clone();

        const shoulderJoint = new THREE.Mesh(geos.shoulderJointGeo, mats.underArmorMat);
        const pauldron = buildDravonPauldronMesh(sign, mats);
        arm.add(shoulderJoint, pauldron);

        const armPoseGroup = new THREE.Group();
        armPoseGroup.name = isLeft ? 'DravonLeftArmPose' : 'DravonRightArmPose';
        armPoseGroup.rotation.z = isLeft ? 0.16 : -0.15;
        armPoseGroup.rotation.x = isLeft ? -0.12 : -0.10;

        const upperArm = new THREE.Mesh(geos.armUpperGeo, mats.underArmorMat);
        upperArm.castShadow = true;
        armPoseGroup.add(upperArm);

        const forearm = new THREE.Group();
        forearm.position.set(0, -0.234 * S, 0);
        forearm.rotation.x = isLeft ? -0.82 : -0.22;
        forearm.rotation.z = isLeft ? 0.14 : 0.04;

        const vambrace = new THREE.Mesh(isLeft ? geos.vambraceLeftGeo : geos.vambraceRightGeo, mats.armorDarkMat);
        vambrace.castShadow = true;
        const wristChain = new THREE.Mesh(isLeft ? geos.wristChainLeftGeo : geos.wristChainRightGeo, mats.chainIronMat);
        forearm.add(vambrace, wristChain);

        const hand = new THREE.Group();
        hand.position.set(0, -0.236 * S, 0.006 * S);
        const gauntlet = new THREE.Mesh(geos.gauntletHandGeo, mats.armorDarkMat);
        gauntlet.position.set(0, -0.036 * S, 0.008 * S);
        const knuckleGlow = new THREE.Mesh(geos.gauntletGlowGeo, mats.emberGlowMat);
        knuckleGlow.position.set(0, -0.042 * S, 0.054 * S);
        disableMeshShadows(gauntlet);
        disableMeshShadows(knuckleGlow);
        hand.add(gauntlet, knuckleGlow);

        forearm.add(hand);
        armPoseGroup.add(forearm);
        arm.add(armPoseGroup);
        group.add(arm);
        return { arm, forearm, hand };
    };

    const { arm: rightArm, hand: rightHand } = buildDravonArm(false);
    const { arm: leftArm, forearm: leftForearm, hand: leftHand } = buildDravonArm(true);

    const weapon = new THREE.Group();
    weapon.name = 'WarriorSword';
    weapon.visible = false;
    rightHand.add(weapon);

    const skinSignatureWeapon = buildDravonSignatureSword(mats);
    skinSignatureWeapon.position.set(-0.012 * S, -0.044 * S, 0.034 * S);
    skinSignatureWeapon.visible = true;
    rightHand.add(skinSignatureWeapon);

    const { emberPoints: skinParticles, smokePoints } = buildDravonEmberParticles(mats);
    skinParticles.position.set(0.02 * S, -0.02 * S, 0.06 * S);
    smokePoints.position.set(0.02 * S, -0.02 * S, 0.06 * S);
    leftHand.add(skinParticles, smokePoints);

    // 4. Kaki Zirah Kokoh + Pelindung Lutut + Sabaton Baja (alas tepat di y = 0.000 pada skala 1.25x)
    const buildDravonLeg = (posX: number, isLeft: boolean): { leg: THREE.Group; knee: THREE.Group } => {
        const leg = new THREE.Group();
        leg.position.set(posX * S, 0.90 * S, 0);
        const sign = isLeft ? 1 : -1;
        leg.rotation.z = -0.014 * sign;
        leg.rotation.y = 0.028 * sign;

        const thigh = new THREE.Mesh(geos.thighArmorGeo, mats.underArmorMat);
        thigh.castShadow = true;
        leg.add(thigh);

        const kneeGroup = new THREE.Group();
        kneeGroup.position.set(0, -0.40 * S, 0);

        const kneeGuard = new THREE.Mesh(geos.kneeGuardGeo, mats.armorTrimMat);
        const shin = new THREE.Mesh(geos.shinArmorGeo, mats.armorDarkMat);
        shin.castShadow = true;

        const bootCuff = new THREE.Mesh(geos.bootCuffGeo, mats.armorDarkMat);
        bootCuff.position.set(0, -0.19 * S, 0);

        const bootFoot = new THREE.Mesh(geos.bootFootGeo, mats.armorDarkMat);
        bootFoot.position.set(0, -0.415 * S, 0.046 * S);

        const sole = new THREE.Mesh(geos.bootSoleGeo, mats.bootSoleMat);
        sole.position.set(0, -0.478 * S, 0.046 * S);
        sole.receiveShadow = true;

        kneeGroup.add(kneeGuard, shin, bootCuff, bootFoot, sole);
        leg.add(kneeGroup);
        group.add(leg);
        return { leg, knee: kneeGroup };
    };

    const leftLegObj = buildDravonLeg(0.135, true);
    const rightLegObj = buildDravonLeg(-0.135, false);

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
        skinId: 'dravon_warrior_male',
        tier,
        hairGroup,
        skinParticles,
    };
}