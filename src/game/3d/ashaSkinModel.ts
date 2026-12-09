import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CharacterClass } from '../../types/game';
import { PlayerMeshObjects } from './models';
import { createWeaponMesh } from './weaponModels';
import { createTaperedLimbGeo, disableMeshShadows } from './femaleAvatarPrimitives';

interface AshaMaterialPalette {
    skinMat: THREE.MeshLambertMaterial;
    headSlotMaterials: THREE.Material[];
    hairSculptOuterMat: THREE.MeshStandardMaterial;
    hairSculptHighlightMat: THREE.MeshStandardMaterial;
    hairInnerMat: THREE.MeshStandardMaterial;
    hatConeMat: THREE.MeshLambertMaterial;
    hatBrimMat: THREE.MeshLambertMaterial;
    hatBandMat: THREE.MeshLambertMaterial;
    monocleRimMat: THREE.MeshStandardMaterial;
    monocleGlassMat: THREE.MeshStandardMaterial;
    monocleGlintMat: THREE.MeshBasicMaterial;
    robeObsidianMat: THREE.MeshLambertMaterial;
    robeDarkTrimMat: THREE.MeshLambertMaterial;
    tealTrimMat: THREE.MeshLambertMaterial;
    shirtWhiteMat: THREE.MeshLambertMaterial;
    innerTunicMat: THREE.MeshLambertMaterial;
    coatSkirtMat: THREE.MeshLambertMaterial;
    capeShoulderMat: THREE.MeshLambertMaterial;
    cloakBackMat: THREE.MeshLambertMaterial;
    beltLeatherMat: THREE.MeshLambertMaterial;
    brassGoldMat: THREE.MeshStandardMaterial;
    silverMetalMat: THREE.MeshStandardMaterial;
    gloveDarkMat: THREE.MeshLambertMaterial;
    pantsDarkMat: THREE.MeshLambertMaterial;
    bootObsidianMat: THREE.MeshLambertMaterial;
    bootCuffMat: THREE.MeshLambertMaterial;
    bootSoleMat: THREE.MeshLambertMaterial;
    ravenFeatherMat: THREE.MeshStandardMaterial;
    ravenWingSheenMat: THREE.MeshStandardMaterial;
    ravenBeakMat: THREE.MeshLambertMaterial;
    ravenEyeMat: THREE.MeshBasicMaterial;
    staffWoodMat: THREE.MeshLambertMaterial;
    crystalCyanMat: THREE.MeshStandardMaterial;
    sparklePointsMat: THREE.PointsMaterial;
}

interface AshaGeometryPalette {
    headGeo: THREE.BufferGeometry;
    neckGeo: THREE.CylinderGeometry;
    neckShirtCollarGeo: THREE.CylinderGeometry;
    hairCrownGeo: THREE.BufferGeometry;
    hairInnerWrapGeo: THREE.BufferGeometry;
    hairBangsMainGeo: THREE.BufferGeometry;
    hairBangsHighlightGeo: THREE.BufferGeometry;
    hairSideCurlsMainGeo: THREE.BufferGeometry;
    hairSideCurlsHighlightGeo: THREE.BufferGeometry;
    hairBackCurlsMainGeo: THREE.BufferGeometry;
    hairBackCurlsHighlightGeo: THREE.BufferGeometry;
    hatConeGeo: THREE.BufferGeometry;
    hatBandGeo: THREE.CylinderGeometry;
    hatBrimGeo: THREE.BufferGeometry;
    torsoTunicGeo: THREE.BufferGeometry;
    tunicCollarOuterGeo: THREE.BufferGeometry;
    tunicCollarInnerGeo: THREE.BufferGeometry;
    pelvisPantsGeo: THREE.BoxGeometry;
    coatLeftPanelGeo: THREE.BufferGeometry;
    coatRightPanelGeo: THREE.BufferGeometry;
    coatBackPanelGeo: THREE.BoxGeometry;
    coatLapelsGeo: THREE.BufferGeometry;
    coatTealLapelTrimGeo: THREE.BufferGeometry;
    coatSkirtWrapGeo: THREE.BufferGeometry;
    coatFrontHemEdgesGeo: THREE.BufferGeometry;
    coatFrontTealEdgesGeo: THREE.BufferGeometry;
    beltBandGeo: THREE.BufferGeometry;
    beltBuckleGeo: THREE.BufferGeometry;
    beltHipChainGeo: THREE.BufferGeometry;
    capeShoulderGeo: THREE.BufferGeometry;
    cloakBackGeo: THREE.BufferGeometry;
    shoulderCapGeo: THREE.SphereGeometry;
    armCapeCapGeo: THREE.BufferGeometry;
    armUpperGeo: THREE.BufferGeometry;
    armForearmGeo: THREE.BufferGeometry;
    sleeveCuffTealGeo: THREE.CylinderGeometry;
    sleeveCuffClaspsLeftGeo: THREE.BufferGeometry;
    sleeveCuffClaspsRightGeo: THREE.BufferGeometry;
    gloveHandGeo: THREE.BoxGeometry;
    gloveFingersGeo: THREE.BoxGeometry;
    thighPantsGeo: THREE.BufferGeometry;
    shinPantsGeo: THREE.BufferGeometry;
    bootShaftGeo: THREE.BufferGeometry;
    bootCuffGeo: THREE.CylinderGeometry;
    bootFootGeo: THREE.BufferGeometry;
    bootSoleGeo: THREE.BoxGeometry;
}

let cachedAshaMaterials: AshaMaterialPalette | null = null;
let cachedAshaGeometries: AshaGeometryPalette | null = null;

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

function buildSculpted3DCurlGeo(opts: {
    points: [number, number, number][];
    width: number;
    thickness: number;
    outDir: [number, number, number];
    tubularSegments?: number;
    rootScale?: number;
    peakPos?: number;
}): THREE.BufferGeometry {
    const curve = new THREE.CatmullRomCurve3(
        opts.points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
        false,
        'centripetal',
        0.5
    );
    const rings = opts.tubularSegments ?? 10;
    const radialSegs = 6;
    const rootScale = opts.rootScale ?? 0.78;
    const peakPos = opts.peakPos ?? 0.24;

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
        [0.52, 0.88],
        [-0.52, 0.88],
        [-1.0, 0.0],
        [-0.52, -0.78],
        [0.52, -0.78],
    ];

    for (let r = 0; r <= rings; r++) {
        const t = r / rings;
        curve.getPoint(t, pt);
        curve.getTangent(t, tangent).normalize();

        normal.copy(refOut).addScaledVector(tangent, -refOut.dot(tangent));
        if (normal.lengthSq() < 0.0001) {
            normal.set(0, 0, 1).addScaledVector(tangent, -tangent.z);
        }
        normal.normalize();
        binormal.crossVectors(tangent, normal).normalize();

        let scaleW: number;
        if (t < peakPos) {
            scaleW = THREE.MathUtils.lerp(rootScale, 1.08, t / peakPos);
        } else {
            const u = (t - peakPos) / (1.0 - peakPos);
            scaleW = Math.max(0.03, 1.08 * Math.pow(1.0 - u, 1.18));
        }
        const scaleT = Math.max(0.03, scaleW * (1.0 - 0.18 * t));

        const halfW = opts.width * 0.5 * scaleW;
        const halfT = opts.thickness * 0.5 * scaleT;

        for (let j = 0; j < radialSegs; j++) {
            const [px, py] = profile[j];
            v.copy(pt)
                .addScaledVector(binormal, px * halfW)
                .addScaledVector(normal, py * halfT);
            positions.push(v.x, v.y, v.z);
            uvs.push(j / radialSegs, t);
        }
    }

    for (let r = 0; r < rings; r++) {
        const rowA = r * radialSegs;
        const rowB = (r + 1) * radialSegs;
        for (let j = 0; j < radialSegs; j++) {
            const jNext = (j + 1) % radialSegs;
            const a = rowA + j;
            const b = rowB + j;
            const c = rowA + jNext;
            const d = rowB + jNext;
            indices.push(a, b, c);
            indices.push(b, d, c);
        }
    }

    const rootCenter = curve.getPoint(0);
    const rootCenterIdx = positions.length / 3;
    positions.push(rootCenter.x, rootCenter.y, rootCenter.z);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegs; j++) {
        const jNext = (j + 1) % radialSegs;
        indices.push(rootCenterIdx, j, jNext);
    }

    const tipCenter = curve.getPoint(1);
    const tipCenterIdx = positions.length / 3;
    positions.push(tipCenter.x, tipCenter.y, tipCenter.z);
    uvs.push(0.5, 1);
    const lastRow = rings * radialSegs;
    for (let j = 0; j < radialSegs; j++) {
        const jNext = (j + 1) % radialSegs;
        indices.push(tipCenterIdx, lastRow + jNext, lastRow + j);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
}

function createAshaAmonFaceTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#e5ccb8';
    ctx.fillRect(0, 0, 512, 512);

    const hatShade = ctx.createLinearGradient(0, 0, 0, 232);
    hatShade.addColorStop(0, 'rgba(26, 22, 26, 0.44)');
    hatShade.addColorStop(0.55, 'rgba(56, 44, 44, 0.14)');
    hatShade.addColorStop(1, 'rgba(229, 204, 184, 0)');
    ctx.fillStyle = hatShade;
    ctx.fillRect(0, 0, 512, 232);

    const faceGlow = ctx.createRadialGradient(256, 286, 102, 256, 294, 286);
    faceGlow.addColorStop(0, 'rgba(255, 238, 224, 0.24)');
    faceGlow.addColorStop(0.72, 'rgba(229, 204, 184, 0)');
    faceGlow.addColorStop(1, 'rgba(132, 96, 82, 0.26)');
    ctx.fillStyle = faceGlow;
    ctx.fillRect(0, 0, 512, 512);

    const drawAmonEye = (cx: number, isRight: boolean) => {
        const dir = isRight ? 1 : -1;
        const cy = 290;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx - 58 * dir, cy + 7);
        ctx.bezierCurveTo(cx - 30 * dir, cy - 22, cx + 30 * dir, cy - 22, cx + 64 * dir, cy - 6);
        ctx.bezierCurveTo(cx + 38 * dir, cy + 19, cx - 26 * dir, cy + 19, cx - 58 * dir, cy + 7);
        ctx.closePath();

        const scleraGrad = ctx.createLinearGradient(cx, cy - 22, cx, cy + 20);
        scleraGrad.addColorStop(0, '#c0cad4');
        scleraGrad.addColorStop(0.36, '#f9fbff');
        scleraGrad.addColorStop(1, '#eef2f7');
        ctx.fillStyle = scleraGrad;
        ctx.fill();
        ctx.clip();

        const ix = cx + 1 * dir;
        const iy = cy + 1;
        const irisGrad = ctx.createLinearGradient(ix, iy - 26, ix, iy + 26);
        irisGrad.addColorStop(0, '#050608');
        irisGrad.addColorStop(0.50, '#141820');
        irisGrad.addColorStop(0.80, '#2a3742');
        irisGrad.addColorStop(1, '#588292');
        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        ctx.ellipse(ix, iy, 25.5, 25.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#040507';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.ellipse(ix, iy, 25.5, 25.5, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#020305';
        ctx.beginPath();
        ctx.ellipse(ix, iy + 1, 10.5, 11, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(176, 240, 248, 0.54)';
        ctx.beginPath();
        ctx.ellipse(ix, iy + 13, 12, 4.4, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(12, 14, 20, 0.34)';
        ctx.fillRect(cx - 64, cy - 28, 128, 17);

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ix - 9.5, iy - 6.5, 6.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ix + 8.5, iy + 7.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = '#111318';
        ctx.lineWidth = 9.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 58 * dir, cy + 7);
        ctx.bezierCurveTo(cx - 30 * dir, cy - 22, cx + 30 * dir, cy - 22, cx + 66 * dir, cy - 7);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(56, 40, 40, 0.56)';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(cx - 30 * dir, cy + 16);
        ctx.quadraticCurveTo(cx + 8 * dir, cy + 21, cx + 48 * dir, cy + 10);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(98, 68, 56, 0.52)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx - 40 * dir, cy - 16);
        ctx.quadraticCurveTo(cx, cy - 28, cx + 48 * dir, cy - 16);
        ctx.stroke();

        const isMonocleSide = !isRight;
        ctx.strokeStyle = '#14161c';
        ctx.lineWidth = 8.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (isMonocleSide) {
            ctx.moveTo(cx - 50 * dir, cy - 34);
            ctx.quadraticCurveTo(cx + 6 * dir, cy - 54, cx + 56 * dir, cy - 42);
        } else {
            ctx.moveTo(cx - 50 * dir, cy - 34);
            ctx.quadraticCurveTo(cx + 4 * dir, cy - 45, cx + 56 * dir, cy - 35);
        }
        ctx.stroke();
    };

    drawAmonEye(152, false);
    drawAmonEye(360, true);

    ctx.fillStyle = 'rgba(128, 92, 74, 0.48)';
    ctx.beginPath();
    ctx.moveTo(256, 314);
    ctx.lineTo(249, 362);
    ctx.lineTo(260, 362);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#6f3430';
    ctx.lineWidth = 6.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(208, 415);
    ctx.bezierCurveTo(244, 424, 282, 416, 310, 394);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(111, 52, 48, 0.45)';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(306, 391);
    ctx.lineTo(315, 399);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(122, 82, 64, 0.36)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(244, 431);
    ctx.quadraticCurveTo(257, 436, 270, 431);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

function createAshaCapeletTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#1f2329');
    grad.addColorStop(0.75, '#191d22');
    grad.addColorStop(1, '#14181d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    for (let x = 16; x < 256; x += 32) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
        ctx.fillRect(x, 0, 8, 108);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
        ctx.fillRect(x + 8, 0, 6, 108);
    }

    ctx.fillStyle = 'rgba(148, 198, 212, 0.35)';
    ctx.fillRect(0, 108, 256, 2);
    ctx.fillStyle = '#145c6b';
    ctx.fillRect(0, 112, 256, 16);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

function createAshaCoatSkirtTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#1b1f25';
    ctx.fillRect(0, 0, 128, 128);

    const shade = ctx.createLinearGradient(0, 0, 0, 128);
    shade.addColorStop(0, 'rgba(6, 8, 12, 0.24)');
    shade.addColorStop(0.55, 'rgba(95, 130, 145, 0.04)');
    shade.addColorStop(1, 'rgba(6, 8, 12, 0.20)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 128, 128);

    ctx.strokeStyle = 'rgba(48, 152, 168, 0.36)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = 0; x <= 128; x += 16) {
        ctx.moveTo(x, 108);
        ctx.lineTo(x + 8, 100);
        ctx.lineTo(x + 16, 108);
    }
    ctx.stroke();

    ctx.fillStyle = '#145c6b';
    ctx.fillRect(0, 113, 128, 15);
    ctx.fillStyle = '#0c3a44';
    ctx.fillRect(0, 111, 128, 2);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createAmonCloakBackTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#1a1e24');
    grad.addColorStop(0.70, '#14181e');
    grad.addColorStop(1, '#10141a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    for (let x = 22; x < 256; x += 48) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
        ctx.fillRect(x, 0, 10, 220);
        ctx.fillStyle = 'rgba(130, 165, 180, 0.03)';
        ctx.fillRect(x + 10, 0, 10, 220);
    }

    ctx.strokeStyle = 'rgba(128, 194, 206, 0.28)';
    ctx.lineWidth = 2;
    for (const cx of [64, 128, 192]) {
        ctx.beginPath();
        ctx.arc(cx, 224, 18, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, 224, 10, Math.PI, Math.PI * 2);
        ctx.stroke();
    }

    ctx.fillStyle = 'rgba(148, 202, 214, 0.35)';
    ctx.fillRect(0, 236, 256, 2);
    ctx.fillStyle = '#145c6b';
    ctx.fillRect(0, 240, 256, 16);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

function createAshaInnerTunicTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#113c47';
    ctx.fillRect(0, 0, 128, 128);

    ctx.fillStyle = '#0a272f';
    ctx.fillRect(58, 0, 12, 128);

    ctx.fillStyle = 'rgba(164, 216, 228, 0.38)';
    ctx.fillRect(54, 0, 2, 128);
    ctx.fillRect(72, 0, 2, 128);

    for (let y = 34; y <= 114; y += 22) {
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(64, y, 2.8, 0, Math.PI * 2);
        ctx.fill();
    }

    // Kerah V dalam kemeja putih ramping
    ctx.fillStyle = '#dfe6ec';
    ctx.beginPath();
    ctx.moveTo(46, 0);
    ctx.lineTo(82, 0);
    ctx.lineTo(64, 24);
    ctx.closePath();
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createAshaSparkTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.28, 'rgba(130, 252, 236, 0.92)');
    grad.addColorStop(0.65, 'rgba(26, 178, 192, 0.40)');
    grad.addColorStop(1, 'rgba(26, 178, 192, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function getAshaMaterials(): AshaMaterialPalette {
    if (!cachedAshaMaterials) {
        const skinMat = new THREE.MeshLambertMaterial({
            color: 0xe5ccb8,
            emissive: 0xe5ccb8,
            emissiveIntensity: 0.14,
        });
        const faceTex = createAshaAmonFaceTexture();
        const faceMat = new THREE.MeshLambertMaterial({
            color: 0xffffff,
            map: faceTex,
            emissive: 0xffffff,
            emissiveMap: faceTex,
            emissiveIntensity: 0.14,
        });

        cachedAshaMaterials = {
            skinMat,
            headSlotMaterials: [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat],
            hairSculptOuterMat: new THREE.MeshStandardMaterial({
                color: 0x1e222b,
                emissive: 0x0b0d14,
                emissiveIntensity: 0.24,
                roughness: 0.56,
                metalness: 0.14,
                flatShading: false,
                side: THREE.DoubleSide,
            }),
            hairSculptHighlightMat: new THREE.MeshStandardMaterial({
                color: 0x2b3140,
                emissive: 0x10141f,
                emissiveIntensity: 0.26,
                roughness: 0.48,
                metalness: 0.18,
                flatShading: false,
                side: THREE.DoubleSide,
            }),
            hairInnerMat: new THREE.MeshStandardMaterial({
                color: 0x12151c,
                emissive: 0x06080c,
                emissiveIntensity: 0.20,
                roughness: 0.72,
                metalness: 0.08,
                side: THREE.DoubleSide,
            }),
            hatConeMat: new THREE.MeshLambertMaterial({
                color: 0x22262c,
                emissive: 0x0b0d10,
                emissiveIntensity: 0.18,
                flatShading: true,
            }),
            hatBrimMat: new THREE.MeshLambertMaterial({
                color: 0x1a1e24,
                emissive: 0x090b0e,
                emissiveIntensity: 0.16,
                flatShading: true,
            }),
            hatBandMat: new THREE.MeshLambertMaterial({
                color: 0x145563,
                emissive: 0x08262d,
                emissiveIntensity: 0.20,
                flatShading: true,
            }),
            monocleRimMat: new THREE.MeshStandardMaterial({
                color: 0xeef5f9,
                metalness: 0.92,
                roughness: 0.14,
                emissive: 0x6f8c9c,
                emissiveIntensity: 0.38,
            }),
            monocleGlassMat: new THREE.MeshStandardMaterial({
                color: 0xe0fcff,
                emissive: 0x7efce8,
                emissiveIntensity: 0.20,
                metalness: 0.10,
                roughness: 0.05,
                transparent: true,
                opacity: 0.11,
                depthWrite: false,
                side: THREE.DoubleSide,
            }),
            monocleGlintMat: new THREE.MeshBasicMaterial({
                color: 0xffffff,
            }),
            robeObsidianMat: new THREE.MeshLambertMaterial({
                color: 0x1b1f25,
                emissive: 0x0a0c10,
                emissiveIntensity: 0.18,
                flatShading: false,
                side: THREE.DoubleSide,
            }),
            robeDarkTrimMat: new THREE.MeshLambertMaterial({
                color: 0x13161b,
                emissive: 0x06080a,
                emissiveIntensity: 0.16,
                flatShading: true,
            }),
            tealTrimMat: new THREE.MeshLambertMaterial({
                color: 0x145c6b,
                emissive: 0x082930,
                emissiveIntensity: 0.22,
                flatShading: true,
                side: THREE.DoubleSide,
            }),
            shirtWhiteMat: new THREE.MeshLambertMaterial({
                color: 0xdfe6ec,
                emissive: 0x4b5563,
                emissiveIntensity: 0.14,
                flatShading: false,
            }),
            innerTunicMat: new THREE.MeshLambertMaterial({
                color: 0xffffff,
                map: createAshaInnerTunicTexture(),
                emissive: 0x09242b,
                emissiveIntensity: 0.18,
            }),
            coatSkirtMat: new THREE.MeshLambertMaterial({
                color: 0xffffff,
                map: createAshaCoatSkirtTexture(),
                emissive: 0x0a0c10,
                emissiveIntensity: 0.16,
                side: THREE.DoubleSide,
            }),
            capeShoulderMat: new THREE.MeshLambertMaterial({
                color: 0xffffff,
                map: createAshaCapeletTexture(),
                emissive: 0x0c0e12,
                emissiveIntensity: 0.18,
                side: THREE.DoubleSide,
            }),
            cloakBackMat: new THREE.MeshLambertMaterial({
                color: 0xffffff,
                map: createAmonCloakBackTexture(),
                emissive: 0x090b0f,
                emissiveIntensity: 0.18,
                side: THREE.DoubleSide,
            }),
            beltLeatherMat: new THREE.MeshLambertMaterial({
                color: 0x3b2a20,
                emissive: 0x18100b,
                emissiveIntensity: 0.16,
                flatShading: true,
            }),
            brassGoldMat: new THREE.MeshStandardMaterial({
                color: 0xd4a442,
                metalness: 0.76,
                roughness: 0.26,
                emissive: 0x624810,
                emissiveIntensity: 0.26,
                flatShading: true,
            }),
            silverMetalMat: new THREE.MeshStandardMaterial({
                color: 0xdbe6f0,
                metalness: 0.88,
                roughness: 0.20,
                emissive: 0x5c7084,
                emissiveIntensity: 0.34,
            }),
            gloveDarkMat: new THREE.MeshLambertMaterial({
                color: 0x171a20,
                emissive: 0x080a0d,
                emissiveIntensity: 0.16,
                flatShading: true,
            }),
            pantsDarkMat: new THREE.MeshLambertMaterial({
                color: 0x14171c,
                emissive: 0x07090b,
                emissiveIntensity: 0.14,
                flatShading: true,
            }),
            bootObsidianMat: new THREE.MeshLambertMaterial({
                color: 0x262b32,
                emissive: 0x0d0f13,
                emissiveIntensity: 0.16,
                flatShading: true,
            }),
            bootCuffMat: new THREE.MeshLambertMaterial({
                color: 0x313740,
                emissive: 0x121519,
                emissiveIntensity: 0.16,
                flatShading: true,
            }),
            bootSoleMat: new THREE.MeshLambertMaterial({
                color: 0x121519,
                flatShading: true,
            }),
            ravenFeatherMat: new THREE.MeshStandardMaterial({
                color: 0x151a26,
                emissive: 0x0b0f1a,
                emissiveIntensity: 0.26,
                roughness: 0.44,
                metalness: 0.22,
                flatShading: false,
            }),
            ravenWingSheenMat: new THREE.MeshStandardMaterial({
                color: 0x273147,
                emissive: 0x131a2b,
                emissiveIntensity: 0.30,
                roughness: 0.34,
                metalness: 0.36,
                flatShading: false,
            }),
            ravenBeakMat: new THREE.MeshLambertMaterial({
                color: 0x525d6d,
                flatShading: true,
            }),
            ravenEyeMat: new THREE.MeshBasicMaterial({
                color: 0x86fced,
            }),
            staffWoodMat: new THREE.MeshLambertMaterial({
                color: 0x523b2a,
                emissive: 0x20160f,
                emissiveIntensity: 0.18,
                flatShading: true,
            }),
            crystalCyanMat: new THREE.MeshStandardMaterial({
                color: 0x86fced,
                emissive: 0x18ccb8,
                emissiveIntensity: 1.45,
                roughness: 0.12,
                metalness: 0.20,
                flatShading: true,
            }),
            sparklePointsMat: new THREE.PointsMaterial({
                size: 0.090,
                map: createAshaSparkTexture(),
                vertexColors: true,
                transparent: true,
                opacity: 0.96,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            }),
        };
    }
    return cachedAshaMaterials;
}

