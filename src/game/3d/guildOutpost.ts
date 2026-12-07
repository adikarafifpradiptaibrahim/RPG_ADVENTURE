import * as THREE from 'three';

export interface GuildOutpostSite {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  npcHead: THREE.Object3D;
  root: THREE.Group;
}

/**
 * Low-poly Wooden Guild Bounty Board + Receptionist Elena built with shared Lambert materials (0 PointLight).
 */
export class GuildOutpostSystem {
  private readonly parentGroup: THREE.Group;
  private readonly rootGroup: THREE.Group;
  private readonly sites: GuildOutpostSite[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.MeshLambertMaterial[] = [];

  private readonly unitBox: THREE.BoxGeometry;

  constructor(
    parentGroup: THREE.Group,
    getTerrainHeight: (x: number, z: number) => number,
    private readonly onOpenGuildModal: () => void
  ) {
    this.parentGroup = parentGroup;
    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'AdventurerGuildOutposts';
    this.parentGroup.add(this.rootGroup);

    this.unitBox = new THREE.BoxGeometry(1, 1, 1);
    this.geometries.push(this.unitBox);

    const matMap = new Map<string, THREE.MeshLambertMaterial>();
    const mat = (hex: number, emissive = 0, emissiveInt = 0): THREE.MeshLambertMaterial => {
      const k = `${hex}_${emissive}_${emissiveInt}`;
      let m = matMap.get(k);
      if (!m) {
        m = new THREE.MeshLambertMaterial({ color: hex, emissive, emissiveIntensity: emissiveInt, flatShading: true });
        matMap.set(k, m);
        this.materials.push(m);
      }
      return m;
    };

    const box = (sx: number, sy: number, sz: number, hex: number, px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, em = 0, emI = 0) => {
      const m = new THREE.Mesh(this.unitBox, mat(hex, em, emI));
      m.scale.set(sx, sy, sz);
      m.position.set(px, py, pz);
      if (rx || ry || rz) m.rotation.set(rx, ry, rz);
      m.castShadow = false;
      m.receiveShadow = false;
      return m;
    };

    const specs = [
      { id: 'guild_sanctuary', label: 'Resepsionis Guild Elena & Papan Misi (Sanctuary)', x: 9.5, z: -59.5, rotY: 0.45 },
      { id: 'guild_astraea', label: 'Papan Misi Guild Cabang Astraea', x: 560.0, z: -444.0, rotY: 0.0 },
    ];

    specs.forEach((sp) => {
      const y = getTerrainHeight(sp.x, sp.z);
      const root = new THREE.Group();
      root.position.set(sp.x, y, sp.z);
      root.rotation.y = sp.rotY;

      // Wooden Adventurer's Guild Bounty Board with roof canopy
      root.add(box(0.22, 2.55, 0.22, 0x5c3a21, -1.25, 1.27, -0.45));
      root.add(box(0.22, 2.55, 0.22, 0x5c3a21, 1.25, 1.27, -0.45));
      root.add(box(2.35, 1.38, 0.14, 0x854d0e, 0, 1.55, -0.45));
      // Angled timber roof awning
      root.add(box(2.85, 0.14, 0.95, 0x991b1b, 0, 2.58, -0.45, 0.22, 0, 0));
      // Golden Guild Emblem Shield crest
      root.add(box(0.42, 0.44, 0.18, 0xfbbf24, 0, 2.15, -0.35, 0, 0, 0, 0xf59e0b, 0.25));
      // 4 Pinned Bounty Parchments on board
      root.add(box(0.45, 0.56, 0.06, 0xfef3c7, -0.68, 1.68, -0.36, 0, 0, 0.06));
      root.add(box(0.45, 0.56, 0.06, 0xfef3c7, 0.0, 1.50, -0.36, 0, 0, -0.04));
      root.add(box(0.45, 0.56, 0.06, 0xfde68a, 0.68, 1.66, -0.36, 0, 0, 0.05));
      root.add(box(0.38, 0.44, 0.06, 0xfca5a5, -0.58, 1.16, -0.36, 0, 0, -0.05)); // Urgent red boss poster!
      // Glowing lantern crystal at post top (no PointLight)
      root.add(box(0.20, 0.24, 0.20, 0xfde047, -1.25, 2.68, -0.45, 0, 0, 0, 0xfbbf24, 0.75));

      // Guild Receptionist NPC (Elena) standing smartly beside board
      const npc = new THREE.Group();
      npc.position.set(1.55, 0, 0.28);
      npc.rotation.y = -0.25;
      npc.add(box(0.46, 0.68, 0.26, 0x0f766e, 0, 1.02, 0)); // emerald guild tunic
      npc.add(box(0.48, 0.36, 0.30, 0x1e293b, 0, 0.52, 0)); // skirt/trousers
      npc.add(box(0.16, 0.52, 0.16, 0x1e293b, -0.14, 0.26, 0));
      npc.add(box(0.16, 0.52, 0.16, 0x1e293b, 0.14, 0.26, 0));
      npc.add(box(0.14, 0.50, 0.14, 0x14b8a6, -0.32, 0.98, 0));
      npc.add(box(0.14, 0.50, 0.14, 0x14b8a6, 0.32, 0.98, 0));
      // Holding guild clipboard scroll
      npc.add(box(0.24, 0.30, 0.06, 0xfef3c7, -0.32, 0.85, 0.16, -0.35, 0.2, 0));

      const head = new THREE.Group();
      head.position.set(0, 1.54, 0);
      head.add(box(0.36, 0.38, 0.34, 0xfde2c8, 0, 0, 0));
      head.add(box(0.40, 0.36, 0.38, 0x78350f, 0, 0.08, -0.05)); // brunette hair
      head.add(box(0.42, 0.12, 0.42, 0x0f766e, 0, 0.22, -0.02)); // guild beret
      head.add(box(0.05, 0.05, 0.05, 0x0f172a, -0.10, 0.01, 0.18));
      head.add(box(0.05, 0.05, 0.05, 0x0f172a, 0.10, 0.01, 0.18));
      npc.add(head);
      root.add(npc);

      this.rootGroup.add(root);
      this.sites.push({ id: sp.id, label: sp.label, x: sp.x, y, z: sp.z, rotY: sp.rotY, npcHead: head, root });
    });
  }

  public getNearestInteractable(playerPos: THREE.Vector3, isInInterior: boolean, isSailing: boolean): { prompt: string; action: () => void } | null {
    if (isInInterior || isSailing) return null;
    for (let i = 0; i < this.sites.length; i++) {
      const s = this.sites[i];
      if (Math.hypot(playerPos.x - s.x, playerPos.z - s.z) <= 4.2) {
        return {
          prompt: '[E] / [F] Buka Adventurer\'s Guild & Papan Misi (Elena)',
          action: () => this.onOpenGuildModal(),
        };
      }
    }
    return null;
  }

  public update(elapsedTime: number, playerPos: THREE.Vector3, isInInterior: boolean): void {
    for (let i = 0; i < this.sites.length; i++) {
      const s = this.sites[i];
      if (isInInterior) {
        s.root.visible = false;
        continue;
      }
      const dSq = (playerPos.x - s.x) ** 2 + (playerPos.z - s.z) ** 2;
      s.root.visible = dSq < 140 * 140;
      if (s.root.visible) {
        s.npcHead.rotation.y = Math.sin(elapsedTime * 1.5 + i) * 0.18;
      }
    }
  }

  public getMapMarkers() {
    return this.sites.map((s) => ({
      id: s.id,
      title: s.label,
      type: 'npc' as const,
      x: s.x,
      z: s.z,
      icon: '📜',
      description: 'Adventurer\'s Guild: Papan Kontrak Buruan & Rank Petualang',
    }));
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.parentGroup.remove(this.rootGroup);
  }
}
