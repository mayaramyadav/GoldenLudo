'use client';

import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  deleteDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { PlayerColor } from './themes';
import {
  GameMode,
  LudoGameState,
  PlayerSeat,
  createInitialGameState,
  generateRoomCode,
  getSeatsForCount,
} from './ludo-engine';
import { sanitizeDisplayName } from './storage-sync';
import {
  AvatarSelectionId,
  getBotAvatarId,
  sanitizeAvatarId,
  sanitizeAvatarPhotoUrl,
} from './avatars';

export interface RoomReaction {
  id: string;
  senderUid: string;
  senderName: string;
  emote: string;
  label: string;
  sentAt: number;
}

export interface RoomChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderColor: PlayerColor;
  text: string;
  sentAt: number;
}

export interface GameRoomDoc {
  code: string;
  hostUid: string;
  mode: GameMode;
  visibility: 'public' | 'private';
  status: 'waiting' | 'playing' | 'finished';
  maxPlayers: 2 | 4;
  playerUids: string[];
  players: PlayerSeat[];
  gameState: LudoGameState;
  reaction?: RoomReaction;
  chatMessages?: RoomChatMessage[];
}

export async function createMultiplayerRoom(params: {
  hostUid: string;
  hostName: string;
  hostAvatarId?: AvatarSelectionId;
  hostAvatarUrl?: string;
  mode: GameMode;
  visibility: 'public' | 'private';
  maxPlayers: 2 | 4;
}): Promise<GameRoomDoc> {
  const code = generateRoomCode();
  const resolvedMax: 2 | 4 = params.mode === 'team' ? 4 : params.maxPlayers;
  const seatColors = getSeatsForCount(resolvedMax);
  const hostSeat: PlayerSeat = {
    uid: params.hostUid,
    name: sanitizeDisplayName(params.hostName),
    color: seatColors[0],
    isBot: false,
    ready: true,
    avatarId: sanitizeAvatarId(params.hostAvatarId),
    avatarUrl: sanitizeAvatarPhotoUrl(params.hostAvatarUrl),
  };
  const initialState = createInitialGameState(params.mode, seatColors);

  const roomDoc: GameRoomDoc = {
    code,
    hostUid: params.hostUid,
    mode: params.mode,
    visibility: params.visibility,
    status: 'waiting',
    maxPlayers: resolvedMax,
    playerUids: [params.hostUid],
    players: [hostSeat],
    gameState: initialState,
    chatMessages: [],
  };

  const roomRef = doc(db, 'rooms', code);
  try {
    await setDoc(roomRef, {
      ...roomDoc,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return roomDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${code}`);
  }
}

export async function joinRoomByCode(
  rawCode: string,
  uid: string,
  displayName: string,
  avatarId?: AvatarSelectionId,
  avatarUrl?: string
): Promise<{ room: GameRoomDoc | null; error?: string }> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 6) {
    return { room: null, error: 'Enter a valid 6-character room code.' };
  }

  const roomRef = doc(db, 'rooms', code);
  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) {
        return { room: null, error: `Room ${code} was not found.` };
      }
      const data = snap.data() as GameRoomDoc;
      if (data.playerUids.includes(uid)) {
        return { room: data };
      }
      if (data.status !== 'waiting') {
        return { room: null, error: 'This match is already in progress.' };
      }
      if (data.players.length >= data.maxPlayers) {
        return { room: null, error: 'This room is already full.' };
      }

      const seatColors = getSeatsForCount(data.maxPlayers);
      const takenColors = new Set(data.players.map((p) => p.color));
      const openColor =
        seatColors.find((c) => !takenColors.has(c)) || seatColors[data.players.length];

      const newSeat: PlayerSeat = {
        uid,
        name: sanitizeDisplayName(displayName),
        color: openColor,
        isBot: false,
        ready: true,
        avatarId: sanitizeAvatarId(avatarId),
        avatarUrl: sanitizeAvatarPhotoUrl(avatarUrl),
      };

      const nextPlayers = [...data.players, newSeat];
      const nextUids = [...data.playerUids, uid];

      tx.update(roomRef, {
        players: nextPlayers,
        playerUids: nextUids,
        updatedAt: serverTimestamp(),
      });

      return {
        room: {
          ...data,
          players: nextPlayers,
          playerUids: nextUids,
        },
      };
    });
    return result;
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.UPDATE, `rooms/${code}`);
    }
    return { room: null, error: 'Unable to join room. Please check your connection.' };
  }
}

export async function findOrCreateQuickMatch(params: {
  uid: string;
  displayName: string;
  avatarId?: AvatarSelectionId;
  avatarUrl?: string;
  mode: GameMode;
  maxPlayers: 2 | 4;
}): Promise<GameRoomDoc> {
  const resolvedMax: 2 | 4 = params.mode === 'team' ? 4 : params.maxPlayers;
  try {
    const q = query(
      collection(db, 'rooms'),
      where('visibility', '==', 'public'),
      where('status', '==', 'waiting'),
      limit(12)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const candidate = d.data() as GameRoomDoc;
      if (
        candidate.mode === params.mode &&
        candidate.maxPlayers === resolvedMax &&
        candidate.players.length < candidate.maxPlayers &&
        !candidate.playerUids.includes(params.uid)
      ) {
        const joined = await joinRoomByCode(
          candidate.code,
          params.uid,
          params.displayName,
          params.avatarId,
          params.avatarUrl
        );
        if (joined.room) return joined.room;
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.LIST, 'rooms');
    }
  }

  return createMultiplayerRoom({
    hostUid: params.uid,
    hostName: params.displayName,
    hostAvatarId: params.avatarId,
    hostAvatarUrl: params.avatarUrl,
    mode: params.mode,
    visibility: 'public',
    maxPlayers: resolvedMax,
  });
}

export async function startMultiplayerMatch(
  room: GameRoomDoc,
  fillEmptyWithBots: boolean
): Promise<void> {
  const roomRef = doc(db, 'rooms', room.code);
  const resolvedMax: 2 | 4 = room.mode === 'team' ? 4 : room.maxPlayers;
  const seatColors = getSeatsForCount(resolvedMax);
  const botNames = ['Baron Vance', 'Lady Aurelia', 'Duke Sterling', 'Countess Mira'];
  const nextPlayers: PlayerSeat[] = [...room.players];

  if (fillEmptyWithBots || room.mode === 'team') {
    const taken = new Set(nextPlayers.map((p) => p.color));
    let botIdx = 0;
    for (const color of seatColors) {
      if (!taken.has(color) && nextPlayers.length < resolvedMax) {
        const botName = botNames[botIdx % botNames.length];
        nextPlayers.push({
          uid: `bot-${color}`,
          name: botName,
          color,
          isBot: true,
          difficulty: 'tactical',
          ready: true,
          avatarId: getBotAvatarId(botName, botIdx),
          avatarUrl: '',
        });
        botIdx++;
      }
    }
  }

  const activeColors = nextPlayers.map((p) => p.color);
  const initialState = createInitialGameState(room.mode, activeColors);

  try {
    await updateDoc(roomRef, {
      players: nextPlayers,
      status: 'playing',
      gameState: initialState,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${room.code}`);
  }
}

export async function commitOnlineGameState(
  roomCode: string,
  nextState: LudoGameState,
  finished: boolean
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomCode);
  try {
    await updateDoc(roomRef, {
      gameState: nextState,
      status: finished ? 'finished' : 'playing',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomCode}`);
  }
}

export async function sendRoomReaction(
  roomCode: string,
  senderUid: string,
  senderName: string,
  emote: string,
  label: string
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomCode);
  try {
    await updateDoc(roomRef, {
      reaction: {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderUid,
        senderName: sanitizeDisplayName(senderName),
        emote: emote.slice(0, 8),
        label: label.slice(0, 32),
        sentAt: Date.now(),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomCode}`);
  }
}

