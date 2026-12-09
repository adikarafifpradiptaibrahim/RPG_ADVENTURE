import express from 'express';
import http from 'http';
import { Server, Socket } from 'socket.io';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = http.createServer(app);

// Initialize Socket.io with permissive CORS so clients can connect locally or from remote Ubuntu server
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  pingTimeout: 10000,
  pingInterval: 5000,
});

app.use(express.json());

// Structure for tracking players and game rooms
export interface MultiplayerPlayer {
  id: string;
  name: string;
  room: string;
  charClass: 'warrior' | 'mage' | 'rogue' | 'hunter' | 'paladin';
  tier: number;
  level: number;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  isMoving: boolean;
  isRunning: boolean;
  lastUpdate: number;
}

export interface ServerMonster {
  id: string;
  name: string;
  type: string;
  x: number;
  y: number;
  z: number;
  spawnX: number;
  spawnZ: number;
  rotationY: number;
  hp: number;
  maxHp: number;
  speed: number;
  detectRange: number;
  attackRange: number;
  attack: number;
  isDead: boolean;
  respawnTimer?: number;
}

function createDefaultRoomMonsters(): Record<string, ServerMonster> {
  const monsters: Record<string, ServerMonster> = {};

  const slimePositions: [number, number][] = [
    [-12, 14],
    [-18, 10],
    [-8, 20],
    [-15, 24],
  ];
  slimePositions.forEach((pos, idx) => {
    const id = `slime_${idx}`;
    monsters[id] = {
      id,
      name: `Slime Lembah #${idx + 1}`,
      type: 'slime',
      x: pos[0],
      y: 0.5,
      z: pos[1],
      spawnX: pos[0],
      spawnZ: pos[1],
      rotationY: 0,
      hp: 45,
      maxHp: 45,
      speed: 2.2,
      detectRange: 14,
      attackRange: 1.8,
      attack: 7,
      isDead: false,
    };
  });

  const magmaPositions: [number, number][] = [
    [-10, -32],
    [10, -32],
    [-6, -42],
    [8, -44],
  ];
  magmaPositions.forEach((pos, idx) => {
    const id = `magma_slime_${idx}`;
    monsters[id] = {
      id,
      name: `Magma Slime Kawah #${idx + 1}`,
      type: 'magma_slime',
      x: pos[0],
      y: 0.5,
      z: pos[1],
      spawnX: pos[0],
      spawnZ: pos[1],
      rotationY: 0,
      hp: 85,
      maxHp: 85,
      speed: 2.4,
      detectRange: 15,
      attackRange: 1.8,
      attack: 14,
      isDead: false,
    };
  });

  const spiderPositions: [number, number][] = [
    [28, 14],
    [34, 8],
    [30, 24],
    [40, 18],
  ];
  spiderPositions.forEach((pos, idx) => {
    const id = `forest_spider_${idx}`;
    monsters[id] = {
      id,
      name: `Laba-laba Hutan Kelam #${idx + 1}`,
      type: 'spider',
      x: pos[0],
      y: 0.5,
      z: pos[1],
      spawnX: pos[0],
      spawnZ: pos[1],
      rotationY: 0,
      hp: 70,
      maxHp: 70,
      speed: 3.2,
      detectRange: 16,
      attackRange: 2.0,
      attack: 11,
      isDead: false,
    };
  });

  const golemPositions: [number, number][] = [
    [-38, -12],
    [-44, -18],
    [-32, -26],
  ];
  golemPositions.forEach((pos, idx) => {
    const id = `ruin_golem_${idx}`;
    monsters[id] = {
      id,
      name: `Golem Reruntuhan Kuno #${idx + 1}`,
      type: 'golem',
      x: pos[0],
      y: 0.5,
      z: pos[1],
      spawnX: pos[0],
      spawnZ: pos[1],
      rotationY: 0,
      hp: 190,
      maxHp: 190,
      speed: 1.6,
      detectRange: 13,
      attackRange: 2.4,
      attack: 24,
      isDead: false,
    };
  });

  // Boss Sang Titan Kuno Obsidian (Ancient Obsidian Titan Boss)
  monsters['boss_titan'] = {
    id: 'boss_titan',
    name: 'Sang Titan Kuno Obsidian',
    type: 'boss',
    x: -196,
    y: 0,
    z: -254,
    spawnX: -196,
    spawnZ: -254,
    rotationY: 0,
    hp: 850,
    maxHp: 850,
    speed: 2.3,
    detectRange: 42,
    attackRange: 4.5,
    attack: 36,
    isDead: false,
  };

  // Boss Ignis Dragon
  monsters['boss_dragon'] = {
    id: 'boss_dragon',
    name: 'Ignis, Sang Naga Purba',
    type: 'boss',
    x: 80,
    y: 0,
    z: 360,
    spawnX: 80,
    spawnZ: 360,
    rotationY: Math.PI,
    hp: 1200,
    maxHp: 1200,
    speed: 2.8,
    detectRange: 48,
    attackRange: 5.5,
    attack: 46,
    isDead: false,
  };

  // Boss Jarrus Sandworm
  monsters['boss_jarrus'] = {
    id: 'boss_jarrus',
    name: 'Jarrus, Sang Cacing Purba Solaria',
    type: 'boss',
    x: 495,
    y: 0,
    z: -362,
    spawnX: 495,
    spawnZ: -362,
    rotationY: 0,
    hp: 1450,
    maxHp: 1450,
    speed: 2.8,
    detectRange: 48,
    attackRange: 6.5,
    attack: 48,
    isDead: false,
  };

  return monsters;
}

