import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CharacterClass } from '../../types/game';
import { PlayerMeshObjects } from './models';
import { createWeaponMesh } from './weaponModels';
import { createTaperedLimbGeo, disableMeshShadows } from './femaleAvatarPrimitives';

interface MerlinMaterialPalette {
    skinMat: THREE.MeshLambertMaterial;
    headSlotMaterials: THREE.Material[];
    hairMainMat: THREE.MeshLambertMaterial;
    hairSoftMat: THREE.MeshLambertMaterial;
    hairInnerMat: THREE.MeshLambertMaterial;
    hatCrownMat: THREE.MeshLambertMaterial;
    hatBrimMat: THREE.MeshLambertMaterial;
    hatBandMat: THREE.MeshLambertMaterial;
    featherMat: THREE.MeshLambertMaterial;
    featherAccentMat: THREE.MeshLambertMaterial;
    scarfMat: THREE.MeshLambertMaterial;
    vestFrontMat: THREE.MeshLambertMaterial;
    vestSolidMat: THREE.MeshLambertMaterial;
    coatOliveMat: THREE.MeshLambertMaterial;
    coatOliveTrimMat: THREE.MeshLambertMaterial;
    coatSkirtMat: THREE.MeshLambertMaterial;
    capeShoulderMat: THREE.MeshLambertMaterial;
    capeBackMat: THREE.MeshLambertMaterial;
    brassGoldMat: THREE.MeshStandardMaterial;
    gloveWhiteMat: THREE.MeshLambertMaterial;
    pantsPlaidMat: THREE.MeshLambertMaterial;
    bootLeatherMat: THREE.MeshLambertMaterial;
    bootCuffMat: THREE.MeshLambertMaterial;
    bootSoleMat: THREE.MeshLambertMaterial;
    wandShaftMat: THREE.MeshStandardMaterial;
    wandTipMat: THREE.MeshStandardMaterial;
    sparklePointsMat: THREE.PointsMaterial;
}

interface MerlinGeometryPalette {
    headGeo: THREE.BufferGeometry;
    neckGeo: THREE.CylinderGeometry;
    hairCrownGeo: THREE.BufferGeometry;
    hairInnerWrapGeo: THREE.BufferGeometry;
    hairBangsGeo: THREE.BufferGeometry;
    hairSideSpikesGeo: THREE.BufferGeometry;
    hairBackSpikesGeo: THREE.BufferGeometry;
    hatCrownGeo: THREE.CylinderGeometry;
    hatBandGeo: THREE.CylinderGeometry;
    hatBrimGeo: THREE.BufferGeometry;
    hatFeatherMainGeo: THREE.BufferGeometry;
    hatFeatherSubGeo: THREE.BufferGeometry;
    scarfCollarGeo: THREE.CylinderGeometry;
    scarfMainRingGeo: THREE.TorusGeometry;
    scarfLowerFoldGeo: THREE.TorusGeometry;
    torsoVestGeo: THREE.BufferGeometry;
    vestVPointGeo: THREE.BufferGeometry;
    pelvisPantsGeo: THREE.BoxGeometry;
    coatLeftPanelGeo: THREE.BufferGeometry;
    coatRightPanelGeo: THREE.BufferGeometry;
    coatBackPanelGeo: THREE.BoxGeometry;
    coatLapelsGeo: THREE.BufferGeometry;
    coatLapelGoldTrimGeo: THREE.BufferGeometry;
    coatButtonsGeo: THREE.BufferGeometry;
    coatSkirtWrapGeo: THREE.BufferGeometry;
    coatFrontHemEdgesGeo: THREE.BufferGeometry;
    capeShoulderGeo: THREE.BufferGeometry;
    capeBackCloakGeo: THREE.BufferGeometry;
    shoulderCapGeo: THREE.SphereGeometry;
    armCapeCapGeo: THREE.BufferGeometry;
    armUpperGeo: THREE.BufferGeometry;
    armForearmGeo: THREE.BufferGeometry;
    cuffGoldDiamondLeftGeo: THREE.BufferGeometry;
    cuffGoldDiamondRightGeo: THREE.BufferGeometry;
    gloveHandGeo: THREE.BoxGeometry;
    thighPantsGeo: THREE.BufferGeometry;
    shinPantsGeo: THREE.BufferGeometry;
    bootShaftGeo: THREE.BufferGeometry;
    bootCuffGeo: THREE.CylinderGeometry;
    bootFootGeo: THREE.BufferGeometry;
    bootSoleGeo: THREE.BoxGeometry;
}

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

function createMerlinFaceTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#d9b08a';
    ctx.fillRect(0, 0, 512, 512);

    const hatShade = ctx.createLinearGradient(0, 0, 0, 238);
    hatShade.addColorStop(0, 'rgba(42, 26, 18, 0.42)');
    hatShade.addColorStop(0.55, 'rgba(74, 48, 32, 0.14)');
    hatShade.addColorStop(1, 'rgba(217, 176, 138, 0)');
    ctx.fillStyle = hatShade;
    ctx.fillRect(0, 0, 512, 238);

    const faceGlow = ctx.createRadialGradient(256, 286, 105, 256, 294, 285);
    faceGlow.addColorStop(0, 'rgba(250, 222, 194, 0.22)');
    faceGlow.addColorStop(0.72, 'rgba(217, 176, 138, 0)');
    faceGlow.addColorStop(1, 'rgba(130, 86, 58, 0.28)');
    ctx.fillStyle = faceGlow;
    ctx.fillRect(0, 0, 512, 512);

    const drawMerlinEye = (cx: number, isRight: boolean) => {
        const dir = isRight ? 1 : -1;
        const cy = 298;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx - 58 * dir, cy + 5);
        ctx.bezierCurveTo(cx - 32 * dir, cy - 26, cx + 32 * dir, cy - 26, cx + 62 * dir, cy - 3);
        ctx.bezierCurveTo(cx + 38 * dir, cy + 22, cx - 26 * dir, cy + 22, cx - 58 * dir, cy + 5);
        ctx.closePath();

        const scleraGrad = ctx.createLinearGradient(cx, cy - 26, cx, cy + 22);
        scleraGrad.addColorStop(0, '#c4ccd6');
        scleraGrad.addColorStop(0.34, '#f8faff');
        scleraGrad.addColorStop(1, '#edf1f6');
        ctx.fillStyle = scleraGrad;
        ctx.fill();
        ctx.clip();

        const ix = cx + 2 * dir;
        const iy = cy + 1;
        const irisGrad = ctx.createLinearGradient(ix, iy - 29, ix, iy + 29);
        irisGrad.addColorStop(0, '#160a05');
        irisGrad.addColorStop(0.40, '#3a1d0f');
        irisGrad.addColorStop(0.75, '#764120');
        irisGrad.addColorStop(1, '#c4834c');
        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        ctx.ellipse(ix, iy, 28, 28, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#100704';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(ix, iy, 28, 28, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#0a0503';
        ctx.beginPath();
        ctx.ellipse(ix, iy + 1, 11.5, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(242, 196, 138, 0.52)';
        ctx.beginPath();
        ctx.ellipse(ix, iy + 14, 13, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(18, 12, 10, 0.30)';
        ctx.fillRect(cx - 64, cy - 32, 128, 18);

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ix - 10.5, iy - 7.5, 6.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ix + 9.5, iy + 8.0, 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = '#181517';
        ctx.lineWidth = 8.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 58 * dir, cy + 5);
        ctx.bezierCurveTo(cx - 32 * dir, cy - 26, cx + 32 * dir, cy - 26, cx + 64 * dir, cy - 4);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(64, 42, 32, 0.50)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(cx - 28 * dir, cy + 18);
        ctx.quadraticCurveTo(cx + 6 * dir, cy + 23, cx + 44 * dir, cy + 12);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(104, 68, 46, 0.52)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx - 40 * dir, cy - 19);
        ctx.quadraticCurveTo(cx, cy - 31, cx + 46 * dir, cy - 18);
        ctx.stroke();

        ctx.strokeStyle = '#1d1f26';
        ctx.lineWidth = 7.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 52 * dir, cy - 38);
        ctx.quadraticCurveTo(cx + 4 * dir, cy - 49, cx + 58 * dir, cy - 39);
        ctx.stroke();
    };

    drawMerlinEye(154, false);
    drawMerlinEye(358, true);

    ctx.fillStyle = 'rgba(132, 86, 56, 0.46)';
    ctx.beginPath();
    ctx.moveTo(256, 324);
    ctx.lineTo(250, 368);
    ctx.lineTo(260, 368);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#7c3e35';
    ctx.lineWidth = 5.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(216, 416);
    ctx.quadraticCurveTo(256, 429, 298, 410);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(128, 82, 56, 0.36)';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(242, 435);
    ctx.quadraticCurveTo(256, 440, 270, 435);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

function createScarfKnitTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#99363c';
    ctx.fillRect(0, 0, 128, 64);

    for (let x = 0; x < 128; x += 8) {
        ctx.fillStyle = x % 16 === 0 ? '#712228' : '#b64a51';
        ctx.fillRect(x, 0, 4, 64);
    }
    for (let y = 0; y < 64; y += 6) {
        ctx.fillStyle = 'rgba(38, 12, 15, 0.16)';
        ctx.fillRect(0, y, 128, 2);
    }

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

    ctx.fillStyle = '#973f48';
    ctx.fillRect(0, 0, 128, 128);

    const step = 22;
    for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 7; col++) {
            const cx = col * step + (row % 2 === 0 ? 0 : step * 0.5);
            const cy = row * step;
            ctx.fillStyle = (row + col) % 2 === 0 ? '#792b34' : '#be6d66';
            ctx.beginPath();
            ctx.moveTo(cx, cy - 10);
            ctx.lineTo(cx + 10, cy);
            ctx.lineTo(cx, cy + 10);
            ctx.lineTo(cx - 10, cy);
            ctx.closePath();
            ctx.fill();
        }
    }

    ctx.strokeStyle = 'rgba(226, 184, 96, 0.40)';
    ctx.lineWidth = 1.5;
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

    ctx.fillStyle = 'rgba(54, 18, 22, 0.42)';
    ctx.fillRect(61, 14, 6, 114);
    for (let y = 26; y <= 112; y += 20) {
        ctx.fillStyle = '#e5bc52';
        ctx.beginPath();
        ctx.arc(64, y, 3.8, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.fillStyle = '#ece8dc';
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

    ctx.fillStyle = '#796327';
    ctx.fillRect(0, 0, 128, 128);

    const shade = ctx.createLinearGradient(0, 0, 0, 128);
    shade.addColorStop(0, 'rgba(34, 26, 8, 0.14)');
    shade.addColorStop(0.55, 'rgba(255, 236, 170, 0.04)');
    shade.addColorStop(1, 'rgba(34, 26, 8, 0.12)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 128, 128);

    ctx.strokeStyle = 'rgba(218, 172, 62, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= 128; x += 16) {
        ctx.moveTo(x, 94);
        ctx.lineTo(x + 8, 84);
        ctx.lineTo(x + 16, 94);
    }
    ctx.stroke();

    ctx.fillStyle = '#8d2f33';
    ctx.fillRect(0, 96, 128, 10);

    ctx.fillStyle = '#d4a437';
    ctx.fillRect(0, 114, 128, 14);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createMerlinCapeTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#5e3e26');
    grad.addColorStop(0.68, '#52341f');
    grad.addColorStop(1, '#462c1a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    for (let x = 24; x < 256; x += 52) {
        ctx.fillStyle = 'rgba(22, 12, 6, 0.08)';
        ctx.fillRect(x, 0, 10, 198);
        ctx.fillStyle = 'rgba(138, 96, 58, 0.05)';
        ctx.fillRect(x + 10, 0, 10, 198);
    }

    const teeth = 7;
    const w = 256 / teeth;
    const topY = 198;
    const botY = 242;

    for (let i = 0; i < teeth; i++) {
        const x0 = i * w;
        const xm = x0 + w * 0.5;
        const x1 = x0 + w;

        ctx.fillStyle = '#dca93a';
        ctx.beginPath();
        ctx.moveTo(x0, botY);
        ctx.lineTo(xm, topY);
        ctx.lineTo(x1, botY);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#962e2e';
        ctx.beginPath();
        ctx.moveTo(x0 + 5, botY - 2);
        ctx.lineTo(xm, topY + 10);
        ctx.lineTo(x1 - 5, botY - 2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ecc358';
        ctx.beginPath();
        ctx.arc(xm, botY - 12, 2.8, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.fillStyle = '#d6a536';
    ctx.fillRect(0, 240, 256, 16);
    ctx.fillStyle = '#8b2f32';
    ctx.fillRect(0, 236, 256, 4);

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

    ctx.fillStyle = '#8c908e';
    ctx.fillRect(0, 0, 64, 64);

    ctx.fillStyle = '#686c6b';
    for (let i = 0; i < 64; i += 16) {
        ctx.fillRect(i, 0, 3, 64);
        ctx.fillRect(0, i, 64, 3);
    }
    ctx.fillStyle = 'rgba(225, 228, 226, 0.24)';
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

function getMerlinMaterials(): MerlinMaterialPalette {
    if (!cachedMerlinMaterials) {
        const skinMat = new THREE.MeshLambertMaterial({
            color: 0xd9b08a,
            emissive: 0xd9b08a,
            emissiveIntensity: 0.16,
        });
        const faceTex = createMerlinFaceTexture();
        const faceMat = new THREE.MeshLambertMaterial({
            color: 0xffffff,
            map: faceTex,
            emissive: 0xffffff,
            emissiveMap: faceTex,
            emissiveIntensity: 0.14,
        });
        const vestTex = createMerlinVestTexture();

        cachedMerlinMaterials = {
            skinMat,
            headSlotMaterials: [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat],
            hairMainMat: new THREE.MeshLambertMaterial({
                color: 0x22252c,
                emissive: 0x0f1117,
                emissiveIntensity: 0.24,
                flatShading: true,
                side: THREE.DoubleSide,
            }),
            hairSoftMat: new THREE.MeshLambertMaterial({
                color: 0x282b34,
                emissive: 0x11131a,
                emissiveIntensity: 0.24,
                flatShading: false,
                side: THREE.DoubleSide,
            }),
            hairInnerMat: new THREE.MeshLambertMaterial({
                color: 0x16181e,
                emissive: 0x090a0e,
                emissiveIntensity: 0.20,
                flatShading: true,
                side: THREE.DoubleSide,
            }),
            hatCrownMat: new THREE.MeshLambertMaterial({
                color: 0x41474c,
                emissive: 0x171a1d,
                emissiveIntensity: 0.18,
                flatShading: true,
            }),
            hatBrimMat: new THREE.MeshLambertMaterial({
                color: 0x34393e,
                emissive: 0x131619,
                emissiveIntensity: 0.16,
                flatShading: true,
            }),
            hatBandMat: new THREE.MeshLambertMaterial({
                color: 0x8f2933,
                emissive: 0x3b0e14,
                emissiveIntensity: 0.20,
                flatShading: true,
            }),
            featherMat: new THREE.MeshLambertMaterial({
                color: 0xe48494,
                emissive: 0x72313e,
                emissiveIntensity: 0.26,
                flatShading: true,
                side: THREE.DoubleSide,
            }),
            featherAccentMat: new THREE.MeshLambertMaterial({
                color: 0xbc586a,
                emissive: 0x541f29,
                emissiveIntensity: 0.20,
                flatShading: true,
                side: THREE.DoubleSide,
            }),
            scarfMat: new THREE.MeshLambertMaterial({
                color: 0xffffff,
                map: createScarfKnitTexture(),
                emissive: 0x421518,
                emissiveIntensity: 0.18,
            }),
            vestFrontMat: new THREE.MeshLambertMaterial({
                color: 0xffffff,
                map: vestTex,
                emissive: 0x3c161b,
                emissiveIntensity: 0.18,
            }),
            vestSolidMat: new THREE.MeshLambertMaterial({
                color: 0x88353e,
                emissive: 0x341216,
                emissiveIntensity: 0.16,
                flatShading: true,
            }),
            coatOliveMat: new THREE.MeshLambertMaterial({
                color: 0x796327,
                emissive: 0x33290e,
                emissiveIntensity: 0.18,
                flatShading: false,
                side: THREE.DoubleSide,
            }),
            coatOliveTrimMat: new THREE.MeshLambertMaterial({
                color: 0x604d1c,
                emissive: 0x261d0a,
                emissiveIntensity: 0.16,
                flatShading: true,
            }),
            coatSkirtMat: new THREE.MeshLambertMaterial({
                color: 0xffffff,
                map: createMerlinCoatSkirtTexture(),
                emissive: 0x2f250d,
                emissiveIntensity: 0.16,
                side: THREE.DoubleSide,
            }),
            capeShoulderMat: new THREE.MeshLambertMaterial({
                color: 0x634128,
                emissive: 0x29190d,
                emissiveIntensity: 0.17,
                flatShading: true,
                side: THREE.DoubleSide,
            }),
            capeBackMat: new THREE.MeshLambertMaterial({
                color: 0xffffff,
                map: createMerlinCapeTexture(),
                emissive: 0x24160c,
                emissiveIntensity: 0.18,
                side: THREE.DoubleSide,
            }),
            brassGoldMat: new THREE.MeshStandardMaterial({
                color: 0xe5bb4e,
                metalness: 0.72,
                roughness: 0.26,
                emissive: 0x745614,
                emissiveIntensity: 0.30,
                flatShading: true,
            }),
            gloveWhiteMat: new THREE.MeshLambertMaterial({
                color: 0xeeece4,
                emissive: 0x5c5b55,
                emissiveIntensity: 0.18,
                flatShading: true,
            }),
            pantsPlaidMat: new THREE.MeshLambertMaterial({
                color: 0xffffff,
                map: createPlaidPantsTexture(),
                emissive: 0x2a2d2c,
                emissiveIntensity: 0.15,
            }),
            bootLeatherMat: new THREE.MeshLambertMaterial({
                color: 0x4c3222,
                emissive: 0x1c110a,
                emissiveIntensity: 0.15,
                flatShading: true,
            }),
            bootCuffMat: new THREE.MeshLambertMaterial({
                color: 0x5e3f2b,
                emissive: 0x24160d,
                emissiveIntensity: 0.15,
                flatShading: true,
            }),
            bootSoleMat: new THREE.MeshLambertMaterial({
                color: 0x2b1b12,
                flatShading: true,
            }),
            wandShaftMat: new THREE.MeshStandardMaterial({
                color: 0x4c2482,
                metalness: 0.35,
                roughness: 0.36,
                emissive: 0x31145c,
                emissiveIntensity: 0.52,
                flatShading: true,
            }),
            wandTipMat: new THREE.MeshStandardMaterial({
                color: 0xf4dcff,
                emissive: 0xc072ff,
                emissiveIntensity: 1.4,
                roughness: 0.14,
                metalness: 0.2,
            }),
            sparklePointsMat: new THREE.PointsMaterial({
                size: 0.088,
                map: createMerlinSparkTexture(),
                vertexColors: true,
                transparent: true,
                opacity: 0.96,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            }),
        };
    }
    return cachedMerlinMaterials;
}

function createStylizedMaleHeadGeometry(): THREE.BufferGeometry {
    const geo = new THREE.BoxGeometry(0.304, 0.306, 0.290, 4, 4, 4);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        const y = pos.getY(i);
        let z = pos.getZ(i);

        const nx = x / 0.152;
        const ny = y / 0.153;
        const nz = z / 0.145;

        const cornerRound = 1.0 - 0.068 * (nx * nx * nz * nz);
        x *= cornerRound;
        z *= cornerRound;

        if (ny < -0.18) {
            const tJaw = (-0.18 - ny) / 0.82;
            x *= 1.0 - 0.25 * tJaw * tJaw;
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

function buildSpikyLockGeo(opts: {
    width: number;
    length: number;
    thickness: number;
    bendZ?: number;
    curveX?: number;
    tipWidth?: number;
}): THREE.BufferGeometry {
    const geo = new THREE.BoxGeometry(opts.width, opts.length, opts.thickness, 2, 6, 1);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const halfLen = opts.length * 0.5 || 0.001;
    const bendZ = opts.bendZ ?? 0;
    const curveX = opts.curveX ?? 0;
    const tipWidth = opts.tipWidth ?? 0.06;

    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        const y = pos.getY(i);
        let z = pos.getZ(i);

        const tY = THREE.MathUtils.clamp((halfLen - y) / opts.length, 0, 1);
        const wFac =
            tY < 0.18
                ? THREE.MathUtils.lerp(0.84, 1.06, tY / 0.18)
                : Math.max(tipWidth, THREE.MathUtils.lerp(1.06, tipWidth, Math.pow((tY - 0.18) / 0.82, 1.15)));
        const tFac = Math.max(0.20, 1.0 - tY * 0.74);

        x = x * wFac + curveX * tY * tY;
        z = z * tFac + bendZ * Math.pow(tY, 1.32);
        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

/**
 * Penutup dalam rambut belakang & samping dengan profil kotak membulat (rounded-box)
 * yang membungkus sudut belakang-samping kepala dengan jarak aman (~12mm di luar kepala,
 * tetap di dalam mahkota topi r = 0.214), sehingga tidak ada kulit kepala yang terlihat
 * dari sudut 3/4 belakang maupun samping.
 */
function buildMerlinInnerHairWrapGeo(): THREE.BufferGeometry {
    const thetaStart = Math.PI * 0.25;
    const thetaLength = Math.PI * 1.50;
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

        // Proyeksi lingkaran -> kotak membulat agar sudut belakang-samping kepala tertutup penuh
        const maxAxis = Math.max(Math.abs(ux), Math.abs(uz)) || 1;
        const bx = ux / maxAxis;
        const bz = uz / maxAxis;
        const cornerRound = 1.0 - 0.055 * (bx * bx * bz * bz);

        const jawTaper = tY > 0.52 ? 1.0 - 0.14 * Math.pow((tY - 0.52) / 0.48, 1.4) : 1.0;
        const halfW = 0.161 * jawTaper;
        const halfD = 0.154 * (uz < 0 ? 1.0 : jawTaper);

        y -= backness * 0.028 * tY;
        pos.setXYZ(i, bx * halfW * cornerRound, y, bz * halfD * cornerRound);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildMerlinBangsGeo(): THREE.BufferGeometry {
    const specs = [
        // Pengisi akar dahi atas di dalam pinggiran topi
        { w: 0.086, l: 0.052, t: 0.020, x: -0.084, y: 0.088, z: 0.144, rx: 0.03, ry: -0.22, rz: -0.08, bendZ: -0.006, curveX: -0.004, tipWidth: 0.44 },
        { w: 0.086, l: 0.052, t: 0.020, x: -0.028, y: 0.090, z: 0.148, rx: 0.03, ry: -0.06, rz: -0.04, bendZ: -0.006, curveX: -0.004, tipWidth: 0.44 },
        { w: 0.086, l: 0.052, t: 0.020, x: 0.028, y: 0.090, z: 0.148, rx: 0.03, ry: 0.06, rz: 0.04, bendZ: -0.006, curveX: 0.004, tipWidth: 0.44 },
        { w: 0.086, l: 0.052, t: 0.020, x: 0.084, y: 0.088, z: 0.144, rx: 0.03, ry: 0.22, rz: 0.08, bendZ: -0.006, curveX: 0.004, tipWidth: 0.44 },

        // Helai tengah tipis & panjang jatuh lembut di antara kedua alis
        { w: 0.046, l: 0.126, t: 0.020, x: 0.008, y: 0.042, z: 0.155, rx: 0.04, ry: 0.04, rz: 0.08, bendZ: -0.014, curveX: 0.012, tipWidth: 0.05 },
        { w: 0.038, l: 0.114, t: 0.018, x: -0.020, y: 0.048, z: 0.154, rx: 0.04, ry: -0.08, rz: -0.10, bendZ: -0.014, curveX: -0.010, tipWidth: 0.05 },

        // Helai menyamping halus tepat menyentuh garis alis kiri & kanan
        { w: 0.060, l: 0.104, t: 0.022, x: -0.054, y: 0.052, z: 0.152, rx: 0.04, ry: -0.18, rz: -0.20, bendZ: -0.014, curveX: -0.020, tipWidth: 0.06 },
        { w: 0.060, l: 0.104, t: 0.022, x: 0.056, y: 0.052, z: 0.152, rx: 0.04, ry: 0.18, rz: 0.20, bendZ: -0.014, curveX: 0.020, tipWidth: 0.06 },

        // Helai sudut luar alis
        { w: 0.068, l: 0.132, t: 0.024, x: -0.094, y: 0.038, z: 0.142, rx: 0.03, ry: -0.36, rz: -0.20, bendZ: -0.016, curveX: -0.020, tipWidth: 0.06 },
        { w: 0.068, l: 0.132, t: 0.024, x: 0.094, y: 0.038, z: 0.142, rx: 0.03, ry: 0.36, rz: 0.20, bendZ: -0.016, curveX: 0.020, tipWidth: 0.06 },

        // Penutup sudut pelipis + helai bingkai pipi
        { w: 0.082, l: 0.156, t: 0.026, x: -0.122, y: 0.030, z: 0.118, rx: 0.02, ry: -0.52, rz: -0.12, bendZ: -0.012, curveX: -0.010, tipWidth: 0.07 },
        { w: 0.082, l: 0.156, t: 0.026, x: 0.122, y: 0.030, z: 0.118, rx: 0.02, ry: 0.52, rz: 0.12, bendZ: -0.012, curveX: 0.010, tipWidth: 0.07 },
        { w: 0.084, l: 0.215, t: 0.026, x: -0.142, y: 0.002, z: 0.084, rx: 0.02, ry: -0.68, rz: -0.08, bendZ: 0.012, curveX: 0.016, tipWidth: 0.07 },
        { w: 0.084, l: 0.215, t: 0.026, x: 0.142, y: 0.002, z: 0.084, rx: 0.02, ry: 0.68, rz: 0.08, bendZ: 0.012, curveX: -0.016, tipWidth: 0.07 },
    ];

    return mergeParts(
        specs.map((s) => {
            const g = buildSpikyLockGeo({
                width: s.w,
                length: s.l,
                thickness: s.t,
                bendZ: s.bendZ,
                curveX: s.curveX,
                tipWidth: s.tipWidth,
            });
            g.rotateX(s.rx);
            g.rotateY(s.ry);
            g.rotateZ(s.rz);
            g.translate(s.x, s.y, s.z);
            return g;
        })
    );
}

/** Helai rambut samping layered/wolf-cut dengan duri jembatan sudut belakang-samping */
function buildMerlinSideSpikesGeo(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
        const cheekCover = buildSpikyLockGeo({
            width: 0.126,
            length: 0.24,
            thickness: 0.034,
            bendZ: -0.012,
            curveX: side * 0.034,
            tipWidth: 0.10,
        });
        cheekCover.rotateY(side * 0.92);
        cheekCover.rotateZ(side * 0.14);
        cheekCover.translate(side * 0.158, -0.018, 0.024);
        parts.push(cheekCover);

        const upperOut = buildSpikyLockGeo({
            width: 0.104,
            length: 0.20,
            thickness: 0.034,
            bendZ: -0.018,
            curveX: side * 0.114,
            tipWidth: 0.06,
        });
        upperOut.rotateY(side * 0.64);
        upperOut.rotateZ(side * 0.50);
        upperOut.translate(side * 0.160, 0.008, 0.014);
        parts.push(upperOut);

        const midOut = buildSpikyLockGeo({
            width: 0.110,
            length: 0.24,
            thickness: 0.038,
            bendZ: -0.030,
            curveX: side * 0.102,
            tipWidth: 0.07,
        });
        midOut.rotateX(0.10);
        midOut.rotateY(side * 0.88);
        midOut.rotateZ(side * 0.32);
        midOut.translate(side * 0.162, -0.042, -0.030);
        parts.push(midOut);

        // Helai jembatan di sudut samping-belakang (menutup penuh pertemuan sisi & tengkuk)
        const diagBridge = buildSpikyLockGeo({
            width: 0.118,
            length: 0.26,
            thickness: 0.040,
            bendZ: -0.056,
            curveX: side * 0.074,
            tipWidth: 0.07,
        });
        diagBridge.rotateX(0.16);
        diagBridge.rotateY(side * 1.06);
        diagBridge.rotateZ(side * 0.28);
        diagBridge.translate(side * 0.158, -0.048, -0.072);
        parts.push(diagBridge);

        const rearSide = buildSpikyLockGeo({
            width: 0.122,
            length: 0.27,
            thickness: 0.040,
            bendZ: -0.076,
            curveX: side * 0.048,
            tipWidth: 0.07,
        });
        rearSide.rotateX(0.22);
        rearSide.rotateY(side * 1.26);
        rearSide.rotateZ(side * 0.20);
        rearSide.translate(side * 0.140, -0.056, -0.104);
        parts.push(rearSide);
    }
    return mergeParts(parts);
}

function buildMerlinBackSpikesGeo(): THREE.BufferGeometry {
    const specs = [
        { x: -0.118, y: 0.012, z: -0.010, w: 0.114, l: 0.20, ry: -0.34, rz: -0.24, bendZ: -0.060 },
        { x: -0.042, y: 0.016, z: -0.020, w: 0.118, l: 0.21, ry: -0.12, rz: -0.08, bendZ: -0.064 },
        { x: 0.042, y: 0.016, z: -0.020, w: 0.118, l: 0.21, ry: 0.12, rz: 0.08, bendZ: -0.064 },
        { x: 0.118, y: 0.012, z: -0.010, w: 0.114, l: 0.20, ry: 0.34, rz: 0.24, bendZ: -0.060 },
        { x: -0.146, y: -0.068, z: -0.008, w: 0.114, l: 0.24, ry: -0.44, rz: -0.32, bendZ: -0.070 },
        { x: -0.074, y: -0.080, z: -0.022, w: 0.118, l: 0.26, ry: -0.20, rz: -0.14, bendZ: -0.076 },
        { x: 0.0, y: -0.086, z: -0.028, w: 0.126, l: 0.27, ry: 0.0, rz: 0.0, bendZ: -0.080 },
        { x: 0.074, y: -0.080, z: -0.022, w: 0.118, l: 0.26, ry: 0.20, rz: 0.14, bendZ: -0.076 },
        { x: 0.146, y: -0.068, z: -0.008, w: 0.114, l: 0.24, ry: 0.44, rz: 0.32, bendZ: -0.070 },
    ];

    return mergeParts(
        specs.map((s) => {
            const g = buildSpikyLockGeo({
                width: s.w,
                length: s.l,
                thickness: 0.040,
                bendZ: s.bendZ,
                curveX: s.x * 0.26,
                tipWidth: 0.08,
            });
            g.rotateX(0.22);
            g.rotateY(s.ry);
            g.rotateZ(s.rz);
            g.translate(s.x, s.y, s.z);
            return g;
        })
    );
}

function buildCurvedTopHatBrimGeo(): THREE.BufferGeometry {
    const geo = new THREE.CylinderGeometry(0.342, 0.352, 0.032, 16, 1);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        let y = pos.getY(i);
        const z = pos.getZ(i);
        const r = Math.hypot(x, z);
        if (r > 0.205) {
            const t = (r - 0.205) / 0.147;
            const sideCurl = Math.pow(Math.abs(x) / (r || 1), 2) * 0.024 * t;
            const frontDip = (z / (r || 1)) * -0.012 * t;
            y += sideCurl + frontDip;
        }
        pos.setXYZ(i, x, y, z * 1.07);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildHatFeatherGeo(scaleW = 1.0, scaleL = 1.0, sweepBack = 0.22): THREE.BufferGeometry {
    const len = 0.39 * scaleL;
    const geo = new THREE.BoxGeometry(0.104 * scaleW, len, 0.022, 3, 12, 1);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const halfLen = len * 0.5;

    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);

        const t = THREE.MathUtils.clamp((y + halfLen) / len, 0, 1);
        const widthProfile =
            t < 0.16
                ? THREE.MathUtils.lerp(0.28, 1.0, t / 0.16)
                : Math.max(0.06, Math.sin(Math.pow((t - 0.16) / 0.84, 0.82) * Math.PI * 0.88 + 0.12) * 1.18 * (1.0 - Math.pow(t, 2.3) * 0.86));

        x = x * widthProfile + Math.sin(t * Math.PI * 0.72) * 0.115 * scaleW;
        z = z * (1.0 - t * 0.55) - Math.pow(t, 1.55) * sweepBack;
        y = y - Math.pow(Math.max(0, t - 0.55) / 0.45, 2.0) * 0.105 * scaleL;

        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildMerlinCoatSkirtWrapGeo(): THREE.BufferGeometry {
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

        const rx = THREE.MathUtils.lerp(0.252, 0.322, Math.pow(tY, 0.92));
        const rz = THREE.MathUtils.lerp(0.172, 0.236, Math.pow(tY, 0.92));

        pos.setXYZ(i, Math.sin(ang) * rx, y, Math.cos(ang) * rz);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildMerlinShoulderCapeletGeo(): THREE.BufferGeometry {
    const gapHalf = 0.72;
    const thetaStart = gapHalf;
    const thetaLength = Math.PI * 2 - gapHalf * 2;
    const height = 0.26;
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
        const rx = THREE.MathUtils.lerp(0.178, 0.388, curve);
        const rz = THREE.MathUtils.lerp(0.156, 0.280, curve);

        const frontSweep = frontness * tY * 0.036;
        y -= (0.046 * backness + 0.028 * sideness) * tY;
        pos.setXYZ(i, Math.sin(ang) * rx, y, Math.cos(ang) * rz - frontSweep);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function buildMerlinBackCloakGeo(): THREE.BufferGeometry {
    const height = 1.24;
    const geo = new THREE.PlaneGeometry(0.56, height, 8, 8);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);

        y -= height * 0.5;
        const tY = THREE.MathUtils.clamp(-y / height, 0, 1);

        const widthScale = THREE.MathUtils.lerp(1.0, 1.90, Math.pow(tY, 0.90));
        x *= widthScale;

        const halfW = 0.28 * widthScale || 1;
        const nx = x / halfW;
        const cupZ = -0.125 * (1.0 - nx * nx * 1.25) * (0.45 + 0.55 * tY);
        const slopeBack = -0.105 * tY;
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

function getMerlinGeometries(): MerlinGeometryPalette {
    if (!cachedMerlinGeometries) {
        const hairCrownGeo = new THREE.SphereGeometry(0.166, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42);
        hairCrownGeo.scale(1.00, 0.68, 0.94);

        const coatLeftPanelGeo = new THREE.BoxGeometry(0.134, 0.485, 0.278);
        coatLeftPanelGeo.translate(0.138, 0, 0.008);
        const coatRightPanelGeo = new THREE.BoxGeometry(0.134, 0.485, 0.278);
        coatRightPanelGeo.translate(-0.138, 0, 0.008);
        const coatBackPanelGeo = new THREE.BoxGeometry(0.39, 0.485, 0.072);
        coatBackPanelGeo.translate(0, 0, -0.098);

        const vPointParts: THREE.BufferGeometry[] = [];
        for (const side of [-1, 1]) {
            const tab = new THREE.BoxGeometry(0.068, 0.058, 0.022);
            tab.rotateZ(-side * 0.34);
            tab.translate(side * 0.034, -0.244, 0.124);
            vPointParts.push(tab);
        }
        const vestVPointGeo = mergeParts(vPointParts);

        const lapelParts: THREE.BufferGeometry[] = [];
        const lapelGoldParts: THREE.BufferGeometry[] = [];
        for (const side of [-1, 1]) {
            const lp = new THREE.BoxGeometry(0.038, 0.46, 0.024);
            lp.rotateZ(side * 0.06);
            lp.translate(side * 0.086, 0.0, 0.146);
            lapelParts.push(lp);

            const trim = new THREE.BoxGeometry(0.011, 0.45, 0.014);
            trim.rotateZ(side * 0.06);
            trim.translate(side * 0.069, 0.002, 0.155);
            lapelGoldParts.push(trim);
        }
        const coatLapelsGeo = mergeParts(lapelParts);
        const coatLapelGoldTrimGeo = mergeParts(lapelGoldParts);

        const btnParts: THREE.BufferGeometry[] = [];
        for (const rowY of [0.10, 0.018, -0.064, -0.146]) {
            for (const side of [-1, 1]) {
                const b = new THREE.BoxGeometry(0.024, 0.024, 0.020);
                b.translate(side * 0.118, rowY, 0.154);
                btnParts.push(b);
            }
        }
        const coatButtonsGeo = mergeParts(btnParts);

        const hemEdgeParts: THREE.BufferGeometry[] = [];
        for (const side of [-1, 1]) {
            const edge = new THREE.BoxGeometry(0.028, 0.555, 0.032);
            edge.rotateZ(side * 0.09);
            edge.rotateX(-0.08);
            edge.translate(side * 0.124, -0.475, 0.184);
            hemEdgeParts.push(edge);
        }
        const coatFrontHemEdgesGeo = mergeParts(hemEdgeParts);

        const buildCuffDiamonds = (side: 1 | -1) => {
            const parts: THREE.BufferGeometry[] = [];
            for (const dy of [-0.140, -0.184]) {
                const d = new THREE.OctahedronGeometry(0.019, 0);
                d.scale(0.45, 1.30, 1.0);
                d.translate(side * 0.084, dy, 0.0);
                parts.push(d);
            }
            return mergeParts(parts);
        };

        cachedMerlinGeometries = {
            headGeo: createStylizedMaleHeadGeometry(),
            neckGeo: new THREE.CylinderGeometry(0.068, 0.084, 0.13, 10),
            hairCrownGeo,
            hairInnerWrapGeo: buildMerlinInnerHairWrapGeo(),
            hairBangsGeo: buildMerlinBangsGeo(),
            hairSideSpikesGeo: buildMerlinSideSpikesGeo(),
            hairBackSpikesGeo: buildMerlinBackSpikesGeo(),
            hatCrownGeo: new THREE.CylinderGeometry(0.244, 0.214, 0.34, 12),
            hatBandGeo: new THREE.CylinderGeometry(0.226, 0.217, 0.074, 12),
            hatBrimGeo: buildCurvedTopHatBrimGeo(),
            hatFeatherMainGeo: buildHatFeatherGeo(1.22, 1.08, 0.22),
            hatFeatherSubGeo: buildHatFeatherGeo(0.88, 0.84, 0.18),
            scarfCollarGeo: new THREE.CylinderGeometry(0.165, 0.205, 0.105, 12),
            scarfMainRingGeo: new THREE.TorusGeometry(0.148, 0.050, 8, 16),
            scarfLowerFoldGeo: new THREE.TorusGeometry(0.164, 0.045, 8, 16),
            torsoVestGeo: new THREE.BoxGeometry(0.38, 0.48, 0.255),
            vestVPointGeo,
            pelvisPantsGeo: new THREE.BoxGeometry(0.37, 0.16, 0.22),
            coatLeftPanelGeo,
            coatRightPanelGeo,
            coatBackPanelGeo,
            coatLapelsGeo,
            coatLapelGoldTrimGeo,
            coatButtonsGeo,
            coatSkirtWrapGeo: buildMerlinCoatSkirtWrapGeo(),
            coatFrontHemEdgesGeo,
            capeShoulderGeo: buildMerlinShoulderCapeletGeo(),
            capeBackCloakGeo: buildMerlinBackCloakGeo(),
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
                radiusMid: 0.084,
                radiusBot: 0.090,
                midFraction: 0.55,
                segments: 8,
            }),
            cuffGoldDiamondLeftGeo: buildCuffDiamonds(1),
            cuffGoldDiamondRightGeo: buildCuffDiamonds(-1),
            gloveHandGeo: new THREE.BoxGeometry(0.096, 0.096, 0.096),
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
            bootCuffGeo: new THREE.CylinderGeometry(0.116, 0.108, 0.074, 8),
            bootFootGeo: buildSleekBootFootGeo(),
            bootSoleGeo: new THREE.BoxGeometry(0.194, 0.054, 0.330),
        };
    }
    return cachedMerlinGeometries;
}

function buildMerlinSignatureWand(mats: MerlinMaterialPalette): {
    root: THREE.Group;
    sparkles: THREE.Points;
} {
    const root = new THREE.Group();
    root.name = 'SkinSignatureWeapon_merlin_staff';

    const wandPoseGroup = new THREE.Group();
    wandPoseGroup.name = 'MerlinWandDiagonalPivot';
    wandPoseGroup.rotation.set(0.95, 0.0, 0.58);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.020, 0.44, 8), mats.wandShaftMat);
    shaft.position.y = 0.19;

    const gripRing = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.028, 8), mats.brassGoldMat);
    gripRing.position.y = 0.025;

    const tipCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.030, 8), mats.brassGoldMat);
    tipCollar.position.y = 0.40;

    const tipCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), mats.wandTipMat);
    tipCrystal.scale.set(0.95, 1.25, 0.95);
    tipCrystal.position.y = 0.435;
    tipCrystal.userData.spinSpeed = 2.4;
    tipCrystal.userData.pulseEmissive = true;
    tipCrystal.userData.baseEmissive = 1.4;

    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.021, 0), mats.brassGoldMat);
    pommel.position.y = -0.04;

    const sparkles = buildMerlinWandSparkles(mats);

    wandPoseGroup.add(shaft, gripRing, tipCollar, tipCrystal, pommel, sparkles);
    root.add(wandPoseGroup);
    disableMeshShadows(root);
    return { root, sparkles };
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
        const radius = 0.055 + (i % 4) * 0.042;
        const bx = Math.cos(angle) * radius;
        const by = 0.42 + ((i % 5) - 2) * 0.050;
        const bz = Math.sin(angle) * radius;

        positions[i * 3 + 0] = bx;
        positions[i * 3 + 1] = by;
        positions[i * 3 + 2] = bz;

        baseOffsets[i * 4 + 0] = bx;
        baseOffsets[i * 4 + 1] = by;
        baseOffsets[i * 4 + 2] = bz;
        baseOffsets[i * 4 + 3] = i * 0.62;

        const col = i % 3 === 0 ? gold : i % 3 === 1 ? violet : starWhite;
        colors[i * 3 + 0] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;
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