export async function sendRoomChatMessage(
  roomCode: string,
  existingMessages: RoomChatMessage[] | undefined,
  senderUid: string,
  senderName: string,
  senderColor: PlayerColor,
  rawText: string
): Promise<void> {
  const cleaned = rawText.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!cleaned) return;
  const roomRef = doc(db, 'rooms', roomCode);
  const nextMsg: RoomChatMessage = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    senderUid,
    senderName: sanitizeDisplayName(senderName),
    senderColor,
    text: cleaned,
    sentAt: Date.now(),
  };
  const nextFeed = [...(existingMessages || []), nextMsg].slice(-20);
  try {
    await updateDoc(roomRef, {
      chatMessages: nextFeed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomCode}`);
  }
}

export async function leaveWaitingRoom(room: GameRoomDoc, uid: string): Promise<void> {
  const roomRef = doc(db, 'rooms', room.code);
  try {
    if (room.hostUid === uid && room.status === 'waiting') {
      await deleteDoc(roomRef);
      return;
    }
    if (room.status === 'waiting') {
      await updateDoc(roomRef, {
        players: room.players.filter((p) => p.uid !== uid),
        playerUids: room.playerUids.filter((id) => id !== uid),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Best-effort leave
  }
}

export function subscribeToRoom(
  roomCode: string,
  onRoomUpdate: (room: GameRoomDoc | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const roomRef = doc(db, 'rooms', roomCode);
  return onSnapshot(
    roomRef,
    (snap) => {
      if (!snap.exists()) {
        onRoomUpdate(null);
        return;
      }
      onRoomUpdate(snap.data() as GameRoomDoc);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.GET, `rooms/${roomCode}`);
    }
  );
}