function createStylizedMaleHeadGeometry(): THREE.BufferGeometry {
    const geo = new THREE.BoxGeometry(0.300, 0.306, 0.288, 4, 4, 4);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        const y = pos.getY(i);
        let z = pos.getZ(i);

        const nx = x / 0.150;
        const ny = y / 0.153;
        const nz = z / 0.144;

        const cornerRound = 1.0 - 0.070 * (nx * nx * nz * nz);
        x *= cornerRound;
        z *= cornerRound;

        if (ny < -0.16) {
            const tJaw = (-0.16 - ny) / 0.84;
            x *= 1.0 - 0.27 * tJaw * tJaw;
            if (nz > 0) z *= 1.0 - 0.10 * tJaw;
        }

        if (ny > 0.55) {
            const tTop = (ny - 0.55) / 0.45;
            x *= 1.0 - 0.04 * tTop;
            z *= 1.0 - 0.04 * tTop;
        }

        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildAshaInnerHairWrapGeo(): THREE.BufferGeometry {
    const thetaStart = Math.PI * 0.27;
    const thetaLength = Math.PI * 1.46;
    const height = 0.265;
    const geo = new THREE.CylinderGeometry(1.0, 1.0, height, 24, 6, false, thetaStart, thetaLength);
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
        const cornerRound = 1.0 - 0.055 * (bx * bx * bz * bz);

        const jawTaper = tY > 0.56 ? 1.0 - 0.16 * Math.pow((tY - 0.56) / 0.44, 1.35) : 1.0;
        const halfW = 0.161 * jawTaper;
        const halfD = 0.154 * (uz < 0 ? 1.0 : jawTaper);

        y -= backness * 0.032 * tY;
        pos.setXYZ(i, bx * halfW * cornerRound, y, bz * halfD * cornerRound);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

/**
 * Poni ikal 3D dengan akar tinggi (y = +0.126) agar 100% bebas celah dahi di bawah pita topi
 * serta jambang ikal sedikit lebih maju untuk membingkai lembut kedua sudut rahang.
 */
function buildAmon3DBangsGeos(): {
    mainGeo: THREE.BufferGeometry;
    highlightGeo: THREE.BufferGeometry;
} {
    const mainParts: THREE.BufferGeometry[] = [];
    const highlightParts: THREE.BufferGeometry[] = [];

    const baseLocks: Array<{ pts: [number, number, number][]; w: number; t: number; out: [number, number, number] }> = [
        {
            pts: [[-0.098, 0.126, 0.126], [-0.100, 0.078, 0.156], [-0.116, 0.032, 0.152], [-0.128, -0.028, 0.136]],
            w: 0.072, t: 0.044, out: [-0.45, 0.15, 0.88],
        },
        {
            pts: [[-0.044, 0.128, 0.134], [-0.056, 0.078, 0.162], [-0.084, 0.046, 0.160], [-0.108, 0.024, 0.148]],
            w: 0.068, t: 0.040, out: [-0.24, 0.18, 0.95],
        },
        {
            pts: [[0.008, 0.128, 0.136], [-0.006, 0.078, 0.165], [-0.018, 0.036, 0.162], [-0.004, 0.004, 0.154]],
            w: 0.060, t: 0.040, out: [0.0, 0.16, 0.98],
        },
        {
            pts: [[0.052, 0.128, 0.134], [0.062, 0.074, 0.162], [0.078, 0.032, 0.158], [0.066, -0.004, 0.150]],
            w: 0.068, t: 0.040, out: [0.22, 0.16, 0.96],
        },
        {
            pts: [[0.100, 0.126, 0.126], [0.114, 0.070, 0.154], [0.128, 0.018, 0.146], [0.132, -0.044, 0.128]],
            w: 0.072, t: 0.044, out: [0.45, 0.14, 0.88],
        },
    ];

    const accentLocks: Array<{ pts: [number, number, number][]; w: number; t: number; out: [number, number, number] }> = [
        {
            pts: [[-0.010, 0.122, 0.142], [0.012, 0.074, 0.172], [0.038, 0.038, 0.169], [0.024, 0.006, 0.158]],
            w: 0.048, t: 0.036, out: [0.10, 0.18, 0.98],
        },
        {
            pts: [[-0.026, 0.122, 0.142], [-0.048, 0.078, 0.170], [-0.078, 0.054, 0.168], [-0.100, 0.036, 0.156]],
            w: 0.044, t: 0.034, out: [-0.28, 0.20, 0.94],
        },
        {
            pts: [[0.068, 0.120, 0.138], [0.092, 0.070, 0.165], [0.114, 0.026, 0.156], [0.102, -0.016, 0.146]],
            w: 0.046, t: 0.035, out: [0.34, 0.15, 0.93],
        },
        // Jambang ikal 3D sedikit dimajukan & memanjang hingga garis rahang agar bingkai pipi-rahang kanan/kiri halus
        {
            pts: [[-0.124, 0.116, 0.114], [-0.148, 0.046, 0.126], [-0.154, -0.034, 0.122], [-0.128, -0.116, 0.108]],
            w: 0.056, t: 0.038, out: [-0.70, 0.08, 0.70],
        },
        {
            pts: [[0.124, 0.116, 0.114], [0.148, 0.046, 0.126], [0.154, -0.034, 0.122], [0.128, -0.116, 0.108]],
            w: 0.056, t: 0.038, out: [0.70, 0.08, 0.70],
        },
    ];

    for (const lk of baseLocks) {
        mainParts.push(
            buildSculpted3DCurlGeo({ points: lk.pts, width: lk.w, thickness: lk.t, outDir: lk.out, tubularSegments: 10 })
        );
    }
    for (const lk of accentLocks) {
        highlightParts.push(
            buildSculpted3DCurlGeo({ points: lk.pts, width: lk.w, thickness: lk.t, outDir: lk.out, tubularSegments: 11 })
        );
    }

    return {
        mainGeo: mergeParts(mainParts),
        highlightGeo: mergeParts(highlightParts),
    };
}

function buildAmon3DSideCurlsGeos(): {
    mainGeo: THREE.BufferGeometry;
    highlightGeo: THREE.BufferGeometry;
} {
    const mainParts: THREE.BufferGeometry[] = [];
    const highlightParts: THREE.BufferGeometry[] = [];

    for (const side of [-1, 1]) {
        // 1. Untaian penutup pipi-rahang utama (sedikit dimajukan di +Z agar sudut rahang kotak tertutup lembut)
        mainParts.push(
            buildSculpted3DCurlGeo({
                points: [
                    [side * 0.138, 0.112, 0.082],
                    [side * 0.166, 0.032, 0.084],
                    [side * 0.162, -0.062, 0.074],
                    [side * 0.132, -0.148, 0.068],
                ],
                width: 0.084,
                thickness: 0.048,
                outDir: [side * 0.88, 0.04, 0.46],
                tubularSegments: 10,
            })
        );

        // 2. Untaian tengah-telinga bervolume jatuh ke leher samping
        mainParts.push(
            buildSculpted3DCurlGeo({
                points: [
                    [side * 0.146, 0.112, 0.008],
                    [side * 0.180, 0.025, 0.004],
                    [side * 0.182, -0.066, -0.008],
                    [side * 0.156, -0.154, -0.012],
                ],
                width: 0.088,
                thickness: 0.052,
                outDir: [side * 0.99, 0.04, -0.05],
                tubularSegments: 10,
            })
        );

        // 3. Untaian sudut belakang-samping menyambung mulus ke ikal belakang
        mainParts.push(
            buildSculpted3DCurlGeo({
                points: [
                    [side * 0.136, 0.112, -0.066],
                    [side * 0.174, 0.020, -0.084],
                    [side * 0.176, -0.072, -0.104],
                    [side * 0.148, -0.164, -0.118],
                ],
                width: 0.090,
                thickness: 0.052,
                outDir: [side * 0.80, 0.04, -0.60],
                tubularSegments: 10,
            })
        );

        // 4. Ikal highlight luar mekar dinamis di bawah topi
        highlightParts.push(
            buildSculpted3DCurlGeo({
                points: [
                    [side * 0.146, 0.102, 0.036],
                    [side * 0.194, 0.032, 0.032],
                    [side * 0.214, -0.036, 0.016],
                    [side * 0.236, -0.078, -0.006],
                ],
                width: 0.062,
                thickness: 0.042,
                outDir: [side * 0.96, 0.16, 0.20],
                tubularSegments: 11,
            })
        );

        // 5. Ikal highlight bawah melengkung keluar-belakang di level rahang
        highlightParts.push(
            buildSculpted3DCurlGeo({
                points: [
                    [side * 0.148, 0.094, -0.034],
                    [side * 0.192, 0.008, -0.052],
                    [side * 0.204, -0.080, -0.070],
                    [side * 0.222, -0.136, -0.096],
                ],
                width: 0.066,
                thickness: 0.044,
                outDir: [side * 0.88, 0.10, -0.46],
                tubularSegments: 11,
            })
        );
    }

    return {
        mainGeo: mergeParts(mainParts),
        highlightGeo: mergeParts(highlightParts),
    };
}

function buildAmon3DBackCurlsGeos(): {
    mainGeo: THREE.BufferGeometry;
    highlightGeo: THREE.BufferGeometry;
} {
    const mainParts: THREE.BufferGeometry[] = [];
    const highlightParts: THREE.BufferGeometry[] = [];

    const lowerBack: Array<{ x0: number; xMid: number; xTip: number; zMid: number; zTip: number; yTip: number; w: number }> = [
        { x0: -0.118, xMid: -0.146, xTip: -0.172, zMid: -0.042, zTip: -0.062, yTip: -0.168, w: 0.088 },
        { x0: -0.058, xMid: -0.074, xTip: -0.088, zMid: -0.056, zTip: -0.074, yTip: -0.178, w: 0.092 },
        { x0: 0.000, xMid: 0.008, xTip: -0.012, zMid: -0.062, zTip: -0.080, yTip: -0.184, w: 0.096 },
        { x0: 0.058, xMid: 0.074, xTip: 0.092, zMid: -0.056, zTip: -0.074, yTip: -0.178, w: 0.092 },
        { x0: 0.118, xMid: 0.146, xTip: 0.170, zMid: -0.042, zTip: -0.062, yTip: -0.168, w: 0.088 },
    ];

    for (const lk of lowerBack) {
        mainParts.push(
            buildSculpted3DCurlGeo({
                points: [
                    [lk.x0, 0.104, -0.004],
                    [lk.xMid, 0.008, lk.zMid],
                    [lk.xMid * 1.06, -0.092, lk.zMid * 1.24],
                    [lk.xTip, lk.yTip, lk.zTip],
                ],
                width: lk.w,
                thickness: 0.054,
                outDir: [lk.x0 * 2.2, 0.08, -1.0],
                tubularSegments: 10,
            })
        );
    }

    const upperBack: Array<{ x0: number; x1: number; x2: number; xTip: number; zPeak: number; yTip: number }> = [
        { x0: -0.095, x1: -0.125, x2: -0.142, xTip: -0.168, zPeak: -0.076, yTip: -0.128 },
        { x0: -0.032, x1: -0.048, x2: -0.032, xTip: -0.058, zPeak: -0.092, yTip: -0.142 },
        { x0: 0.032, x1: 0.052, x2: 0.038, xTip: 0.064, zPeak: -0.092, yTip: -0.144 },
        { x0: 0.095, x1: 0.128, x2: 0.146, xTip: 0.172, zPeak: -0.076, yTip: -0.128 },
    ];

    for (const lk of upperBack) {
        highlightParts.push(
            buildSculpted3DCurlGeo({
                points: [
                    [lk.x0, 0.102, -0.012],
                    [lk.x1, 0.022, lk.zPeak],
                    [lk.x2, -0.064, lk.zPeak * 1.18],
                    [lk.xTip, lk.yTip, lk.zPeak * 1.32],
                ],
                width: 0.072,
                thickness: 0.048,
                outDir: [lk.x0 * 2.4, 0.14, -1.0],
                tubularSegments: 11,
            })
        );
    }

    return {
        mainGeo: mergeParts(mainParts),
        highlightGeo: mergeParts(highlightParts),
    };
}

function buildCrookedWizardHatConeGeo(): THREE.BufferGeometry {
    const height = 0.58;
    const geo = new THREE.CylinderGeometry(0.016, 0.228, height, 14, 12, false);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);

        y += height * 0.5 + 0.012;
        const t = THREE.MathUtils.clamp((y - 0.012) / height, 0, 1);

        const bendSide = Math.pow(Math.max(0, t - 0.22) / 0.78, 1.75) * 0.225;
        const bendBack = Math.pow(Math.max(0, t - 0.30) / 0.70, 1.70) * -0.105;
        const droopTip = Math.pow(Math.max(0, t - 0.65) / 0.35, 2.0) * -0.125;
        const midCrinkle = Math.sin(t * Math.PI * 3.0) * 0.012 * (1.0 - t * 0.5);

        x += bendSide + midCrinkle;
        z += bendBack;
        y += droopTip;

        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildWizardHatBrimGeo(): THREE.BufferGeometry {
    const geo = new THREE.CylinderGeometry(0.425, 0.438, 0.028, 20, 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);
        const r = Math.hypot(x, z);
        if (r > 0.21) {
            const t = (r - 0.21) / 0.228;
            const ang = Math.atan2(x, z);
            const floppyWave = Math.sin(ang * 2.0 + 0.65) * 0.024 * t * t;
            const frontSwoop = Math.cos(ang) * -0.016 * t;
            y += floppyWave + frontSwoop;
        }
        pos.setXYZ(i, x, y, z * 1.05);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildAshaCoatSkirtWrapGeo(): THREE.BufferGeometry {
    const gapHalf = 0.44;
    const thetaStart = gapHalf;
    const thetaLength = Math.PI * 2 - gapHalf * 2;
    const height = 0.56;
    const geo = new THREE.CylinderGeometry(1.0, 1.0, height, 22, 5, true, thetaStart, thetaLength);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const halfH = height * 0.5;

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const ang = Math.atan2(x, z);
        const tY = THREE.MathUtils.clamp((halfH - y) / height, 0, 1);

        const rx = THREE.MathUtils.lerp(0.252, 0.332, Math.pow(tY, 0.92));
        const rz = THREE.MathUtils.lerp(0.172, 0.242, Math.pow(tY, 0.92));

        pos.setXYZ(i, Math.sin(ang) * rx, y, Math.cos(ang) * rz);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildAshaShoulderCapeletGeo(): THREE.BufferGeometry {
    const gapHalf = 0.68;
    const thetaStart = gapHalf;
    const thetaLength = Math.PI * 2 - gapHalf * 2;
    const height = 0.255;
    const geo = new THREE.CylinderGeometry(1.0, 1.0, height, 24, 5, true, thetaStart, thetaLength);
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

        const curve = Math.pow(tY, 0.42);
        const rx = THREE.MathUtils.lerp(0.178, 0.394, curve);
        const rz = THREE.MathUtils.lerp(0.156, 0.284, curve);

        const backVDrop = Math.pow(backness, 1.6) * 0.092 * tY;
        const frontSweep = frontness * tY * 0.038;
        y -= 0.026 * sideness + backVDrop;
        pos.setXYZ(i, Math.sin(ang) * rx, y, Math.cos(ang) * rz - frontSweep);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildAmonBackCloakGeo(): THREE.BufferGeometry {
    const height = 1.22;
    const geo = new THREE.PlaneGeometry(0.54, height, 8, 8);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);

        y -= height * 0.5;
        const tY = THREE.MathUtils.clamp(-y / height, 0, 1);

        const widthScale = THREE.MathUtils.lerp(1.0, 1.88, Math.pow(tY, 0.90));
        x *= widthScale;

        const halfW = 0.27 * widthScale || 1;
        const nx = x / halfW;
        const cupZ = -0.125 * (1.0 - nx * nx * 1.25) * (0.45 + 0.55 * tY);
        const slopeBack = -0.115 * tY;
        z = z + cupZ + slopeBack;

        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildSleekBootFootGeo(): THREE.BufferGeometry {
    const geo = new THREE.BoxGeometry(0.184, 0.132, 0.315, 2, 2, 4);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);

        if (z > 0.03) {
            const tToe = THREE.MathUtils.clamp((z - 0.03) / 0.1275, 0, 1);
            if (y > -0.02) {
                y -= tToe * tToe * 0.038;
            }
            x *= 1.0 - tToe * 0.10;
        }
        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function getAshaGeometries(): AshaGeometryPalette {
    if (!cachedAshaGeometries) {
        const hairCrownGeo = new THREE.SphereGeometry(0.175, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
        hairCrownGeo.scale(1.02, 0.82, 0.97);

        const { mainGeo: hairBangsMainGeo, highlightGeo: hairBangsHighlightGeo } = buildAmon3DBangsGeos();
        const { mainGeo: hairSideCurlsMainGeo, highlightGeo: hairSideCurlsHighlightGeo } = buildAmon3DSideCurlsGeos();
        const { mainGeo: hairBackCurlsMainGeo, highlightGeo: hairBackCurlsHighlightGeo } = buildAmon3DBackCurlsGeos();

        const collarOuterParts: THREE.BufferGeometry[] = [];
        const collarInnerParts: THREE.BufferGeometry[] = [];
        for (const side of [-1, 1]) {
            const co = new THREE.BoxGeometry(0.032, 0.118, 0.172);
            co.rotateY(side * 0.24);
            co.rotateZ(-side * 0.12);
            co.translate(side * 0.098, 0.242, 0.008);
            collarOuterParts.push(co);

            const ci = new THREE.BoxGeometry(0.016, 0.112, 0.162);
            ci.rotateY(side * 0.24);
            ci.rotateZ(-side * 0.12);
            ci.translate(side * 0.084, 0.244, 0.010);
            collarInnerParts.push(ci);
        }
        const backCollarOuter = new THREE.BoxGeometry(0.20, 0.118, 0.030);
        backCollarOuter.translate(0, 0.244, -0.072);
        collarOuterParts.push(backCollarOuter);
        const backCollarInner = new THREE.BoxGeometry(0.18, 0.110, 0.016);
        backCollarInner.translate(0, 0.246, -0.058);
        collarInnerParts.push(backCollarInner);

        const tunicCollarOuterGeo = mergeParts(collarOuterParts);
        const tunicCollarInnerGeo = mergeParts(collarInnerParts);

        const coatLeftPanelGeo = new THREE.BoxGeometry(0.134, 0.485, 0.278);
        coatLeftPanelGeo.translate(0.138, 0, 0.008);
        const coatRightPanelGeo = new THREE.BoxGeometry(0.134, 0.485, 0.278);
        coatRightPanelGeo.translate(-0.138, 0, 0.008);
        const coatBackPanelGeo = new THREE.BoxGeometry(0.39, 0.485, 0.072);
        coatBackPanelGeo.translate(0, 0, -0.098);

        const lapelParts: THREE.BufferGeometry[] = [];
        const tealLapelParts: THREE.BufferGeometry[] = [];
        for (const side of [-1, 1]) {
            const lp = new THREE.BoxGeometry(0.042, 0.47, 0.024);
            lp.rotateZ(side * 0.05);
            lp.translate(side * 0.088, 0.0, 0.146);
            lapelParts.push(lp);

            const trim = new THREE.BoxGeometry(0.014, 0.475, 0.026);
            trim.rotateZ(side * 0.05);
            trim.translate(side * 0.071, 0.0, 0.150);
            tealLapelParts.push(trim);
        }
        const coatLapelsGeo = mergeParts(lapelParts);
        const coatTealLapelTrimGeo = mergeParts(tealLapelParts);

        const hemEdgeParts: THREE.BufferGeometry[] = [];
        const hemTealParts: THREE.BufferGeometry[] = [];
        for (const side of [-1, 1]) {
            const edge = new THREE.BoxGeometry(0.032, 0.555, 0.032);
            edge.rotateZ(side * 0.09);
            edge.rotateX(-0.08);
            edge.translate(side * 0.128, -0.475, 0.184);
            hemEdgeParts.push(edge);

            const tealEdge = new THREE.BoxGeometry(0.014, 0.558, 0.034);
            tealEdge.rotateZ(side * 0.09);
            tealEdge.rotateX(-0.08);
            tealEdge.translate(side * 0.112, -0.475, 0.186);
            hemTealParts.push(tealEdge);
        }
        const coatFrontHemEdgesGeo = mergeParts(hemEdgeParts);
        const coatFrontTealEdgesGeo = mergeParts(hemTealParts);

        const beltBandGeo = new THREE.BoxGeometry(0.415, 0.048, 0.285);
        beltBandGeo.translate(0, -0.205, 0.008);

        const buckleParts: THREE.BufferGeometry[] = [];
        const mainBuckle = new THREE.BoxGeometry(0.058, 0.056, 0.024);
        mainBuckle.translate(0, -0.205, 0.154);
        buckleParts.push(mainBuckle);
        for (const sx of [-0.145, -0.082, 0.082, 0.145]) {
            const stud = new THREE.OctahedronGeometry(0.013, 0);
            stud.scale(1.0, 1.0, 0.55);
            stud.translate(sx, -0.205, 0.153);
            buckleParts.push(stud);
        }
        const beltBuckleGeo = mergeParts(buckleParts);

        // Rantai pinggang perak ditarik keluar di atas permukaan mantel (bebas tenggelam ke dalam kain!)
        const chain1 = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0.034, -0.212, 0.168),
            new THREE.Vector3(0.142, -0.288, 0.194),
            new THREE.Vector3(0.242, -0.324, 0.148),
            new THREE.Vector3(0.286, -0.268, 0.018),
            new THREE.Vector3(0.252, -0.216, -0.128),
        ]);
        const chain2 = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0.158, -0.296, 0.192),
            new THREE.Vector3(0.198, -0.398, 0.210),
            new THREE.Vector3(0.224, -0.486, 0.212),
        ]);
        const chainKnot = new THREE.TorusGeometry(0.013, 0.0038, 6, 12);
        chainKnot.translate(0.158, -0.296, 0.192);
        const pendant = new THREE.OctahedronGeometry(0.017, 0);
        pendant.scale(0.82, 1.45, 0.82);
        pendant.translate(0.224, -0.504, 0.212);
        const beltHipChainGeo = mergeParts([
            new THREE.TubeGeometry(chain1, 18, 0.0066, 5, false),
            new THREE.TubeGeometry(chain2, 12, 0.0054, 5, false),
            chainKnot,
            pendant,
        ]);

        const buildCuffClasps = (side: 1 | -1) => {
            const parts: THREE.BufferGeometry[] = [];
            for (const dy of [-0.135, -0.175]) {
                const clasp = new THREE.BoxGeometry(0.016, 0.014, 0.036);
                clasp.translate(side * 0.086, dy, 0.0);
                parts.push(clasp);
            }
            return mergeParts(parts);
        };

        cachedAshaGeometries = {
            headGeo: createStylizedMaleHeadGeometry(),
            neckGeo: new THREE.CylinderGeometry(0.064, 0.078, 0.14, 10),
            // Kerah kemeja dalam ramping & rendah agar leher terlihat jenjang tanpa kesan turtleneck
            neckShirtCollarGeo: new THREE.CylinderGeometry(0.074, 0.090, 0.028, 12),
            hairCrownGeo,
            hairInnerWrapGeo: buildAshaInnerHairWrapGeo(),
            hairBangsMainGeo,
            hairBangsHighlightGeo,
            hairSideCurlsMainGeo,
            hairSideCurlsHighlightGeo,
            hairBackCurlsMainGeo,
            hairBackCurlsHighlightGeo,
            hatConeGeo: buildCrookedWizardHatConeGeo(),
            hatBandGeo: new THREE.CylinderGeometry(0.220, 0.230, 0.048, 14),
            hatBrimGeo: buildWizardHatBrimGeo(),
            torsoTunicGeo: new THREE.BoxGeometry(0.38, 0.48, 0.255),
            tunicCollarOuterGeo,
            tunicCollarInnerGeo,
            pelvisPantsGeo: new THREE.BoxGeometry(0.37, 0.16, 0.22),
            coatLeftPanelGeo,
            coatRightPanelGeo,
            coatBackPanelGeo,
            coatLapelsGeo,
            coatTealLapelTrimGeo,
            coatSkirtWrapGeo: buildAshaCoatSkirtWrapGeo(),
            coatFrontHemEdgesGeo,
            coatFrontTealEdgesGeo,
            beltBandGeo,
            beltBuckleGeo,
            beltHipChainGeo,
            capeShoulderGeo: buildAshaShoulderCapeletGeo(),
            cloakBackGeo: buildAmonBackCloakGeo(),
            shoulderCapGeo: new THREE.SphereGeometry(0.095, 8, 8),
            armCapeCapGeo: createTaperedLimbGeo({
                length: 0.162,
                radiusTop: 0.094,
                radiusMid: 0.105,
                radiusBot: 0.112,
                midFraction: 0.55,
                segments: 10,
            }),
            armUpperGeo: createTaperedLimbGeo({
                length: 0.23,
                radiusTop: 0.076,
                radiusMid: 0.078,
                radiusBot: 0.080,
                midFraction: 0.5,
                segments: 8,
            }),
            armForearmGeo: createTaperedLimbGeo({
                length: 0.23,
                radiusTop: 0.080,
                radiusMid: 0.085,
                radiusBot: 0.092,
                midFraction: 0.55,
                segments: 8,
            }),
            sleeveCuffTealGeo: new THREE.CylinderGeometry(0.093, 0.095, 0.028, 10),
            sleeveCuffClaspsLeftGeo: buildCuffClasps(1),
            sleeveCuffClaspsRightGeo: buildCuffClasps(-1),
            gloveHandGeo: new THREE.BoxGeometry(0.096, 0.068, 0.096),
            gloveFingersGeo: new THREE.BoxGeometry(0.092, 0.036, 0.092),
            thighPantsGeo: createTaperedLimbGeo({
                length: 0.44,
                radiusTop: 0.096,
                radiusMid: 0.094,
                radiusBot: 0.090,
                midFraction: 0.5,
                segments: 8,
            }),
            shinPantsGeo: createTaperedLimbGeo({
                length: 0.15,
                radiusTop: 0.090,
                radiusMid: 0.089,
                radiusBot: 0.088,
                midFraction: 0.5,
                segments: 8,
            }),
            bootShaftGeo: createTaperedLimbGeo({
                length: 0.27,
                radiusTop: 0.106,
                radiusMid: 0.100,
                radiusBot: 0.094,
                midFraction: 0.45,
                segments: 8,
            }),
            bootCuffGeo: new THREE.CylinderGeometry(0.118, 0.110, 0.074, 8),
            bootFootGeo: buildSleekBootFootGeo(),
            bootSoleGeo: new THREE.BoxGeometry(0.194, 0.054, 0.330),
        };
    }
    return cachedAshaGeometries;
}

