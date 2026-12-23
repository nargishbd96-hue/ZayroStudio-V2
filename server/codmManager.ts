import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import {
  CODM_MAP_BOUNDS,
  SOLO_FFA_SPAWNS,
  TEAM_A_SPAWNS,
  TEAM_B_SPAWNS,
  raycastMapGeometry,
} from '../src/lib/codmMap';
import {
  CODM_WEAPONS,
  type CodmKillFeedItem,
  type CodmPlayerPublic,
  type CodmRoomPhase,
  type CodmRoomSnapshot,
  type CodmRoomSummary,
  type CodmTeam,
  type CodmVoteChoice,
  type CodmWeaponId,
} from '../src/lib/codmTypes';

export interface CodmClientContext {
  socketId: string;
  userId: string;
  username: string;
  name: string;
  avatarUrl: string;
  ws: WebSocket;
}

interface CodmRoom {
  id: string;
  name: string;
  hostSocketId: string;
  hostUsername: string;
  phase: CodmRoomPhase;
  mode: CodmVoteChoice;
  modeReason: string;
  maxPlayers: number;
  scoreLimit: number;
  voteEndsAt: number | null;
  matchEndsAt: number | null;
  teamAScore: number;
  teamBScore: number;
  winnerText: string | null;
  players: Map<string, CodmPlayerPublic & { lastStimAt: number; spawnIndex: number }>;
  voteTimer?: NodeJS.Timeout;
  matchTimer?: NodeJS.Timeout;
  persistent?: boolean;
}

const VOTE_DURATION_MS = 5000;
const MATCH_DURATION_MS = 240_000; // 4 minutes
const RESPAWN_DELAY_MS = 3000;

export class CodmRoomManager {
  private rooms = new Map<string, CodmRoom>();
  private socketToRoom = new Map<string, string>();
  private sendFn: (ws: WebSocket, event: string, payload: unknown) => void;
  private getSocketWs: (socketId: string) => WebSocket | undefined;

  constructor(
    sendFn: (ws: WebSocket, event: string, payload: unknown) => void,
    getSocketWs: (socketId: string) => WebSocket | undefined
  ) {
    this.sendFn = sendFn;
    this.getSocketWs = getSocketWs;

    // Default always-open public arena room
    this.rooms.set('reactor-alpha', {
      id: 'reactor-alpha',
      name: 'Reactor Alpha • Public Lobby',
      hostSocketId: '',
      hostUsername: 'ZayroOps',
      phase: 'lobby',
      mode: 'team',
      modeReason: 'Vote Team (even players) or Solo FFA in 5s pre-match vote.',
      maxPlayers: 12,
      scoreLimit: 25,
      voteEndsAt: null,
      matchEndsAt: null,
      teamAScore: 0,
      teamBScore: 0,
      winnerText: null,
      players: new Map(),
      persistent: true,
    });
  }

  public getRoomSummaries(): CodmRoomSummary[] {
    return Array.from(this.rooms.values()).map((r) => ({
      id: r.id,
      name: r.name,
      hostUsername: r.hostUsername,
      phase: r.phase,
      mode: r.mode,
      playerCount: r.players.size,
      maxPlayers: r.maxPlayers,
      scoreLimit: r.scoreLimit,
    }));
  }

  private toSnapshot(room: CodmRoom): CodmRoomSnapshot {
    const players = Array.from(room.players.values()).map(
      ({ lastStimAt: _ls, spawnIndex: _si, ...pub }) => pub
    );
    let teamVotes = 0;
    let soloVotes = 0;
    for (const p of players) {
      if (p.vote === 'team') teamVotes++;
      else if (p.vote === 'solo') soloVotes++;
    }
    return {
      id: room.id,
      name: room.name,
      hostSocketId: room.hostSocketId,
      hostUsername: room.hostUsername,
      phase: room.phase,
      mode: room.mode,
      modeReason: room.modeReason,
      voteEndsAt: room.voteEndsAt,
      matchEndsAt: room.matchEndsAt,
      scoreLimit: room.scoreLimit,
      teamAScore: room.teamAScore,
      teamBScore: room.teamBScore,
      winnerText: room.winnerText,
      teamVotes,
      soloVotes,
      isEvenPlayers: players.length >= 2 && players.length % 2 === 0,
      players,
    };
  }

