export interface FriendEntry {
  id: string;
  /** Visible short code (CW-XXXXXX) */
  code: string;
  /** Display name saved locally or pulled from Google profile */
  name: string;
  addedAt: string;
  /** Optional Firebase Auth UID when linked to a cloud profile */
  uid?: string;
  photoURL?: string | null;
  rankName?: string;
  xp?: number;
}

export interface SocialState {
  version: 1;
  /** Stable operator code (CW-XXXXXX) persisted locally */
  operatorCode: string;
  /** Editable battle nickname (no personal data required) */
  nickname: string;
  friends: FriendEntry[];
}

export const SOCIAL_STORAGE_KEY = 'cyberwar-social-v1';

const SAFE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const OPERATOR_CODE_PREFIX = 'CW-';
export const ROOM_CODE_PREFIX = 'RM-';
export const OPERATOR_PEER_PREFIX = 'cyberwar-op-';
export const ROOM_PEER_PREFIX = 'cyberwar-rm-';

export function generateShortSuffix(length = 6): string {
  let result = '';
  for (let i = 0; i < length; i += 1) {
    result += SAFE_CHARS[Math.floor(Math.random() * SAFE_CHARS.length)];
  }
  return result;
}

export function generateOperatorCode(): string {
  return `${OPERATOR_CODE_PREFIX}${generateShortSuffix(6)}`;
}

export function generateRoomCode(): string {
  return `${ROOM_CODE_PREFIX}${generateShortSuffix(6)}`;
}

export function normalizeCodeInput(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function isValidOperatorCode(raw: string): boolean {
  const code = normalizeCodeInput(raw);
  return /^CW-[A-Z0-9]{6}$/.test(code);
}

export function isValidRoomCode(raw: string): boolean {
  const code = normalizeCodeInput(raw);
  return /^RM-[A-Z0-9]{6}$/.test(code);
}

export function isValidConnectableCode(raw: string): boolean {
  return isValidOperatorCode(raw) || isValidRoomCode(raw);
}

export function codeToPeerId(rawCode: string): string | null {
  const code = normalizeCodeInput(rawCode);
  if (isValidOperatorCode(code)) {
    return `${OPERATOR_PEER_PREFIX}${code.slice(OPERATOR_CODE_PREFIX.length)}`;
  }
  if (isValidRoomCode(code)) {
    return `${ROOM_PEER_PREFIX}${code.slice(ROOM_CODE_PREFIX.length)}`;
  }
  return null;
}

export function createInitialSocialState(): SocialState {
  return {
    version: 1,
    operatorCode: generateOperatorCode(),
    nickname: 'Operador',
    friends: [],
  };
}

export function loadSocialState(): SocialState {
  if (typeof window === 'undefined') {
    return createInitialSocialState();
  }
  try {
    const raw = window.localStorage.getItem(SOCIAL_STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialSocialState();
      saveSocialState(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<SocialState>;
    const operatorCode =
      typeof parsed.operatorCode === 'string' &&
      isValidOperatorCode(parsed.operatorCode)
        ? normalizeCodeInput(parsed.operatorCode)
        : generateOperatorCode();
    const nickname =
      typeof parsed.nickname === 'string' && parsed.nickname.trim().length > 0
        ? parsed.nickname.trim().slice(0, 20)
        : 'Operador';
    const friends: FriendEntry[] = Array.isArray(parsed.friends)
      ? parsed.friends
          .filter(
            (item): item is FriendEntry =>
              Boolean(item) &&
              typeof item.id === 'string' &&
              typeof item.code === 'string' &&
              isValidOperatorCode(item.code) &&
              typeof item.name === 'string'
          )
          .map((item) => ({
            id: item.id,
            code: normalizeCodeInput(item.code),
            name: item.name.trim().slice(0, 24) || item.code,
            addedAt:
              typeof item.addedAt === 'string'
                ? item.addedAt
                : new Date().toISOString(),
            ...(typeof item.uid === 'string' ? {uid: item.uid} : {}),
            ...(item.photoURL !== undefined ? {photoURL: item.photoURL} : {}),
            ...(typeof item.rankName === 'string' ? {rankName: item.rankName} : {}),
            ...(typeof item.xp === 'number' && Number.isFinite(item.xp)
              ? {xp: Math.max(0, Math.floor(item.xp))}
              : {}),
          }))
      : [];

    const state: SocialState = {
      version: 1,
      operatorCode,
      nickname,
      friends,
    };
    saveSocialState(state);
    return state;
  } catch {
    return createInitialSocialState();
  }
}

export function saveSocialState(state: SocialState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOCIAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private mode errors gracefully
  }
}

export function sanitizeNickname(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 20);
  return cleaned || 'Operador';
}