/**
 * Monokel kristal Amon dirampingkan & ditarik rapat ke permukaan wajah (y = -0.010, z = 0.144)
 * agar tepat membingkai iris mata kanan dari depan maupun sudut 3/4.
 */
function buildAmonRightEyeMonocle(mats: AshaMaterialPalette): THREE.Group {
    const monocleGroup = new THREE.Group();
    monocleGroup.name = 'AmonCrystalMonocle';
    monocleGroup.position.set(-0.058, -0.010, 0.144);
    monocleGroup.rotation.set(0.01, -0.12, 0.0);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.0030, 8, 24), mats.monocleRimMat);

    const lug = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.007, 0.007), mats.monocleRimMat);
    lug.position.set(-0.036, 0.002, 0.0);

    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.002, 20), mats.monocleGlassMat);
    lens.rotation.x = Math.PI * 0.5;

    const glintH = new THREE.Mesh(new THREE.OctahedronGeometry(0.010, 0), mats.monocleGlintMat);
    glintH.scale.set(1.55, 0.24, 0.24);
    glintH.position.set(-0.023, 0.023, 0.005);
    const glintV = new THREE.Mesh(new THREE.OctahedronGeometry(0.010, 0), mats.monocleGlintMat);
    glintV.scale.set(0.24, 1.55, 0.24);
    glintV.position.set(-0.023, 0.023, 0.005);

    const chainCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.037, 0.001, 0.0),
        new THREE.Vector3(-0.058, -0.026, -0.012),
        new THREE.Vector3(-0.080, -0.044, -0.040),
        new THREE.Vector3(-0.092, -0.020, -0.072),
    ]);
    const chainMesh = new THREE.Mesh(
        new THREE.TubeGeometry(chainCurve, 12, 0.0017, 4, false),
        mats.monocleRimMat
    );

    monocleGroup.add(rim, lug, lens, glintH, glintV, chainMesh);
    disableMeshShadows(monocleGroup);
    return monocleGroup;
}