  private broadcastRoom(room: CodmRoom, event: string, payload: unknown, exceptSocketId?: string): void {
    for (const sockId of room.players.keys()) {
      if (exceptSocketId && sockId === exceptSocketId) continue;
      const ws = this.getSocketWs(sockId);
      if (ws) this.sendFn(ws, event, payload);
    }
  }

  private pickSpawn(team: CodmTeam, index: number) {
    if (team === 'A') return TEAM_A_SPAWNS[index % TEAM_A_SPAWNS.length];
    if (team === 'B') return TEAM_B_SPAWNS[index % TEAM_B_SPAWNS.length];
    return SOLO_FFA_SPAWNS[index % SOLO_FFA_SPAWNS.length];
  }

  public listRooms(ws: WebSocket): void {
    this.sendFn(ws, 'codm:rooms', this.getRoomSummaries());
  }

  public createRoom(
    client: CodmClientContext,
    nameRaw: unknown,
    scoreLimitRaw: unknown
  ): void {
    const cleanName = String(nameRaw || '').trim().slice(0, 36) || `${client.username}'s Squad`;
    const scoreLimit = Math.max(10, Math.min(50, Number(scoreLimitRaw) || 25));
    const roomId = `codm-${crypto.randomUUID().slice(0, 8)}`;

    const room: CodmRoom = {
      id: roomId,
      name: cleanName,
      hostSocketId: client.socketId,
      hostUsername: client.username,
      phase: 'lobby',
      mode: 'team',
      modeReason: 'Ready for 5-second Team/Solo vote.',
      maxPlayers: 12,
      scoreLimit,
      voteEndsAt: null,
      matchEndsAt: null,
      teamAScore: 0,
      teamBScore: 0,
      winnerText: null,
      players: new Map(),
      persistent: false,
    };
    this.rooms.set(roomId, room);
    this.joinRoom(client, roomId);
  }

  public joinRoom(client: CodmClientContext, roomIdRaw: unknown): void {
    const roomId = String(roomIdRaw || 'reactor-alpha');
    const room = this.rooms.get(roomId);
    if (!room) {
      this.sendFn(client.ws, 'codm:error', { message: 'Room not found.' });
      return;
    }

    const prevRoomId = this.socketToRoom.get(client.socketId);
    if (prevRoomId && prevRoomId !== roomId) {
      this.leaveRoom(client.socketId);
    }

    if (!room.players.has(client.socketId) && room.players.size >= room.maxPlayers) {
      this.sendFn(client.ws, 'codm:error', { message: 'Room is full.' });
      return;
    }

    if (!room.hostSocketId || !room.players.has(room.hostSocketId)) {
      room.hostSocketId = client.socketId;
      room.hostUsername = client.username;
    }

    // Balance team assignment if joining mid-match in team mode
    let assignedTeam: CodmTeam = 'FFA';
    if (room.phase === 'playing' && room.mode === 'team') {
      let aCount = 0;
      let bCount = 0;
      for (const p of room.players.values()) {
        if (p.team === 'A') aCount++;
        else if (p.team === 'B') bCount++;
      }
      assignedTeam = aCount <= bCount ? 'A' : 'B';
    } else if (room.mode === 'team') {
      assignedTeam = room.players.size % 2 === 0 ? 'A' : 'B';
    }

    const spawn = this.pickSpawn(assignedTeam, room.players.size);
    const existing = room.players.get(client.socketId);
    if (!existing) {
      room.players.set(client.socketId, {
        socketId: client.socketId,
        userId: client.userId,
        username: client.username,
        name: client.name,
        avatarUrl: client.avatarUrl,
        team: assignedTeam,
        vote: null,
        weaponId: 'm4a1',
        x: spawn.x,
        y: spawn.y,
        z: spawn.z,
        yaw: spawn.yaw,
        pitch: 0,
        crouching: false,
        hp: 100,
        armor: 50,
        alive: true,
        respawnAt: 0,
        kills: 0,
        deaths: 0,
        headshots: 0,
        score: 0,
        streak: 0,
        lastFiredAt: 0,
        lastStimAt: 0,
        spawnIndex: room.players.size,
      });
    }

    this.socketToRoom.set(client.socketId, room.id);
    const snap = this.toSnapshot(room);
    this.sendFn(client.ws, 'codm:joined', snap);
    this.broadcastRoom(room, 'codm:room_snapshot', snap, client.socketId);
  }