export function buildMerlinDetailedSkinModel(tier: number = 1): PlayerMeshObjects {
    const group = new THREE.Group();
    group.name = 'MerlinSkinRoot';
    const charClass: CharacterClass = 'mage';
    const mats = getMerlinMaterials();
    const geos = getMerlinGeometries();

    // 1. Torso Rompi Wajik V-Cut + Mantel Zaitun Berlis Emas + Rok Mantel Melingkar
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

    const vestVPoint = new THREE.Mesh(geos.vestVPointGeo, mats.vestSolidMat);
    const pelvisPants = new THREE.Mesh(geos.pelvisPantsGeo, mats.pantsPlaidMat);
    pelvisPants.position.set(0, -0.28, 0);
    body.add(vestVPoint, pelvisPants);

    const coatLeft = new THREE.Mesh(geos.coatLeftPanelGeo, mats.coatOliveMat);
    const coatRight = new THREE.Mesh(geos.coatRightPanelGeo, mats.coatOliveMat);
    const coatBack = new THREE.Mesh(geos.coatBackPanelGeo, mats.coatOliveMat);
    const coatLapels = new THREE.Mesh(geos.coatLapelsGeo, mats.coatOliveTrimMat);
    const coatLapelGoldTrim = new THREE.Mesh(geos.coatLapelGoldTrimGeo, mats.brassGoldMat);
    const coatButtons = new THREE.Mesh(geos.coatButtonsGeo, mats.brassGoldMat);
    coatLeft.castShadow = true;
    coatRight.castShadow = true;
    body.add(coatLeft, coatRight, coatBack, coatLapels, coatLapelGoldTrim, coatButtons);

    const coatSkirtWrap = new THREE.Mesh(geos.coatSkirtWrapGeo, mats.coatSkirtMat);
    coatSkirtWrap.position.set(0, -0.48, 0);
    coatSkirtWrap.castShadow = true;
    const coatFrontEdges = new THREE.Mesh(geos.coatFrontHemEdgesGeo, mats.coatOliveTrimMat);
    body.add(coatSkirtWrap, coatFrontEdges);

    const capeShoulder = new THREE.Mesh(geos.capeShoulderGeo, mats.capeShoulderMat);
    capeShoulder.position.set(0, 0.168, -0.008);
    capeShoulder.castShadow = true;

    const scarfCollar = new THREE.Mesh(geos.scarfCollarGeo, mats.scarfMat);
    scarfCollar.position.set(0, 0.228, 0.004);
    const scarfLowerFold = new THREE.Mesh(geos.scarfLowerFoldGeo, mats.scarfMat);
    scarfLowerFold.rotation.x = Math.PI * 0.5;
    scarfLowerFold.position.set(0, 0.222, 0.010);
    scarfLowerFold.scale.set(1.08, 0.96, 1.0);
    const scarfMainRing = new THREE.Mesh(geos.scarfMainRingGeo, mats.scarfMat);
    scarfMainRing.rotation.x = Math.PI * 0.5;
    scarfMainRing.position.set(0, 0.256, 0.008);
    scarfMainRing.scale.set(1.04, 0.96, 0.94);

    body.add(capeShoulder, scarfCollar, scarfLowerFold, scarfMainRing);

    // 2. Jubah Panjang Belakang Cokelat Bermotif Zigzag Emas-Merah
    const cape = new THREE.Mesh(geos.capeBackCloakGeo, mats.capeBackMat);
    cape.name = 'MerlinCloak';
    cape.position.set(0, 1.48, -0.095);
    cape.rotation.x = 0.02;
    cape.castShadow = true;
    group.add(cape);

    // 3. Head Group
    const headGroup = new THREE.Group();
    headGroup.name = 'MerlinHeadGroup';
    headGroup.position.set(0, 1.745, 0);
    headGroup.userData.basePos = new THREE.Vector3(0, 1.745, 0);
    headGroup.userData.defaultPos = headGroup.userData.basePos.clone();

    const headMesh = new THREE.Mesh(geos.headGeo, mats.headSlotMaterials);
    headMesh.name = 'MerlinHead';
    disableMeshShadows(headMesh);
    headGroup.add(headMesh);

    const neckMesh = new THREE.Mesh(geos.neckGeo, mats.skinMat);
    neckMesh.position.set(0, -0.155, 0);
    disableMeshShadows(neckMesh);
    headGroup.add(neckMesh);

    const hairCrown = new THREE.Mesh(geos.hairCrownGeo, mats.hairSoftMat);
    hairCrown.position.set(0, 0.082, -0.006);
    const hairInnerWrap = new THREE.Mesh(geos.hairInnerWrapGeo, mats.hairInnerMat);
    hairInnerWrap.position.set(0, -0.024, -0.004);
    const hairBangs = new THREE.Mesh(geos.hairBangsGeo, mats.hairSoftMat);
    const hairSideSpikes = new THREE.Mesh(geos.hairSideSpikesGeo, mats.hairMainMat);
    disableMeshShadows(hairCrown);
    disableMeshShadows(hairInnerWrap);
    disableMeshShadows(hairBangs);
    disableMeshShadows(hairSideSpikes);
    headGroup.add(hairCrown, hairInnerWrap, hairBangs, hairSideSpikes);

    const hairGroup = new THREE.Group();
    hairGroup.name = 'MerlinBackHair';
    hairGroup.position.set(0, 0.005, -0.118);
    const hairBack = new THREE.Mesh(geos.hairBackSpikesGeo, mats.hairMainMat);
    disableMeshShadows(hairBack);
    hairGroup.add(hairBack);
    headGroup.add(hairGroup);

    const hatGroup = new THREE.Group();
    hatGroup.name = 'MerlinTopHat';
    hatGroup.position.set(0, 0.098, -0.006);
    hatGroup.rotation.set(-0.02, 0, 0);

    const hatBrim = new THREE.Mesh(geos.hatBrimGeo, mats.hatBrimMat);
    const hatCrown = new THREE.Mesh(geos.hatCrownGeo, mats.hatCrownMat);
    hatCrown.position.y = 0.176;

    const hatBand = new THREE.Mesh(geos.hatBandGeo, mats.hatBandMat);
    hatBand.position.y = 0.048;

    const featherMain = new THREE.Mesh(geos.hatFeatherMainGeo, mats.featherMat);
    featherMain.position.set(0.228, 0.218, -0.002);
    featherMain.rotation.set(-0.15, 0.14, -0.38);

    const featherSub = new THREE.Mesh(geos.hatFeatherSubGeo, mats.featherAccentMat);
    featherSub.position.set(0.214, 0.170, -0.036);
    featherSub.rotation.set(-0.30, 0.20, -0.48);

    hatGroup.add(hatBrim, hatCrown, hatBand, featherMain, featherSub);
    disableMeshShadows(hatGroup);
    headGroup.add(hatGroup);

    group.add(headGroup);

    // 4. Lengan Mantel Zaitun + Tutup Bahu Cokelat Bebas Clipping + Sarung Tangan Putih
    const buildMerlinArm = (isLeft: boolean) => {
        const sign = isLeft ? 1 : -1;
        const armX = 0.258 * sign;
        const arm = new THREE.Group();
        arm.name = isLeft ? 'MerlinLeftArm' : 'MerlinRightArm';
        arm.position.set(armX, 1.440, 0.004);
        arm.rotation.z = isLeft ? 0.11 : -0.18;
        arm.rotation.x = isLeft ? 0.0 : -0.12;
        arm.userData.basePos = new THREE.Vector3(armX, 1.440, 0.004);
        arm.userData.defaultPos = arm.userData.basePos.clone();

        const shoulderCap = new THREE.Mesh(geos.shoulderCapGeo, mats.capeShoulderMat);
        shoulderCap.position.set(-0.012 * sign, -0.002, 0);
        const armCapeCap = new THREE.Mesh(geos.armCapeCapGeo, mats.capeShoulderMat);
        armCapeCap.castShadow = true;
        const upperSleeve = new THREE.Mesh(geos.armUpperGeo, mats.coatOliveMat);
        upperSleeve.castShadow = true;
        arm.add(shoulderCap, armCapeCap, upperSleeve);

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

    // 5. Kaki Celana Kotak-Kotak & Sepatu Bot Cokelat Kokoh (alas tepat di y = 0.000)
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