/**
 * Burung gagak 3D organik bertengger di bahu kiri Amon:
 * sayap berlapis melengkung dari kurva bulu 3D & ekor kipas 3 bulu (bebas bentuk balok kaku dari samping).
 */
function buildAmonShoulderRaven(mats: AshaMaterialPalette): THREE.Group {
    const raven = new THREE.Group();
    raven.name = 'AmonShoulderRaven';
    raven.position.set(0.272, 0.258, -0.008);
    raven.rotation.set(0.04, -0.36, -0.06);

    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), mats.ravenFeatherMat);
    torso.scale.set(0.84, 1.04, 1.42);
    torso.rotation.x = 0.42;

    const breastSheen = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), mats.ravenWingSheenMat);
    breastSheen.position.set(0, 0.014, 0.030);
    breastSheen.scale.set(0.80, 0.94, 0.86);

    const neckBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.042, 8), mats.ravenFeatherMat);
    neckBridge.position.set(-0.004, 0.048, 0.034);
    neckBridge.rotation.x = 0.26;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.031, 10, 8), mats.ravenFeatherMat);
    head.position.set(-0.008, 0.074, 0.048);
    head.scale.set(0.92, 0.96, 1.12);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.046, 6), mats.ravenBeakMat);
    beak.rotation.x = Math.PI * 0.56;
    beak.rotation.z = 0.22;
    beak.position.set(-0.017, 0.070, 0.088);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 6, 6), mats.ravenEyeMat);
    eyeL.position.set(0.013, 0.080, 0.068);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 6, 6), mats.ravenEyeMat);
    eyeR.position.set(-0.028, 0.080, 0.064);

    // Sayap 3D melengkung berlapis 3 bulu (outer + inner) & ekor kipas 3 bulu organik
    const outerWingFeathers = mergeParts([
        buildSculpted3DCurlGeo({
            points: [[0.030, 0.024, 0.018], [0.066, 0.048, -0.012], [0.082, 0.070, -0.056], [0.076, 0.082, -0.105]],
            width: 0.038, thickness: 0.018, outDir: [0.82, 0.56, 0.10], tubularSegments: 8,
        }),
        buildSculpted3DCurlGeo({
            points: [[0.032, 0.016, 0.010], [0.060, 0.026, -0.024], [0.068, 0.032, -0.068], [0.060, 0.034, -0.114]],
            width: 0.036, thickness: 0.016, outDir: [0.90, 0.42, 0.0], tubularSegments: 8,
        }),
        buildSculpted3DCurlGeo({
            points: [[0.028, 0.004, 0.002], [0.048, -0.004, -0.034], [0.052, -0.012, -0.076], [0.042, -0.018, -0.112]],
            width: 0.032, thickness: 0.015, outDir: [0.94, 0.25, -0.10], tubularSegments: 8,
        }),
    ]);
    const outerWingMesh = new THREE.Mesh(outerWingFeathers, mats.ravenWingSheenMat);

    const innerWingFeathers = mergeParts([
        buildSculpted3DCurlGeo({
            points: [[-0.028, 0.020, 0.016], [-0.048, 0.026, -0.018], [-0.050, 0.018, -0.062], [-0.042, 0.006, -0.102]],
            width: 0.034, thickness: 0.016, outDir: [-0.88, 0.44, 0.05], tubularSegments: 8,
        }),
        buildSculpted3DCurlGeo({
            points: [[-0.026, 0.006, 0.006], [-0.042, -0.002, -0.030], [-0.042, -0.014, -0.072], [-0.034, -0.024, -0.104]],
            width: 0.030, thickness: 0.014, outDir: [-0.94, 0.24, -0.08], tubularSegments: 8,
        }),
    ]);
    const innerWingMesh = new THREE.Mesh(innerWingFeathers, mats.ravenFeatherMat);

    const tailFeathers = mergeParts([
        buildSculpted3DCurlGeo({
            points: [[-0.014, -0.024, -0.042], [-0.022, -0.050, -0.084], [-0.028, -0.082, -0.122]],
            width: 0.026, thickness: 0.012, outDir: [-0.25, 0.72, -0.64], tubularSegments: 7,
        }),
        buildSculpted3DCurlGeo({
            points: [[0.000, -0.026, -0.044], [0.000, -0.054, -0.090], [0.000, -0.088, -0.132]],
            width: 0.028, thickness: 0.012, outDir: [0.0, 0.74, -0.67], tubularSegments: 7,
        }),
        buildSculpted3DCurlGeo({
            points: [[0.014, -0.024, -0.042], [0.022, -0.050, -0.084], [0.028, -0.082, -0.122]],
            width: 0.026, thickness: 0.012, outDir: [0.25, 0.72, -0.64], tubularSegments: 7,
        }),
    ]);
    const tailMesh = new THREE.Mesh(tailFeathers, mats.ravenWingSheenMat);

    raven.add(torso, breastSheen, neckBridge, head, beak, eyeL, eyeR, outerWingMesh, innerWingMesh, tailMesh);
    disableMeshShadows(raven);
    return raven;
}