  public leaveRoom(socketId: string): void {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return;
    this.socketToRoom.delete(socketId);
    const room = this.rooms.get(roomId);
    if (!room) return;

    room.players.delete(socketId);
    if (room.players.size === 0) {
      if (room.voteTimer) clearTimeout(room.voteTimer);
      if (room.matchTimer) clearTimeout(room.matchTimer);
      room.voteTimer = undefined;
      room.matchTimer = undefined;
      if (room.persistent) {
        room.phase = 'lobby';
        room.voteEndsAt = null;
        room.matchEndsAt = null;
        room.teamAScore = 0;
        room.teamBScore = 0;
        room.winnerText = null;
        room.hostSocketId = '';
        room.hostUsername = 'ZayroOps';
      } else {
        this.rooms.delete(roomId);
      }
      return;
    }

    if (room.hostSocketId === socketId) {
      const nextHost = room.players.values().next().value;
      if (nextHost) {
        room.hostSocketId = nextHost.socketId;
        room.hostUsername = nextHost.username;
      }
    }
    this.broadcastRoom(room, 'codm:room_snapshot', this.toSnapshot(room));
  }

  public startVote(socketId: string): void {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room) return;
    if (room.phase === 'voting') return;

    if (room.voteTimer) clearTimeout(room.voteTimer);
    if (room.matchTimer) clearTimeout(room.matchTimer);

    room.phase = 'voting';
    room.voteEndsAt = Date.now() + VOTE_DURATION_MS;
    room.matchEndsAt = null;
    room.winnerText = null;
    room.teamAScore = 0;
    room.teamBScore = 0;
    room.modeReason = '5-Second Vote Active! Vote Team (Even players required) or Solo FFA.';

    for (const p of room.players.values()) {
      p.vote = null;
    }

    this.broadcastRoom(room, 'codm:room_snapshot', this.toSnapshot(room));

