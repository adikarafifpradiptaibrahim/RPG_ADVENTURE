import * as THREE from 'three';
import { Quest } from '../../types/game';
import { getSideQuestsForNpc, QUEST_REGISTRY } from '../data/questRegistry';
import { NpcArchetype, NpcIndicatorKind, NpcRig, setNpcIndicatorState } from './npcModels';
import { getSolidGroundHeight } from './walkableSurfaceSystem';
import { InteriorRoom } from './interiorSystem';
import type { WorldNPC } from './world';

const MAX_VISIBLE_DIST_SQ = 95 * 95; // Hide NPC meshes beyond 95 units
const MAX_ANIM_DIST_SQ = 65 * 65; // Stop NPC bone animation updates beyond 65 units
const MAX_SHADOW_DIST_SQ = 32 * 32; // Only cast NPC shadows within near distance
const MAX_VFX_DIST_SQ = 55 * 55;
const MAX_PATROL_DIST_SQ = 95 * 95;

interface SparkParticle {
  mesh: THREE.Mesh;
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
}

interface SteamParticle {
  mesh: THREE.Mesh;
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vz: number;
}

interface PracticeBolt {
  mesh: THREE.Mesh;
  active: boolean;
  t: number;
  duration: number;
  start: THREE.Vector3;
  end: THREE.Vector3;
}

export class NpcRuntimeController {
  private exteriorGroup: THREE.Group;
  private vfxGroup = new THREE.Group();
  private exteriorNpcs: WorldNPC[];
  private activeConversationNpcId: string | null = null;
  private conversationTargetRotY = 0;
  private conversationHoldTimer = 0;

  // Lightweight object pools for smithing sparks, cooking steam, & mage spell practice
  private sparks: SparkParticle[] = [];
  private steams: SteamParticle[] = [];
  private bolts: PracticeBolt[] = [];

  private workTimers = new Map<string, number>();
  private patrolIndices = new Map<string, number>();
  private patrolPauseTimers = new Map<string, number>();
  private patrolSpeedFactor = 1.0;

  constructor(exteriorGroup: THREE.Group, exteriorNpcs: WorldNPC[]) {
    this.exteriorGroup = exteriorGroup;
    this.exteriorNpcs = exteriorNpcs;
    this.vfxGroup.name = 'NpcWorkVfxPool';
    this.exteriorGroup.add(this.vfxGroup);
    this.initPools();
  }

  private initPools(): void {
    const sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(sparkGeo, sparkMat);
      m.visible = false;
      this.vfxGroup.add(m);
      this.sparks.push({ mesh: m, active: false, life: 0, maxLife: 0.45, vx: 0, vy: 0, vz: 0 });
    }