function buildAshaSignatureStaff(mats: AshaMaterialPalette): {
    root: THREE.Group;
    sparkles: THREE.Points;
} {
    const root = new THREE.Group();
    root.name = 'SkinSignatureWeapon_asha_staff';

    const staffPoseGroup = new THREE.Group();
    staffPoseGroup.name = 'AshaStaffDiagonalPivot';
    staffPoseGroup.rotation.set(0.92, 0.0, 0.54);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.021, 0.62, 8), mats.staffWoodMat);
    shaft.position.y = 0.14;

    const lowerBand = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.026, 8), mats.silverMetalMat);
    lowerBand.position.y = -0.10;
    const lowerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.017, 0), mats.crystalCyanMat);
    lowerGem.position.set(0, -0.10, 0.021);

    const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.021, 0.052, 8), mats.staffWoodMat);
    crownBase.position.y = 0.44;
    const crownCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.030, 0.024, 8), mats.brassGoldMat);
    crownCollar.position.y = 0.47;

    const crystalRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.0045, 6, 18), mats.silverMetalMat);
    crystalRing.position.y = 0.555;
    crystalRing.rotation.set(0.55, 0.0, 0.35);
    crystalRing.userData.spinSpeed = 1.6;

    const mainCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.064, 0), mats.crystalCyanMat);
    mainCrystal.scale.set(0.84, 1.48, 0.84);
    mainCrystal.position.y = 0.555;
    mainCrystal.userData.spinSpeed = 2.0;
    mainCrystal.userData.pulseEmissive = true;
    mainCrystal.userData.baseEmissive = 1.45;

    const sparkles = buildAshaStaffSparkles(mats);

    staffPoseGroup.add(shaft, lowerBand, lowerGem, crownBase, crownCollar, crystalRing, mainCrystal, sparkles);
    root.add(staffPoseGroup);
    disableMeshShadows(root);
    return { root, sparkles };
}

function buildAshaStaffSparkles(mats: AshaMaterialPalette): THREE.Points {
    const count = 22;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const baseOffsets = new Float32Array(count * 4);

    const brightCyan = new THREE.Color(0x7efce8);
    const deepTeal = new THREE.Color(0x22c8d8);
    const mistWhite = new THREE.Color(0xeafffd);

    for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const radius = 0.085 + (i % 4) * 0.050;
        const bx = Math.cos(angle) * radius;
        const by = 0.54 + ((i % 5) - 2) * 0.062;
        const bz = Math.sin(angle) * radius;

        positions[i * 3 + 0] = bx;
        positions[i * 3 + 1] = by;
        positions[i * 3 + 2] = bz;

        baseOffsets[i * 4 + 0] = bx;
        baseOffsets[i * 4 + 1] = by;
        baseOffsets[i * 4 + 2] = bz;
        baseOffsets[i * 4 + 3] = i * 0.58;

        const col = i % 3 === 0 ? brightCyan : i % 3 === 1 ? deepTeal : mistWhite;
        colors[i * 3 + 0] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const points = new THREE.Points(geo, mats.sparklePointsMat);
    points.name = 'AshaStaffSparkles';
    points.frustumCulled = false;
    points.userData.baseOffsets = baseOffsets;
    points.userData.sparkCount = count;
    return points;
}