const rooms: Record<string, {
  players: Record<string, MultiplayerPlayer>;
  monsters: Record<string, ServerMonster>;
}> = {};

// Server authoritative monster loop (10 Hz = 100ms)
setInterval(() => {
  const dt = 0.1;
  for (const [roomId, room] of Object.entries(rooms)) {
    const playerList = Object.values(room.players);
    if (playerList.length === 0) continue;

    for (const monster of Object.values(room.monsters)) {
      if (monster.isDead) {
        if (monster.respawnTimer === undefined || monster.respawnTimer <= 0) {
          monster.respawnTimer = monster.type === 'boss' ? 180 : 30;
        } else {
          monster.respawnTimer -= dt;
          if (monster.respawnTimer <= 0) {
            // Respawn monster
            monster.isDead = false;
            monster.hp = monster.maxHp;
            monster.x = monster.spawnX;
            monster.z = monster.spawnZ;
            monster.respawnTimer = 0;
            io.to(roomId).emit('chat_broadcast', {
              id: `sys_respawn_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
              sender: 'Sistem',
              text: monster.type === 'boss'
                ? `🔥 [BOSS RESPAWN] ${monster.name} telah bangkit kembali di Kawah Gunung Berapi!`
                : `✨ [RESPAWN] ${monster.name} telah muncul kembali di alam liar.`,
              isSystem: true,
              timestamp: Date.now(),
            });
          }
        }
        continue;
      }

      // Find closest player in this room
      let closestPlayer: MultiplayerPlayer | null = null;
      let closestDist = Infinity;

      for (const player of playerList) {
        const dist = Math.hypot(player.x - monster.x, player.z - monster.z);
        if (dist < closestDist) {
          closestDist = dist;
          closestPlayer = player;
        }
      }

      const distFromSpawn = Math.hypot(monster.x - monster.spawnX, monster.z - monster.spawnZ);
      const leashRadius = monster.type === 'boss' ? 36 : 22;

      if (closestPlayer && closestDist <= monster.detectRange && distFromSpawn <= leashRadius) {
        const dx = closestPlayer.x - monster.x;
        const dz = closestPlayer.z - monster.z;
        monster.rotationY = Math.atan2(dx, dz);

        if (closestDist > monster.attackRange) {
          const moveStep = monster.speed * dt;
          monster.x += (dx / closestDist) * moveStep;
          monster.z += (dz / closestDist) * moveStep;
        }
      } else {
        // Return to spawn point if drifted away from territory and slowly regenerate
        const sdx = monster.spawnX - monster.x;
        const sdz = monster.spawnZ - monster.z;
        const sdist = Math.hypot(sdx, sdz);
        if (sdist > 1.0) {
          const returnStep = monster.speed * 0.65 * dt;
          monster.x += (sdx / sdist) * returnStep;
          monster.z += (sdz / sdist) * returnStep;
          monster.rotationY = Math.atan2(sdx, sdz);

          // Regenerate health slowly while walking back to territory
          if (monster.hp < monster.maxHp) {
            monster.hp = Math.min(monster.maxHp, monster.hp + monster.maxHp * 0.15 * dt);
          }
        } else {
          // Arrived at territory spawn point, full health restored
          monster.hp = monster.maxHp;
        }
      }
    }

    // Broadcast synchronized monster coordinates (X, Z) to all clients in this room
    io.to(roomId).emit(
      'monsters_sync',
      Object.values(room.monsters).map((m) => ({
        id: m.id,
        x: Math.round(m.x * 100) / 100,
        y: m.y,
        z: Math.round(m.z * 100) / 100,
        rotationY: Math.round(m.rotationY * 100) / 100,
        hp: m.hp,
        isDead: m.isDead,
      }))
    );
  }
}, 100);

// REST endpoint to inspect multiplayer server status
app.get('/api/multiplayer/status', (req, res) => {
  const roomList = Object.keys(rooms).map((roomId) => ({
    room: roomId,
    playerCount: Object.keys(rooms[roomId].players).length,
    players: Object.values(rooms[roomId].players).map((p) => ({
      name: p.name,
      level: p.level,
      charClass: p.charClass,
    })),
  }));

  const totalPlayers = roomList.reduce((acc, r) => acc + r.playerCount, 0);

  res.json({
    status: 'online',
    serverType: 'Eldoria Ubuntu/Node.js Socket.io Server',
    totalPlayers,
    activeRooms: roomList.length,
    rooms: roomList,
    uptime: process.uptime(),
  });
});

// Socket.io Real-time Multiplayer Handlers
io.on('connection', (socket: Socket) => {
  let currentRoom: string | null = null;
  let playerId: string = socket.id;

  // 1. Join Room
  socket.on('join_game', (data: {
    room: string;
    name: string;
    charClass: 'warrior' | 'mage' | 'rogue' | 'hunter' | 'paladin';
    tier?: number;
    level?: number;
    hp?: number;
    maxHp?: number;
    pos?: { x: number; y: number; z: number; rotationY: number };
  }) => {
    const roomId = data.room || 'Eldoria-Global';
    currentRoom = roomId;

    if (!rooms[roomId]) {
      rooms[roomId] = {
        players: {},
        monsters: createDefaultRoomMonsters(),
      };
    }

    socket.join(roomId);

    const newPlayer: MultiplayerPlayer = {
      id: playerId,
      name: data.name || `Hero_${playerId.slice(0, 4)}`,
      room: roomId,
      charClass: data.charClass || 'warrior',
      tier: data.tier || 1,
      level: data.level || 1,
      hp: data.hp || 120,
      maxHp: data.maxHp || 120,
      x: data.pos?.x ?? 0,
      y: data.pos?.y ?? 0.5,
      z: data.pos?.z ?? 4,
      rotationY: data.pos?.rotationY ?? 0,
      isMoving: false,
      isRunning: false,
      lastUpdate: Date.now(),
    };

    // Store player
    rooms[roomId].players[playerId] = newPlayer;

    // Send existing players in this room to the newly joined player
    socket.emit('current_players', rooms[roomId].players);

    // Broadcast new player arrival to everyone else in this room
    socket.to(roomId).emit('player_joined', newPlayer);

    // Send system announcement chat
    io.to(roomId).emit('chat_broadcast', {
      id: `sys_${Date.now()}`,
      sender: 'System',
      text: `${newPlayer.name} [Lv.${newPlayer.level} ${newPlayer.charClass.toUpperCase()}] has entered the realm!`,
      isSystem: true,
      timestamp: Date.now(),
    });
  });

  // 2. Synchronize Player Movement & Transform
  socket.on('player_move', (data: {
    x: number;
    y: number;
    z: number;
    rotationY: number;
    isMoving: boolean;
    isRunning?: boolean;
    tier?: number;
    hp?: number;
    maxHp?: number;
    level?: number;
  }) => {
    if (!currentRoom || !rooms[currentRoom] || !rooms[currentRoom].players[playerId]) return;

    const p = rooms[currentRoom].players[playerId];
    p.x = data.x;
    p.y = data.y;
    p.z = data.z;
    p.rotationY = data.rotationY;
    p.isMoving = data.isMoving;
    p.isRunning = !!data.isRunning;
    if (data.tier) p.tier = data.tier;
    if (data.hp !== undefined) p.hp = data.hp;
    if (data.maxHp !== undefined) p.maxHp = data.maxHp;
    if (data.level !== undefined) p.level = data.level;
    p.lastUpdate = Date.now();

    // Broadcast updated transform to all other clients in the room
    socket.to(currentRoom).emit('player_moved', {
      id: playerId,
      x: p.x,
      y: p.y,
      z: p.z,
      rotationY: p.rotationY,
      isMoving: p.isMoving,
      isRunning: p.isRunning,
      tier: p.tier,
      hp: p.hp,
      maxHp: p.maxHp,
      level: p.level,
    });
  });

  // 3. Synchronize Combat Attacks & Skill Casting VFX
  socket.on('player_attack', (data: {
    attackType: string;
    skillSlot?: number;
    charClass?: string;
    hunterWeaponMode?: string;
    x: number;
    y: number;
    z: number;
    rotationY: number;
  }) => {
    if (!currentRoom) return;
    // Broadcast attack event to other players in room
    socket.to(currentRoom).emit('remote_player_attack', {
      id: playerId,
      attackType: data.attackType,
      skillSlot: data.skillSlot,
      charClass: data.charClass || rooms[currentRoom]?.players[playerId]?.charClass,
      hunterWeaponMode: data.hunterWeaponMode,
      x: data.x,
      y: data.y,
      z: data.z,
      rotationY: data.rotationY,
    });
  });

  // 4. Synchronize Damage dealt to monsters
  socket.on('monster_hit', (data: {
    monsterId: string;
    damage: number;
    isCrit: boolean;
    attackerName: string;
    newHp?: number;
  }) => {
    if (!currentRoom || !rooms[currentRoom]) return;
    const monster = rooms[currentRoom].monsters[data.monsterId];
    let syncHp = data.newHp;
    if (monster) {
      monster.hp = Math.max(0, monster.hp - data.damage);
      if (monster.hp <= 0) {
        monster.isDead = true;
        // 30 seconds for normal monsters, 180 seconds (3 mins) for boss
        monster.respawnTimer = monster.type === 'boss' ? 180 : 30;
      }
      syncHp = monster.hp;
    }

    socket.to(currentRoom).emit('monster_damaged', {
      monsterId: data.monsterId,
      damage: data.damage,
      isCrit: data.isCrit,
      attackerName: data.attackerName,
      newHp: syncHp,
    });
  });

  // 5. In-game Multiplayer Chat
  socket.on('send_chat', (data: { text: string; sender?: string }) => {
    if (!currentRoom) return;
    const senderName = data.sender || rooms[currentRoom]?.players[playerId]?.name || 'Player';
    io.to(currentRoom).emit('chat_broadcast', {
      id: `msg_${Date.now()}_${Math.random()}`,
      sender: senderName,
      text: data.text,
      timestamp: Date.now(),
    });
  });

  // 6. Handle Disconnection
  socket.on('disconnect', () => {
    if (currentRoom && rooms[currentRoom] && rooms[currentRoom].players[playerId]) {
      const departingPlayer = rooms[currentRoom].players[playerId];
      delete rooms[currentRoom].players[playerId];

      socket.to(currentRoom).emit('player_left', { id: playerId });

      io.to(currentRoom).emit('chat_broadcast', {
        id: `sys_${Date.now()}`,
        sender: 'System',
        text: `${departingPlayer.name} has left the realm.`,
        isSystem: true,
        timestamp: Date.now(),
      });

      // Cleanup empty room if no players left
      if (Object.keys(rooms[currentRoom].players).length === 0) {
        delete rooms[currentRoom];
      }
    }
  });
});

// Setup Vite middleware in development or serve static build in production
const isProduction = process.env.NODE_ENV === 'production';
const PORT = process.env.PORT || 3000;

function formatWorldLayoutConfigTS(config: any, existingFileText?: string): string {
  const landmarksEntries = Object.entries(config.landmarks || {}).map(([key, item]: [string, any]) => {
    return `    ${key}: {
      id: '${item.id}',
      name: '${(item.name || '').replace(/'/g, "\\'")}',
      nameId: '${(item.nameId || '').replace(/'/g, "\\'")}',
      x: ${Number((item.x ?? 0).toFixed(2))},
      y: ${Number((item.y ?? 0).toFixed(2))},
      z: ${Number((item.z ?? 0).toFixed(2))},
      rotationY: ${Number((item.rotationY ?? 0).toFixed(4))},
      scale: ${Number((item.scale ?? 1.0).toFixed(2))},
      flattenRadius: ${Number((item.flattenRadius ?? 30).toFixed(1))},
      category: '${item.category || 'landmark'}',
    },`;
  }).join('\n');

  const bridgesEntries = Object.entries(config.bridges || {}).map(([key, item]: [string, any]) => {
    return `    ${key}: {
      id: '${item.id}',
      name: '${(item.name || '').replace(/'/g, "\\'")}',
      nameId: '${(item.nameId || '').replace(/'/g, "\\'")}',
      x: ${Number((item.x ?? 0).toFixed(2))},
      y: ${Number((item.y ?? 0).toFixed(2))},
      z: ${Number((item.z ?? 0).toFixed(2))},
      rotationY: ${Number((item.rotationY ?? 0).toFixed(4))},
      length: ${Number((item.length ?? 24).toFixed(1))},
      width: ${Number((item.width ?? 4.8).toFixed(1))},
      scale: ${Number((item.scale ?? 1.0).toFixed(2))},
      type: '${item.type || 'stone'}',
    },`;
  }).join('\n');

  const configBlock = `export const WORLD_LAYOUT_CONFIG: WorldLayoutConfig = {
  version: ${config.version || 1},
  lastUpdated: '${new Date().toISOString()}',
  landmarks: {
${landmarksEntries}
  },
  bridges: {
${bridgesEntries}
  },
};`;

  if (existingFileText) {
    const startIdx = existingFileText.indexOf('export const WORLD_LAYOUT_CONFIG: WorldLayoutConfig = {');
    const helperIdx = existingFileText.indexOf('/**\n * Helper to retrieve a landmark');
    const endIdx = helperIdx >= 0 ? helperIdx : existingFileText.indexOf('/**\r\n * Helper to retrieve a landmark');
    if (startIdx >= 0 && endIdx > startIdx) {
      return `${existingFileText.slice(0, startIdx)}${configBlock}\n\n${existingFileText.slice(endIdx)}`;
    }
  }

  return `/**
 * Lead 3D World Architect & Technical Tooling Engineer
 * Centralized Single Source of Truth for World Layout Coordinates, Rotations & Scales.
 * 
 * In Dev Mode (localhost), this file is automatically written by the In-Game Visual World Editor
 * via the Vite Dev Server middleware endpoint (POST /__api/save-world-layout).
 */

export interface WorldLandmarkLayout {
  id: string;
  name: string;
  nameId: string;
  x: number;
  y: number;
  z: number;
  rotationY: number; // in radians
  scale: number;
  flattenRadius: number;
  category: 'village' | 'castle' | 'desert' | 'boss' | 'island' | 'landmark';
}

export interface WorldBridgeLayout {
  id: string;
  name: string;
  nameId: string;
  x: number;
  y: number;
  z: number;
  rotationY: number; // in radians
  length: number;
  width: number;
  scale: number;
  type: 'stone' | 'suspension' | 'wood';
}

export interface WorldLayoutConfig {
  version: number;
  lastUpdated: string;
  landmarks: Record<string, WorldLandmarkLayout>;
  bridges: Record<string, WorldBridgeLayout>;
}

${configBlock}

/**
 * Helper to retrieve a landmark's current layout with fallback
 */
export function getLandmarkLayout(id: string): WorldLandmarkLayout | undefined {
  return WORLD_LAYOUT_CONFIG.landmarks[id];
}

/**
 * Helper to retrieve a bridge's current layout with fallback
 */
export function getBridgeLayout(id: string): WorldBridgeLayout | undefined {
  return WORLD_LAYOUT_CONFIG.bridges[id];
}
`;
}

async function startServer() {
  if (!isProduction) {
    app.post('/__api/save-world-layout', (req, res) => {
      try {
        const cfg = req.body?.config || req.body;
        const filePath = path.resolve(__dirname, 'src/game/3d/worldLayoutConfig.ts');
        const existingText = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : undefined;
        const tsCode = formatWorldLayoutConfigTS(cfg, existingText);
        fs.writeFileSync(filePath, tsCode, 'utf8');
        res.json({ success: true, message: 'Tersimpan ke worldLayoutConfig.ts — Siap git push!' });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || String(err) });
      }
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  httpServer.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`[Eldoria RPG Server] Running on http://0.0.0.0:${PORT} (Singleplayer & Multiplayer ready)`);
  });
}

startServer();