    const steamGeo = new THREE.SphereGeometry(0.18, 6, 5);
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(steamGeo, steamMat);
      m.visible = false;
      this.vfxGroup.add(m);
      this.steams.push({ mesh: m, active: false, life: 0, maxLife: 1.35, vx: 0, vz: 0 });
    }

    const boltGeo = new THREE.OctahedronGeometry(0.16, 0);
    const boltMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(boltGeo, boltMat);
      m.visible = false;
      this.vfxGroup.add(m);
      this.bolts.push({
        mesh: m,
        active: false,
        t: 0,
        duration: 0.55,
        start: new THREE.Vector3(),
        end: new THREE.Vector3(),
      });
    }
  }

  private spawnAnvilSparks(x: number, y: number, z: number): void {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < 3; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.38 + Math.random() * 0.2;
      p.vx = (Math.random() - 0.5) * 3.0;
      p.vy = 2.0 + Math.random() * 2.2;
      p.vz = (Math.random() - 0.5) * 3.0;
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(1);
      p.mesh.visible = true;
      spawned++;
    }
  }

  private spawnCookingSteam(x: number, y: number, z: number): void {
    for (let i = 0; i < this.steams.length; i++) {
      const s = this.steams[i];
      if (s.active) continue;
      s.active = true;
      s.life = 0;
      s.maxLife = 1.2 + Math.random() * 0.4;
      s.vx = (Math.random() - 0.5) * 0.25;
      s.vz = (Math.random() - 0.5) * 0.25;
      s.mesh.position.set(x + (Math.random() - 0.5) * 0.25, y, z + (Math.random() - 0.5) * 0.25);
      s.mesh.scale.setScalar(0.5);
      s.mesh.visible = true;
      break;
    }
  }

  private spawnPracticeBolt(sx: number, sy: number, sz: number, tx: number, ty: number, tz: number): void {
    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i];
      if (b.active) continue;
      b.active = true;
      b.t = 0;
      b.duration = 0.48;
      b.start.set(sx, sy, sz);
      b.end.set(tx, ty, tz);
      b.mesh.position.copy(b.start);
      b.mesh.scale.setScalar(1);
      b.mesh.visible = true;
      break;
    }
  }

  private updatePools(delta: number): void {
    for (let i = 0; i < this.sparks.length; i++) {
      const p = this.sparks[i];
      if (!p.active) continue;
      p.life += delta;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 9.5 * delta;
      p.mesh.position.x += p.vx * delta;
      p.mesh.position.y += p.vy * delta;
      p.mesh.position.z += p.vz * delta;
      p.mesh.scale.setScalar(Math.max(0.1, 1 - p.life / p.maxLife));
    }

    for (let i = 0; i < this.steams.length; i++) {
      const s = this.steams[i];
      if (!s.active) continue;
      s.life += delta;
      if (s.life >= s.maxLife) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const prog = s.life / s.maxLife;
      s.mesh.position.x += s.vx * delta;
      s.mesh.position.y += 0.95 * delta;
      s.mesh.position.z += s.vz * delta;
      s.mesh.scale.setScalar(0.55 + prog * 1.45);
    }

    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i];
      if (!b.active) continue;
      b.t += delta;
      const frac = b.t / b.duration;
      if (frac >= 1) {
        b.active = false;
        b.mesh.visible = false;
        continue;
      }
      b.mesh.position.lerpVectors(b.start, b.end, frac);
      b.mesh.position.y += Math.sin(frac * Math.PI) * 0.45;
      b.mesh.rotation.y += delta * 12;
    }
  }

  public notifyInteractionStart(npcId: string, npcGroup: THREE.Object3D, playerPos: THREE.Vector3): void {
    this.activeConversationNpcId = npcId;
    this.conversationHoldTimer = 15.0;
    this.conversationTargetRotY = Math.atan2(
      playerPos.x - npcGroup.position.x,
      playerPos.z - npcGroup.position.z
    );
  }

  public notifyInteractionEnd(): void {
    this.activeConversationNpcId = null;
    this.conversationHoldTimer = 0;
  }

  /** Updates overhead markers (`!`, `?`, `💬`, `🪙`, or hidden for ambient) across exterior & interior NPCs */
  public syncQuestIndicators(quests: Quest[], playerLevel: number, interiorRooms?: Iterable<InteriorRoom>): void {
    const applyForNpc = (npc: {
      id: string;
      interactable?: boolean;
      shopType?: string;
      questIds?: string[];
      group: THREE.Group;
    }) => {
      if (npc.interactable === false) {
        setNpcIndicatorState(npc.group, 'none');
        return;
      }
      const state = this.computeIndicatorKind(npc.id, quests, playerLevel, npc.shopType, npc.questIds);
      setNpcIndicatorState(npc.group, state);
    };

    for (let i = 0; i < this.exteriorNpcs.length; i++) {
      applyForNpc(this.exteriorNpcs[i]);
    }
    if (interiorRooms) {
      for (const room of interiorRooms) {
        for (let j = 0; j < room.npcs.length; j++) {
          applyForNpc(room.npcs[j]);
        }
      }
    }
  }

  private computeIndicatorKind(
    npcId: string,
    quests: Quest[],
    playerLevel: number,
    shopType?: string,
    explicitQuestIds?: string[]
  ): NpcIndicatorKind {
    // 1. Check Ready to Claim ('?') on any quest whose giver/turnIn matches this NPC
    for (let i = 0; i < quests.length; i++) {
      const q = quests[i];
      if (!q.completed || q.claimed) continue;
      const matchesNpc =
        q.turnInNpcId === npcId ||
        q.giverNpcId === npcId ||
        (explicitQuestIds ? explicitQuestIds.includes(q.id) : false);
      if (matchesNpc) return 'quest_ready';
    }

    // 2. Check Side Quests available for this NPC ('!')
    const sideDefs = getSideQuestsForNpc(npcId);
    for (let i = 0; i < sideDefs.length; i++) {
      const def = sideDefs[i];
      const existing = quests.find((q) => q.id === def.id);
      if (!existing && playerLevel >= def.requiredLevel) {
        return 'quest_avail';
      }
      if (existing && !existing.completed) {
        return 'quest_avail';
      }
    }

    // 3. Check Main / Story Quest anchored to this NPC
    if (explicitQuestIds) {
      for (let i = 0; i < explicitQuestIds.length; i++) {
        const qId = explicitQuestIds[i];
        const q = quests.find((item) => item.id === qId);
        const def = QUEST_REGISTRY[qId];
        if (q && !q.completed && (!def || playerLevel >= def.requiredLevel)) {
          return 'quest_avail';
        }
      }
    }

    // 4. Merchant / Blacksmith Service ('🪙')
    if (shopType) return 'trader';

    // 5. Lore / Conversation NPC ('💬')
    return 'dialogue';
  }

  public update(
    delta: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    activeRoom: InteriorRoom | null,
    isNightRoutine: boolean,
    shadowsEnabled = false
  ): void {
    const dt = Math.min(delta, 0.05);
    if (this.conversationHoldTimer > 0) {
      this.conversationHoldTimer = Math.max(0, this.conversationHoldTimer - dt);
      if (this.conversationHoldTimer === 0) {
        this.activeConversationNpcId = null;
      }
    }

    // When inside an interior room, skip exterior AI/VFX completely and only animate active room NPCs
    if (activeRoom) {
      this.vfxGroup.visible = false;
      for (let i = 0; i < activeRoom.npcs.length; i++) {
        const inpc = activeRoom.npcs[i];
        this.animateNpcRig(
          inpc.id,
          inpc.group,
          inpc.archetype || 'villager',
          inpc.workActivity || 'none',
          inpc.workTarget,
          false,
          isNightRoutine,
          dt,
          elapsed,
          i,
          false
        );
      }
      return;
    }

    this.vfxGroup.visible = true;
    this.updatePools(dt);

    const px = playerPos.x;
    const pz = playerPos.z;

    for (let i = 0; i < this.exteriorNpcs.length; i++) {
      const npc = this.exteriorNpcs[i];
      if (!npc.group) continue;

      const nx = npc.group.position.x;
      const nz = npc.group.position.z;
      const dx = nx - px;
      const dz = nz - pz;
      const distSq = dx * dx + dz * dz;

      // Distance culling: hide NPC mesh completely beyond 95 units
      const isVisible = distSq <= MAX_VISIBLE_DIST_SQ;
      if (npc.group.visible !== isVisible) {
        npc.group.visible = isVisible;
      }
      if (!isVisible || distSq > MAX_PATROL_DIST_SQ) {
        continue;
      }

      // Near-only shadow casting (castShadow = false for NPCs beyond 32 units)
      const wantCastShadow = shadowsEnabled && distSq <= MAX_SHADOW_DIST_SQ;
      if (npc.group.userData._npcCastShadow !== wantCastShadow) {
        npc.group.userData._npcCastShadow = wantCastShadow;
        npc.group.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            (c as THREE.Mesh).castShadow = wantCastShadow;
          }
        });
      }

      const isTalking = this.activeConversationNpcId === npc.id && this.conversationHoldTimer > 0;
      const isNightBoostSentinel = Boolean(npc.nightPatrolBoost);
      let isWalkingNow = false;

      if (isTalking) {
        // Freeze movement and turn smoothly to face the speaking player
        npc.group.rotation.y = this.lerpAngle(npc.group.rotation.y, this.conversationTargetRotY, Math.min(1, dt * 8));
      } else if (npc.behavior === 'patrol' || npc.behavior === 'ambient') {
        isWalkingNow = this.stepPatrolOrRoutine(npc, isNightRoutine, isNightBoostSentinel, dt);
      } else if (npc.behavior === 'worker' && npc.nightHangout) {
        // Civilian farmers pause at night & rest near tavern/campfire lanterns
        if (isNightRoutine) {
          isWalkingNow = this.walkToPoint(npc, npc.nightHangout[0], npc.nightHangout[1], 1.35, dt);
        } else {
          isWalkingNow = this.walkToPoint(npc, npc.homePosition?.[0] ?? nx, npc.homePosition?.[1] ?? nz, 1.35, dt);
          if (!isWalkingNow && npc.homeRotationY !== undefined) {
            npc.group.rotation.y = this.lerpAngle(npc.group.rotation.y, npc.homeRotationY, Math.min(1, dt * 4));
          }
        }
      }

      // Distance culling: stop bone/limb animation updates beyond 65 units
      if (distSq > MAX_ANIM_DIST_SQ) {
        continue;
      }

      this.animateNpcRig(
        npc.id,
        npc.group,
        npc.archetype || (npc.roleType === 'guard' ? 'guard' : 'villager'),
        isNightRoutine && npc.behavior === 'worker' && npc.nightHangout ? 'none' : (npc.workActivity || 'none'),
        npc.workTarget,
        isWalkingNow,
        isNightRoutine,
        dt,
        elapsed,
        i,
        distSq <= MAX_VFX_DIST_SQ
      );
    }
  }

  private stepPatrolOrRoutine(
    npc: WorldNPC,
    isNight: boolean,
    isNightBoostSentinel: boolean,
    dt: number
  ): boolean {
    const waypoints = npc.patrolWaypoints;
    if (!waypoints || waypoints.length === 0) {
      return false;
    }

    // Night Guard Reinforcements stay alert at gate post by day, patrol actively by night
    if (isNightBoostSentinel && !isNight) {
      const homeX = waypoints[0][0];
      const homeZ = waypoints[0][1];
      const returning = this.walkToPoint(npc, homeX, homeZ, 1.85, dt);
      if (!returning && npc.homeRotationY !== undefined) {
        npc.group.rotation.y = this.lerpAngle(npc.group.rotation.y, npc.homeRotationY, Math.min(1, dt * 5));
      }
      return returning;
    }

    // Ambient civilians gather slowly near lanterns/campfires during nighttime
    if (npc.behavior === 'ambient' && isNight && npc.nightHangout) {
      return this.walkToPoint(npc, npc.nightHangout[0], npc.nightHangout[1], 1.15, dt);
    }

    const pauseLeft = this.patrolPauseTimers.get(npc.id) ?? 0;
    if (pauseLeft > 0) {
      this.patrolPauseTimers.set(npc.id, Math.max(0, pauseLeft - dt));
      return false;
    }

    const wpIdx = this.patrolIndices.get(npc.id) ?? 0;
    const wp = waypoints[wpIdx % waypoints.length];
    const baseSpeed = npc.archetype === 'guard' ? (isNight ? 2.15 : 1.85) : 1.25;
    const moving = this.walkToPoint(npc, wp[0], wp[1], baseSpeed * this.patrolSpeedFactor, dt);

    if (!moving) {
      const nextIdx = (wpIdx + 1) % waypoints.length;
      this.patrolIndices.set(npc.id, nextIdx);
      this.patrolPauseTimers.set(npc.id, npc.archetype === 'guard' ? 4.4 : 2.6);
    }
    return moving;
  }

  private walkToPoint(npc: WorldNPC, tx: number, tz: number, speed: number, dt: number): boolean {
    const gx = npc.group.position.x;
    const gz = npc.group.position.z;
    const dx = tx - gx;
    const dz = tz - gz;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.35) {
      return false;
    }

    const step = Math.min(dist, speed * dt);
    const nx = gx + (dx / dist) * step;
    const nz = gz + (dz / dist) * step;
    const ny = getSolidGroundHeight(nx, nz, npc.group.position.y);

    npc.group.position.set(nx, ny, nz);
    npc.position[0] = nx;
    npc.position[1] = ny;
    npc.position[2] = nz;

    const targetYaw = Math.atan2(dx, dz);
    npc.group.rotation.y = this.lerpAngle(npc.group.rotation.y, targetYaw, Math.min(1, dt * 6));
    return true;
  }

  private animateNpcRig(
    id: string,
    group: THREE.Group,
    archetype: NpcArchetype,
    workActivity: string,
    workTarget: [number, number] | undefined,
    isWalking: boolean,
    isNight: boolean,
    dt: number,
    elapsed: number,
    seedIdx: number,
    allowVfx: boolean
  ): void {
    const rig = group.userData.npcRig as NpcRig | undefined;
    if (!rig) return;

    const phase = elapsed + seedIdx * 1.37;
    const isTalking = this.activeConversationNpcId === id && this.conversationHoldTimer > 0;

    // 1. Overhead Indicator smooth gentle bob & facing spin
    if (rig.indicatorRoot.visible) {
      rig.indicatorRoot.position.y = 2.66 + Math.sin(elapsed * 3.1 + seedIdx) * 0.08;
      rig.indicatorRoot.rotation.y = elapsed * 1.4;
    }

    // 2. Night Guard Torch lighting + flame flicker
    if (rig.torchGroup) {
      const guardHoldsTorch = isNight && archetype === 'guard';
      rig.torchGroup.visible = guardHoldsTorch;
      if (guardHoldsTorch && rig.torchFlame && rig.torchGlow) {
        const flicker = 0.88 + Math.sin(elapsed * 16 + seedIdx) * 0.14;
        rig.torchFlame.scale.set(1, flicker, 1);
        rig.torchGlow.scale.setScalar(0.92 + Math.sin(elapsed * 11 + seedIdx) * 0.12);
      }
    }

    // 3. Legs & Arms & Torso by Activity
    if (isWalking) {
      const stride = Math.sin(phase * 6.5);
      rig.leftLegPivot.rotation.x = stride * 0.52;
      rig.rightLegPivot.rotation.x = -stride * 0.52;
      rig.rightArmPivot.rotation.x = stride * 0.36;
      rig.leftArmPivot.rotation.x = isNight && rig.torchGroup ? -0.68 : -stride * 0.36;
      rig.torsoPivot.position.y = 0.78 + Math.abs(stride) * 0.04;
      rig.torsoPivot.rotation.x = 0.05;
      rig.headPivot.rotation.y = THREE.MathUtils.lerp(rig.headPivot.rotation.y, 0, Math.min(1, dt * 6));
      return;
    }

    // Stationary stances
    rig.leftLegPivot.rotation.x = THREE.MathUtils.lerp(rig.leftLegPivot.rotation.x, 0, Math.min(1, dt * 8));
    rig.rightLegPivot.rotation.x = THREE.MathUtils.lerp(rig.rightLegPivot.rotation.x, 0, Math.min(1, dt * 8));
    rig.torsoPivot.position.y = 0.78 + Math.sin(phase * 1.8) * 0.015;

    if (isTalking) {
      rig.headPivot.rotation.x = Math.sin(phase * 3.4) * 0.10;
      rig.headPivot.rotation.y = Math.sin(phase * 1.6) * 0.12;
      rig.rightArmPivot.rotation.x = -0.35 + Math.sin(phase * 4.2) * 0.18;
      rig.leftArmPivot.rotation.x = isNight && rig.torchGroup ? -0.68 : Math.cos(phase * 3.2) * 0.12;
      rig.torsoPivot.rotation.x = 0.04;
      return;
    }

    if (workActivity === 'smithing') {
      const cycle = (elapsed * 3.2 + seedIdx) % (Math.PI * 2);
      const strike = Math.sin(cycle);
      rig.rightArmPivot.rotation.x = -0.95 + strike * 0.85;
      rig.leftArmPivot.rotation.x = -0.25;
      rig.torsoPivot.rotation.x = 0.14 + Math.max(0, strike) * 0.08;
      const prevTimer = this.workTimers.get(id) ?? 0;
      if (allowVfx && prevTimer <= 0 && strike > 0.92) {
        const ax = workTarget ? workTarget[0] : group.position.x + Math.sin(group.rotation.y) * 1.1;
        const az = workTarget ? workTarget[1] : group.position.z + Math.cos(group.rotation.y) * 1.1;
        this.spawnAnvilSparks(ax, group.position.y + 1.05, az);
        this.workTimers.set(id, 0.45);
      } else {
        this.workTimers.set(id, Math.max(0, prevTimer - dt));
      }
      return;
    }

    if (workActivity === 'cooking') {
      rig.rightArmPivot.rotation.x = -0.65 + Math.sin(phase * 4.2) * 0.18;
      rig.rightArmPivot.rotation.z = Math.cos(phase * 4.2) * 0.20;
      rig.leftArmPivot.rotation.x = -0.22;
      rig.torsoPivot.rotation.x = 0.10;
      const tSteam = (this.workTimers.get(id) ?? 0) - dt;
      if (allowVfx && tSteam <= 0) {
        const px = workTarget ? workTarget[0] : group.position.x + Math.sin(group.rotation.y) * 0.95;
        const pz = workTarget ? workTarget[1] : group.position.z + Math.cos(group.rotation.y) * 0.95;
        this.spawnCookingSteam(px, group.position.y + 1.25, pz);
        this.workTimers.set(id, 0.48);
      } else {
        this.workTimers.set(id, tSteam);
      }
      return;
    }

    if (workActivity === 'casting_practice') {
      const castWave = Math.sin(elapsed * 2.1 + seedIdx);
      rig.rightArmPivot.rotation.x = -0.85 + castWave * 0.45;
      rig.leftArmPivot.rotation.x = -0.35 - castWave * 0.15;
      rig.torsoPivot.rotation.x = 0.06;
      const tBolt = (this.workTimers.get(id) ?? 0) - dt;
      if (allowVfx && tBolt <= 0 && workTarget) {
        const sx = group.position.x + Math.sin(group.rotation.y) * 0.65;
        const sz = group.position.z + Math.cos(group.rotation.y) * 0.65;
        this.spawnPracticeBolt(sx, group.position.y + 1.75, sz, workTarget[0], group.position.y + 1.35, workTarget[1]);
        this.workTimers.set(id, 2.25);
      } else {
        this.workTimers.set(id, tBolt);
      }
      return;
    }

    if (workActivity === 'farming') {
      rig.torsoPivot.rotation.x = 0.24 + Math.sin(phase * 2.6) * 0.12;
      rig.rightArmPivot.rotation.x = -0.55 + Math.sin(phase * 2.6) * 0.42;
      rig.leftArmPivot.rotation.x = -0.40 + Math.sin(phase * 2.6) * 0.35;
      return;
    }

    if (workActivity === 'fishing') {
      rig.torsoPivot.rotation.x = 0.04 + Math.sin(phase * 1.1) * 0.04;
      rig.rightArmPivot.rotation.x = -0.35 + Math.sin(phase * 1.5) * 0.08;
      rig.headPivot.rotation.y = Math.sin(phase * 0.6) * 0.22;
      return;
    }

    // Idle patrol watch / paired chatting
    if (archetype === 'guard') {
      rig.headPivot.rotation.y = Math.sin(phase * 1.2) * 0.42;
      rig.leftArmPivot.rotation.x = isNight && rig.torchGroup ? -0.68 : 0.05;
      rig.rightArmPivot.rotation.x = -0.15;
      rig.torsoPivot.rotation.x = 0;
    } else {
      // Ambient chatting gesture & attentive head nodding
      rig.headPivot.rotation.x = Math.sin(phase * 2.2) * 0.08;
      rig.headPivot.rotation.y = Math.sin(phase * 0.9) * 0.18;
      rig.rightArmPivot.rotation.x = -0.18 + Math.sin(phase * 3.1) * 0.14;
      rig.leftArmPivot.rotation.x = Math.cos(phase * 2.7) * 0.10;
      rig.torsoPivot.rotation.x = 0;
    }
  }

  private lerpAngle(cur: number, target: number, alpha: number): number {
    let diff = target - cur;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return cur + diff * alpha;
  }
}