export function buildAshaDetailedSkinModel(tier: number = 1): PlayerMeshObjects {
    const group = new THREE.Group();
    group.name = 'AshaSkinRoot';
    const charClass: CharacterClass = 'mage';
    const mats = getAshaMaterials();
    const geos = getAshaGeometries();

    // 1. Torso Tunik Dalam Teal + Mantel Obsidian Berlis Teal + Kerah Tinggi + Sabuk & Rantai Perak
    const tunicSlotMats = [
        mats.robeObsidianMat,
        mats.robeObsidianMat,
        mats.robeObsidianMat,
        mats.robeObsidianMat,
        mats.innerTunicMat,
        mats.robeObsidianMat,
    ];
    const body = new THREE.Mesh(geos.torsoTunicGeo, tunicSlotMats);
    body.name = 'AshaCoatBody';
    body.position.set(0, 1.28, 0);
    body.userData.basePos = new THREE.Vector3(0, 1.28, 0);
    body.userData.defaultPos = body.userData.basePos.clone();
    body.castShadow = true;
    group.add(body);

    const tunicCollarOuter = new THREE.Mesh(geos.tunicCollarOuterGeo, mats.robeObsidianMat);
    const tunicCollarInner = new THREE.Mesh(geos.tunicCollarInnerGeo, mats.tealTrimMat);
    const pelvisPants = new THREE.Mesh(geos.pelvisPantsGeo, mats.pantsDarkMat);
    pelvisPants.position.set(0, -0.28, 0);
    body.add(tunicCollarOuter, tunicCollarInner, pelvisPants);

    const coatLeft = new THREE.Mesh(geos.coatLeftPanelGeo, mats.robeObsidianMat);
    const coatRight = new THREE.Mesh(geos.coatRightPanelGeo, mats.robeObsidianMat);
    const coatBack = new THREE.Mesh(geos.coatBackPanelGeo, mats.robeObsidianMat);
    const coatLapels = new THREE.Mesh(geos.coatLapelsGeo, mats.robeDarkTrimMat);
    const coatTealLapels = new THREE.Mesh(geos.coatTealLapelTrimGeo, mats.tealTrimMat);
    coatLeft.castShadow = true;
    coatRight.castShadow = true;
    body.add(coatLeft, coatRight, coatBack, coatLapels, coatTealLapels);

    const coatSkirtWrap = new THREE.Mesh(geos.coatSkirtWrapGeo, mats.coatSkirtMat);
    coatSkirtWrap.position.set(0, -0.48, 0);
    coatSkirtWrap.castShadow = true;
    const coatFrontEdges = new THREE.Mesh(geos.coatFrontHemEdgesGeo, mats.robeDarkTrimMat);
    const coatFrontTealEdges = new THREE.Mesh(geos.coatFrontTealEdgesGeo, mats.tealTrimMat);
    body.add(coatSkirtWrap, coatFrontEdges, coatFrontTealEdges);

    const beltBand = new THREE.Mesh(geos.beltBandGeo, mats.beltLeatherMat);
    const beltBuckle = new THREE.Mesh(geos.beltBuckleGeo, mats.brassGoldMat);
    const beltChain = new THREE.Mesh(geos.beltHipChainGeo, mats.silverMetalMat);
    body.add(beltBand, beltBuckle, beltChain);

    const capeShoulder = new THREE.Mesh(geos.capeShoulderGeo, mats.capeShoulderMat);
    capeShoulder.position.set(0, 0.168, -0.008);
    capeShoulder.castShadow = true;

    const shoulderClaspRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.024, 0.0038, 6, 16),
        mats.silverMetalMat
    );
    shoulderClaspRing.position.set(0.242, 0.186, 0.068);
    shoulderClaspRing.rotation.set(0.42, 0.65, 0.18);

    const shoulderRaven = buildAmonShoulderRaven(mats);
    body.add(capeShoulder, shoulderClaspRing, shoulderRaven);

    // 2. Jubah Panjang Belakang Berkibar Bermotif Arcana/Jam Amon
    const cape = new THREE.Mesh(geos.cloakBackGeo, mats.cloakBackMat);
    cape.name = 'AshaAmonCloak';
    cape.position.set(0, 1.48, -0.105);
    cape.rotation.x = 0.02;
    cape.castShadow = true;
    group.add(cape);

    // 3. Head Group + Monokel Kristal Presisi + Rambut Ikal 3D + Topi Penyihir
    const headGroup = new THREE.Group();
    headGroup.name = 'AshaHeadGroup';
    headGroup.position.set(0, 1.745, 0);
    headGroup.userData.basePos = new THREE.Vector3(0, 1.745, 0);
    headGroup.userData.defaultPos = headGroup.userData.basePos.clone();

    const headMesh = new THREE.Mesh(geos.headGeo, mats.headSlotMaterials);
    headMesh.name = 'AshaHead';
    disableMeshShadows(headMesh);
    headGroup.add(headMesh);

    const neckMesh = new THREE.Mesh(geos.neckGeo, mats.skinMat);
    neckMesh.position.set(0, -0.158, 0);
    const neckShirtCollar = new THREE.Mesh(geos.neckShirtCollarGeo, mats.shirtWhiteMat);
    neckShirtCollar.position.set(0, -0.226, 0.004);
    disableMeshShadows(neckMesh);
    disableMeshShadows(neckShirtCollar);
    headGroup.add(neckMesh, neckShirtCollar);

    const monocle = buildAmonRightEyeMonocle(mats);
    headGroup.add(monocle);

    const hairCrown = new THREE.Mesh(geos.hairCrownGeo, mats.hairSculptOuterMat);
    hairCrown.position.set(0, 0.082, -0.006);
    const hairInnerWrap = new THREE.Mesh(geos.hairInnerWrapGeo, mats.hairInnerMat);
    hairInnerWrap.position.set(0, -0.015, -0.006);

    const hairBangsMain = new THREE.Mesh(geos.hairBangsMainGeo, mats.hairSculptOuterMat);
    const hairBangsHighlight = new THREE.Mesh(geos.hairBangsHighlightGeo, mats.hairSculptHighlightMat);
    const hairSideMain = new THREE.Mesh(geos.hairSideCurlsMainGeo, mats.hairSculptOuterMat);
    const hairSideHighlight = new THREE.Mesh(geos.hairSideCurlsHighlightGeo, mats.hairSculptHighlightMat);

    disableMeshShadows(hairCrown);
    disableMeshShadows(hairInnerWrap);
    disableMeshShadows(hairBangsMain);
    disableMeshShadows(hairBangsHighlight);
    disableMeshShadows(hairSideMain);
    disableMeshShadows(hairSideHighlight);
    headGroup.add(
        hairCrown,
        hairInnerWrap,
        hairBangsMain,
        hairBangsHighlight,
        hairSideMain,
        hairSideHighlight
    );

    const hairGroup = new THREE.Group();
    hairGroup.name = 'AshaBackHair';
    hairGroup.position.set(0, 0.006, -0.112);
    const hairBackMain = new THREE.Mesh(geos.hairBackCurlsMainGeo, mats.hairSculptOuterMat);
    const hairBackHighlight = new THREE.Mesh(geos.hairBackCurlsHighlightGeo, mats.hairSculptHighlightMat);
    disableMeshShadows(hairBackMain);
    disableMeshShadows(hairBackHighlight);
    hairGroup.add(hairBackMain, hairBackHighlight);
    headGroup.add(hairGroup);

    const hatGroup = new THREE.Group();
    hatGroup.name = 'AshaWizardHat';
    hatGroup.position.set(0, 0.086, -0.006);
    hatGroup.rotation.set(-0.020, 0.045, -0.028);

    const hatBrim = new THREE.Mesh(geos.hatBrimGeo, mats.hatBrimMat);
    const hatBand = new THREE.Mesh(geos.hatBandGeo, mats.hatBandMat);
    hatBand.position.y = 0.036;
    const hatBandClasp = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.042, 0.016), mats.silverMetalMat);
    hatBandClasp.position.set(-0.146, 0.036, 0.177);
    hatBandClasp.rotation.y = -0.68;
    const hatCone = new THREE.Mesh(geos.hatConeGeo, mats.hatConeMat);

    hatGroup.add(hatBrim, hatBand, hatBandClasp, hatCone);
    disableMeshShadows(hatGroup);
    headGroup.add(hatGroup);

    group.add(headGroup);

    // 4. Lengan Mantel Obsidian + Tutup Bahu Serasi + Manset Petrol-Teal & Pengait Perak + Tongkat Asha
    const buildAshaArm = (isLeft: boolean) => {
        const sign = isLeft ? 1 : -1;
        const armX = 0.258 * sign;
        const arm = new THREE.Group();
        arm.name = isLeft ? 'AshaLeftArm' : 'AshaRightArm';
        arm.position.set(armX, 1.440, 0.004);
        arm.rotation.z = isLeft ? 0.11 : -0.18;
        arm.rotation.x = isLeft ? 0.0 : -0.12;
        arm.userData.basePos = new THREE.Vector3(armX, 1.440, 0.004);
        arm.userData.defaultPos = arm.userData.basePos.clone();

        const shoulderCap = new THREE.Mesh(geos.shoulderCapGeo, mats.robeObsidianMat);
        shoulderCap.position.set(-0.012 * sign, -0.002, 0);
        const armCapeCap = new THREE.Mesh(geos.armCapeCapGeo, mats.robeObsidianMat);
        armCapeCap.castShadow = true;
        const upperSleeve = new THREE.Mesh(geos.armUpperGeo, mats.robeObsidianMat);
        upperSleeve.castShadow = true;
        arm.add(shoulderCap, armCapeCap, upperSleeve);

        const forearm = new THREE.Group();
        forearm.position.set(0, -0.226, 0);
        forearm.rotation.x = isLeft ? -0.12 : -0.46;
        const lowerSleeve = new THREE.Mesh(geos.armForearmGeo, mats.robeObsidianMat);
        lowerSleeve.castShadow = true;
        const cuffTeal = new THREE.Mesh(geos.sleeveCuffTealGeo, mats.tealTrimMat);
        cuffTeal.position.set(0, -0.208, 0);
        const cuffClasps = new THREE.Mesh(
            isLeft ? geos.sleeveCuffClaspsLeftGeo : geos.sleeveCuffClaspsRightGeo,
            mats.silverMetalMat
        );
        forearm.add(lowerSleeve, cuffTeal, cuffClasps);

        const hand = new THREE.Group();
        hand.position.set(0, -0.240, 0.006);
        const gloveMesh = new THREE.Mesh(geos.gloveHandGeo, mats.gloveDarkMat);
        gloveMesh.position.set(0, -0.024, 0.010);
        const fingersMesh = new THREE.Mesh(geos.gloveFingersGeo, mats.skinMat);
        fingersMesh.position.set(0, -0.056, 0.012);
        disableMeshShadows(gloveMesh);
        disableMeshShadows(fingersMesh);
        hand.add(gloveMesh, fingersMesh);

        forearm.add(hand);
        arm.add(forearm);
        group.add(arm);
        return { arm, forearm, hand };
    };

    const { arm: rightArm, hand: rightHand } = buildAshaArm(false);
    const { arm: leftArm, forearm: leftForearm, hand: leftHand } = buildAshaArm(true);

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

    const { root: skinSignatureWeapon, sparkles: skinParticles } = buildAshaSignatureStaff(mats);
    skinSignatureWeapon.position.set(-0.014, -0.044, 0.036);
    skinSignatureWeapon.visible = true;
    rightHand.add(skinSignatureWeapon);

    // 5. Kaki Celana Gelap & Sepatu Bot Obsidian Kokoh (alas tepat di y = 0.000)
    const buildAshaLeg = (posX: number, isLeft: boolean): { leg: THREE.Group; knee: THREE.Group } => {
        const leg = new THREE.Group();
        leg.position.set(posX, 0.94, 0);
        const sign = isLeft ? 1 : -1;
        leg.rotation.z = -0.015 * sign;
        leg.rotation.y = 0.025 * sign;

        const thigh = new THREE.Mesh(geos.thighPantsGeo, mats.pantsDarkMat);
        thigh.castShadow = true;
        leg.add(thigh);

        const kneeGroup = new THREE.Group();
        kneeGroup.position.set(0, -0.44, 0);

        const upperShinPants = new THREE.Mesh(geos.shinPantsGeo, mats.pantsDarkMat);
        upperShinPants.castShadow = true;

        const bootCuff = new THREE.Mesh(geos.bootCuffGeo, mats.bootCuffMat);
        bootCuff.position.set(0, -0.140, 0);

        const bootShaft = new THREE.Mesh(geos.bootShaftGeo, mats.bootObsidianMat);
        bootShaft.position.set(0, -0.140, 0);
        bootShaft.castShadow = true;

        const bootFoot = new THREE.Mesh(geos.bootFootGeo, mats.bootObsidianMat);
        bootFoot.position.set(0, -0.405, 0.048);

        const sole = new THREE.Mesh(geos.bootSoleGeo, mats.bootSoleMat);
        sole.position.set(0, -0.473, 0.048);
        sole.receiveShadow = true;

        kneeGroup.add(upperShinPants, bootCuff, bootShaft, bootFoot, sole);
        leg.add(kneeGroup);
        group.add(leg);
        return { leg, knee: kneeGroup };
    };

    const leftLegObj = buildAshaLeg(0.128, true);
    const rightLegObj = buildAshaLeg(-0.128, false);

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
        skinId: 'asha_mage_male',
        tier,
        hairGroup,
        orbMesh,
        orbRing,
        skinParticles,
    };
}