    room.voteTimer = setTimeout(() => {
      this.finalizeVoteAndStartMatch(room.id);
    }, VOTE_DURATION_MS + 60);
  }

  public castVote(socketId: string, voteRaw: unknown): void {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room || (room.phase !== 'voting' && room.phase !== 'lobby')) return;
    const player = room.players.get(socketId);
    if (!player) return;

    const vote: CodmVoteChoice = voteRaw === 'solo' ? 'solo' : 'team';
    player.vote = vote;
    this.broadcastRoom(room, 'codm:room_snapshot', this.toSnapshot(room));
  }

  private finalizeVoteAndStartMatch(roomId: string): void {
    const room = this.rooms.get(roomId);
    if (!room || room.phase !== 'voting') return;

    const list = Array.from(room.players.values());
    const n = list.length;
    if (n === 0) {
      room.phase = 'lobby';
      room.voteEndsAt = null;
      return;
    }

    let teamVotes = 0;
    let soloVotes = 0;
    for (const p of list) {
      if (p.vote === 'team') teamVotes++;
      else if (p.vote === 'solo') soloVotes++;
    }

    const isEvenPlayers = n >= 2 && n % 2 === 0;
    const votedTeamWins =
      teamVotes > soloVotes || (teamVotes === soloVotes && isEvenPlayers);

    if (votedTeamWins && isEvenPlayers) {
      room.mode = 'team';
      room.modeReason = `TEAM MODE (${n / 2}v${n / 2}) • North Fort (Team A) vs South Bunker (Team B)`;
      // Shuffle lightly then split strictly in half
      const shuffled = [...list].sort(() => Math.random() - 0.5);
      const half = n / 2;
      shuffled.forEach((p, idx) => {
        const team: CodmTeam = idx < half ? 'A' : 'B';
        const teamIdx = idx < half ? idx : idx - half;
        const spawn = this.pickSpawn(team, teamIdx);
        p.team = team;
        p.spawnIndex = teamIdx;
        p.x = spawn.x;
        p.y = spawn.y;
        p.z = spawn.z;
        p.yaw = spawn.yaw;
        p.pitch = 0;
        p.crouching = false;
        p.hp = 100;
        p.armor = 50;
        p.alive = true;
        p.respawnAt = 0;
        p.kills = 0;
        p.deaths = 0;
        p.headshots = 0;
        p.score = 0;
        p.streak = 0;
      });
    } else {
      room.mode = 'solo';
      if (votedTeamWins && !isEvenPlayers) {
        room.modeReason =
          n < 2
            ? 'Team vote needs at least 2 players — Auto-started Solo FFA!'
            : `Team won vote, but ${n} players is ODD — Auto-switched to Solo FFA (Team requires even players)!`;
      } else {
        room.modeReason = `SOLO FFA WON VOTE (${soloVotes} vs ${teamVotes}) • Free-For-All!`;
      }
      list.forEach((p, idx) => {
        const spawn = this.pickSpawn('FFA', idx);
        p.team = 'FFA';
        p.spawnIndex = idx;
        p.x = spawn.x;
        p.y = spawn.y;
        p.z = spawn.z;
        p.yaw = spawn.yaw;
        p.pitch = 0;
        p.crouching = false;
        p.hp = 100;
        p.armor = 50;
        p.alive = true;
        p.respawnAt = 0;
        p.kills = 0;
        p.deaths = 0;
        p.headshots = 0;
        p.score = 0;
        p.streak = 0;
      });
    }

    room.phase = 'playing';
    room.voteEndsAt = null;
    room.matchEndsAt = Date.now() + MATCH_DURATION_MS;
    room.teamAScore = 0;
    room.teamBScore = 0;
    room.winnerText = null;

    if (room.matchTimer) clearTimeout(room.matchTimer);
    room.matchTimer = setTimeout(() => {
      this.endMatch(room.id, 'Time Expired');
    }, MATCH_DURATION_MS);

    const snap = this.toSnapshot(room);
    this.broadcastRoom(room, 'codm:match_started', snap);
    this.broadcastRoom(room, 'codm:room_snapshot', snap);
  }

  private endMatch(roomId: string, reason: string): void {
    const room = this.rooms.get(roomId);
    if (!room || room.phase !== 'playing') return;
    if (room.matchTimer) clearTimeout(room.matchTimer);
    room.matchTimer = undefined;
    room.phase = 'ended';

    if (room.mode === 'team') {
      if (room.teamAScore > room.teamBScore) {
        room.winnerText = `TEAM A (NORTH FORT) VICTORY! (${room.teamAScore} - ${room.teamBScore}) • ${reason}`;
      } else if (room.teamBScore > room.teamAScore) {
        room.winnerText = `TEAM B (SOUTH BUNKER) VICTORY! (${room.teamBScore} - ${room.teamAScore}) • ${reason}`;
      } else {
        room.winnerText = `TACTICAL DRAW (${room.teamAScore} - ${room.teamBScore}) • ${reason}`;
      }
    } else {
      const sorted = Array.from(room.players.values()).sort((a, b) => b.kills - a.kills || b.score - a.score);
      const top = sorted[0];
      room.winnerText = top
        ? `SOLO MVP: @${top.username} (${top.kills} Kills · ${top.score} Score)`
        : `Match Complete • ${reason}`;
    }

    this.broadcastRoom(room, 'codm:room_snapshot', this.toSnapshot(room));
  }

  public updatePlayerState(socketId: string, payload: Record<string, unknown>): void {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room) return;
    const player = room.players.get(socketId);
    if (!player) return;

    // Handle auto-respawn if timer elapsed
    if (!player.alive && player.respawnAt > 0 && Date.now() >= player.respawnAt) {
      const spawn = this.pickSpawn(player.team, player.spawnIndex + Math.floor(Math.random() * 5));
      player.alive = true;
      player.hp = 100;
      player.armor = 50;
      player.respawnAt = 0;
      player.x = spawn.x;
      player.y = spawn.y;
      player.z = spawn.z;
      player.yaw = spawn.yaw;
      const ws = this.getSocketWs(socketId);
      if (ws) {
        this.sendFn(ws, 'codm:respawned', { x: spawn.x, y: spawn.y, z: spawn.z, yaw: spawn.yaw });
      }
      this.broadcastRoom(room, 'codm:room_snapshot', this.toSnapshot(room));
      return;
    }

    if (typeof payload.weaponId === 'string' && payload.weaponId in CODM_WEAPONS) {
      player.weaponId = payload.weaponId as CodmWeaponId;
    }

    if (!player.alive) return;

    const nx = Number(payload.x);
    const ny = Number(payload.y);
    const nz = Number(payload.z);
    if (Number.isFinite(nx) && Number.isFinite(ny) && Number.isFinite(nz)) {
      player.x = Math.max(CODM_MAP_BOUNDS.minX, Math.min(CODM_MAP_BOUNDS.maxX, nx));
      player.y = Math.max(-6, Math.min(12, ny));
      player.z = Math.max(CODM_MAP_BOUNDS.minZ, Math.min(CODM_MAP_BOUNDS.maxZ, nz));
    }
    if (Number.isFinite(Number(payload.yaw))) player.yaw = Number(payload.yaw);
    if (Number.isFinite(Number(payload.pitch))) player.pitch = Number(payload.pitch);
    if (typeof payload.crouching === 'boolean') player.crouching = payload.crouching;

    // Fast lightweight pose relay to peers in the same room
    this.broadcastRoom(
      room,
      'codm:pose',
      {
        socketId: player.socketId,
        x: player.x,
        y: player.y,
        z: player.z,
        yaw: player.yaw,
        pitch: player.pitch,
        crouching: player.crouching,
        weaponId: player.weaponId,
        team: player.team,
        hp: player.hp,
        armor: player.armor,
        alive: player.alive,
      },
      socketId
    );
  }

  public handleFire(socketId: string, payload: Record<string, unknown>): void {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room || room.phase !== 'playing') return;
    const shooter = room.players.get(socketId);
    if (!shooter || !shooter.alive) return;

    const weaponId =
      typeof payload.weaponId === 'string' && payload.weaponId in CODM_WEAPONS
        ? (payload.weaponId as CodmWeaponId)
        : shooter.weaponId;
    const spec = CODM_WEAPONS[weaponId];
    const now = Date.now();
    if (now - shooter.lastFiredAt < spec.fireRateMs * 0.72) return;
    shooter.lastFiredAt = now;

    const ox = Number(payload.ox);
    const oy = Number(payload.oy);
    const oz = Number(payload.oz);
    const dx = Number(payload.dx);
    const dy = Number(payload.dy);
    const dz = Number(payload.dz);
    if (
      !Number.isFinite(ox) ||
      !Number.isFinite(oy) ||
      !Number.isFinite(oz) ||
      !Number.isFinite(dx) ||
      !Number.isFinite(dy) ||
      !Number.isFinite(dz)
    ) {
      return;
    }
    // Verify ray origin is reasonably near shooter head
    const originDistSq =
      (ox - shooter.x) ** 2 + (oy - (shooter.y + 1.55)) ** 2 + (oz - shooter.z) ** 2;
    if (originDistSq > 12) return;

    const len = Math.hypot(dx, dy, dz) || 1;
    const dir = { x: dx / len, y: dy / len, z: dz / len };
    const origin = { x: ox, y: oy, z: oz };

    const wallDist = raycastMapGeometry(origin, dir, spec.range);
    let endPoint = {
      x: origin.x + dir.x * wallDist,
      y: origin.y + dir.y * wallDist,
      z: origin.z + dir.z * wallDist,
    };

    // Broadcast bullet tracer & gunfire radar ping to room
    this.broadcastRoom(room, 'codm:tracer', {
      shooterId: shooter.socketId,
      team: shooter.team,
      weaponId,
      from: origin,
      to: endPoint,
      shooterPos: { x: shooter.x, z: shooter.z },
    });

    // Server-side hit validation against alive opponents along ray segment [0..wallDist]
    // Supports shotgun multi-pellet hits if passed in payload.hits, otherwise single ray test
    const rawHits = Array.isArray(payload.hits) ? payload.hits.slice(0, spec.pellets) : [];
    const hitClaims: Array<{ targetSocketId: string; headshot: boolean }> = [];

    if (rawHits.length > 0) {
      for (const h of rawHits) {
        if (h && typeof h === 'object') {
          const rec = h as Record<string, unknown>;
          if (typeof rec.targetSocketId === 'string') {
            hitClaims.push({
              targetSocketId: rec.targetSocketId,
              headshot: Boolean(rec.headshot),
            });
          }
        }
      }
    } else {
      // Fallback exact ray-cylinder check on server
      let bestT = wallDist;
      let hitTarget: string | null = null;
      let isHead = false;

      for (const target of room.players.values()) {
        if (target.socketId === shooter.socketId || !target.alive) continue;
        if (room.mode === 'team' && target.team === shooter.team) continue;

        const targetHeight = target.crouching ? 1.25 : 1.8;
        const headY = target.y + targetHeight - 0.25;
        const bodyCenter = { x: target.x, y: target.y + targetHeight * 0.5, z: target.z };

        // Project onto ray
        const vx = bodyCenter.x - origin.x;
        const vy = bodyCenter.y - origin.y;
        const vz = bodyCenter.z - origin.z;
        const proj = vx * dir.x + vy * dir.y + vz * dir.z;
        if (proj < 0.3 || proj > bestT) continue;

        const px = origin.x + dir.x * proj;
        const py = origin.y + dir.y * proj;
        const pz = origin.z + dir.z * proj;
        const horizDist = Math.hypot(px - target.x, pz - target.z);
        if (horizDist <= 0.52 && py >= target.y - 0.1 && py <= target.y + targetHeight + 0.2) {
          bestT = proj;
          hitTarget = target.socketId;
          isHead = Math.abs(py - headY) <= 0.26;
        }
      }
      if (hitTarget) {
        hitClaims.push({ targetSocketId: hitTarget, headshot: isHead });
      }
    }

    let snapshotChanged = false;
    let totalDamageDealt = 0;

    for (const claim of hitClaims) {
      const target = room.players.get(claim.targetSocketId);
      if (!target || !target.alive || target.socketId === shooter.socketId) continue;
      if (room.mode === 'team' && target.team === shooter.team) continue;

      // Verify line of sight wasn't occluded by wall
      const toTargetX = target.x - origin.x;
      const toTargetY = target.y + 1.0 - origin.y;
      const toTargetZ = target.z - origin.z;
      const targetDist = Math.hypot(toTargetX, toTargetY, toTargetZ);
      if (targetDist > spec.range + 1.5) continue;
      const losDir = {
        x: toTargetX / Math.max(0.001, targetDist),
        y: toTargetY / Math.max(0.001, targetDist),
        z: toTargetZ / Math.max(0.001, targetDist),
      };
      const occludeDist = raycastMapGeometry(origin, losDir, targetDist);
      if (occludeDist + 0.35 < targetDist) continue;

      const baseDmg = claim.headshot ? spec.damageHead : spec.damageBody;
      let remainingDmg = baseDmg;
      if (target.armor > 0) {
        const absorb = Math.min(target.armor, Math.round(baseDmg * 0.4));
        target.armor -= absorb;
        remainingDmg -= Math.round(absorb * 0.75);
      }
      target.hp = Math.max(0, target.hp - remainingDmg);
      totalDamageDealt += remainingDmg;
      snapshotChanged = true;

      const targetWs = this.getSocketWs(target.socketId);
      if (targetWs) {
        this.sendFn(targetWs, 'codm:damaged', {
          attackerPos: { x: shooter.x, z: shooter.z },
          hp: target.hp,
          armor: target.armor,
          damage: remainingDmg,
        });
      }

      const killed = target.hp <= 0;
      const shooterWs = this.getSocketWs(shooter.socketId);
      if (shooterWs) {
        this.sendFn(shooterWs, 'codm:hit_confirm', {
          headshot: claim.headshot,
          killed,
          damage: remainingDmg,
          victimUsername: target.username,
        });
      }

      if (killed) {
        target.alive = false;
        target.deaths += 1;
        target.streak = 0;
        target.respawnAt = now + RESPAWN_DELAY_MS;

        shooter.kills += 1;
        shooter.streak += 1;
        if (claim.headshot) shooter.headshots += 1;
        shooter.score += 100 + (claim.headshot ? 50 : 0) + (shooter.streak >= 3 ? 50 : 0);

        if (room.mode === 'team') {
          if (shooter.team === 'A') room.teamAScore += 1;
          else if (shooter.team === 'B') room.teamBScore += 1;
        }

        const killItem: CodmKillFeedItem = {
          id: crypto.randomUUID(),
          killerName: shooter.username,
          killerTeam: shooter.team,
          victimName: target.username,
          victimTeam: target.team,
          weaponId,
          headshot: claim.headshot,
          timestamp: now,
        };
        this.broadcastRoom(room, 'codm:killfeed', killItem);

        // Schedule server respawn
        const targetId = target.socketId;
        setTimeout(() => {
          const curRoom = this.rooms.get(room.id);
          const curTarget = curRoom?.players.get(targetId);
          if (!curRoom || !curTarget || curRoom.phase !== 'playing') return;
          if (!curTarget.alive) {
            const sp = this.pickSpawn(
              curTarget.team,
              curTarget.spawnIndex + Math.floor(Math.random() * 5)
            );
            curTarget.alive = true;
            curTarget.hp = 100;
            curTarget.armor = 50;
            curTarget.respawnAt = 0;
            curTarget.x = sp.x;
            curTarget.y = sp.y;
            curTarget.z = sp.z;
            curTarget.yaw = sp.yaw;
            const tws = this.getSocketWs(targetId);
            if (tws) {
              this.sendFn(tws, 'codm:respawned', {
                x: sp.x,
                y: sp.y,
                z: sp.z,
                yaw: sp.yaw,
              });
            }
            this.broadcastRoom(curRoom, 'codm:room_snapshot', this.toSnapshot(curRoom));
          }
        }, RESPAWN_DELAY_MS + 50);

        // Check win threshold
        if (room.mode === 'team') {
          if (room.teamAScore >= room.scoreLimit || room.teamBScore >= room.scoreLimit) {
            this.endMatch(room.id, `Score Limit (${room.scoreLimit}) Reached`);
            return;
          }
        } else if (shooter.kills >= room.scoreLimit) {
          this.endMatch(room.id, `Kill Limit (${room.scoreLimit}) Reached`);
          return;
        }
      }
    }

    if (snapshotChanged || totalDamageDealt > 0) {
      this.broadcastRoom(room, 'codm:room_snapshot', this.toSnapshot(room));
    }
  }

  public useStim(socketId: string): void {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room || room.phase !== 'playing') return;
    const player = room.players.get(socketId);
    if (!player || !player.alive) return;

    const now = Date.now();
    if (now - player.lastStimAt < 16_000) return;
    player.lastStimAt = now;
    player.hp = Math.min(100, player.hp + 45);
    player.armor = Math.min(50, player.armor + 15);
    this.broadcastRoom(room, 'codm:room_snapshot', this.toSnapshot(room));
  }
}
