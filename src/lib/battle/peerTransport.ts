import Peer from 'peerjs';
import type {DataConnection} from 'peerjs';
import {
  codeToPeerId,
  generateOperatorCode,
  generateRoomCode,
  isValidConnectableCode,
} from './socialStorage';
import type {BattlePlayerSnapshot} from './types';

export const PEER_CONNECT_TIMEOUT_MS = 15_000;

export interface PeerIdentityPayload {
  nickname: string;
  rankName: string;
  operatorCode: string;
  role: 'host' | 'guest';
  roomCode?: string;
}

export type PeerWireMessage =
  | {type: 'hello'; payload: PeerIdentityPayload}
  | {type: 'accept_challenge'; payload: PeerIdentityPayload}
  | {type: 'decline_challenge'}
  | {type: 'ready'; ready: boolean}
  | {type: 'start'; seed: number; totalChallenges: number}
  | {type: 'progress'; snapshot: BattlePlayerSnapshot}
  | {type: 'error_step'; snapshot: BattlePlayerSnapshot}
  | {type: 'finish'; snapshot: BattlePlayerSnapshot}
  | {type: 'rematch_ready'; ready: boolean}
  | {type: 'busy'}
  | {type: 'leave'};

export type PeerErrorKind =
  | 'no-webrtc'
  | 'invalid-code'
  | 'unavailable-id'
  | 'peer-unavailable'
  | 'timeout'
  | 'busy'
  | 'network'
  | 'disconnected'
  | 'unknown';

export interface PeerErrorInfo {
  kind: PeerErrorKind;
  message: string;
}

export function isWebRTCSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as {
    RTCPeerConnection?: unknown;
    webkitRTCPeerConnection?: unknown;
  };
  return Boolean(win.RTCPeerConnection || win.webkitRTCPeerConnection);
}

export function formatPeerError(kind: PeerErrorKind, detail?: string): PeerErrorInfo {
  switch (kind) {
    case 'no-webrtc':
      return {
        kind,
        message:
          'Este navegador não oferece suporte a WebRTC. Use Chrome, Edge, Firefox ou Safari atualizado.',
      };
    case 'invalid-code':
      return {
        kind,
        message:
          'Código inválido. Use o formato CW-XXXXXX (amigo) ou RM-XXXXXX (sala).',
      };
    case 'unavailable-id':
      return {
        kind,
        message:
          'Seu código anterior estava em uso no servidor público. Geramos uma variação nova automaticamente.',
      };
    case 'peer-unavailable':
      return {
        kind,
        message:
          'Código inexistente ou amigo offline no momento. Peça para ele abrir a aba Online e tente novamente.',
      };
    case 'timeout':
      return {
        kind,
        message:
          'Amigo offline ou sem resposta (tempo limite de 15s). Verifique o código e tente de novo.',
      };
    case 'busy':
      return {
        kind,
        message: 'Sala ocupada ou este jogador já está em outra batalha.',
      };
    case 'network':
      return {
        kind,
        message: `Não foi possível conectar ao servidor público de sinalização PeerJS.${
          detail ? ` (${detail})` : ''
        } A Batalha contra IA continua funcionando normalmente.`,
      };
    case 'disconnected':
      return {
        kind,
        message: 'Conexão perdida com o oponente.',
      };
    default:
      return {
        kind: 'unknown',
        message: detail
          ? `Falha na conexão online: ${detail}`
          : 'Erro inesperado na conexão online.',
      };
  }
}

export interface PeerSessionCallbacks {
  onRegistered?: (activeCode: string, peerId: string, regenerated: boolean) => void;
  onIncomingConnection?: (
    conn: DataConnection,
    identity: PeerIdentityPayload
  ) => void;
  onConnected?: (identity: PeerIdentityPayload, isHost: boolean) => void;
  onMessage?: (message: PeerWireMessage) => void;
  onDisconnected?: (reason: 'remote-close' | 'error') => void;
  onError?: (error: PeerErrorInfo) => void;
}

/**
 * Lightweight browser-only PeerJS session wrapper using the default public
 * PeerJS signaling server (no backend, no API keys, WebRTC direct data channel).
 */
export class PeerBattleSession {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private connectTimer: number | null = null;
  private destroyed = false;
  private inBattle = false;
  private callbacks: PeerSessionCallbacks;
  private isHostRole = false;

  constructor(callbacks: PeerSessionCallbacks) {
    this.callbacks = callbacks;
  }

  public setCallbacks(callbacks: PeerSessionCallbacks) {
    this.callbacks = callbacks;
  }

  public setInBattle(active: boolean) {
    this.inBattle = active;
  }

  public get hasActiveConnection(): boolean {
    return Boolean(this.conn && this.conn.open);
  }

  public get isHost(): boolean {
    return this.isHostRole;
  }

  private clearConnectTimer() {
    if (this.connectTimer !== null) {
      window.clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
  }

  private attachDataConnection(
    connection: DataConnection,
    expectIdentityAsHost: boolean,
    localIdentity: PeerIdentityPayload,
    connectAsGuest: boolean
  ) {
    this.conn = connection;
    this.isHostRole = expectIdentityAsHost;

    connection.on('data', (raw: unknown) => {
      if (this.destroyed || !raw || typeof raw !== 'object') return;
      const msg = raw as PeerWireMessage;
      if (msg.type === 'busy') {
        this.callbacks.onError?.(formatPeerError('busy'));
        this.closeConnection();
        return;
      }
      if (msg.type === 'hello') {
        this.clearConnectTimer();
        if (expectIdentityAsHost) {
          this.callbacks.onIncomingConnection?.(connection, msg.payload);
        } else {
          this.callbacks.onConnected?.(msg.payload, false);
        }
        return;
      }
      if (msg.type === 'accept_challenge') {
        this.clearConnectTimer();
        this.callbacks.onConnected?.(msg.payload, false);
        return;
      }
      if (msg.type === 'decline_challenge') {
        this.clearConnectTimer();
        this.callbacks.onError?.(
          formatPeerError('unknown', 'O oponente recusou o desafio.')
        );
        this.closeConnection();
        return;
      }
      this.callbacks.onMessage?.(msg);
    });

    connection.on('open', () => {
      if (this.destroyed) return;
      if (connectAsGuest) {
        this.send({type: 'hello', payload: localIdentity});
      }
    });

    connection.on('close', () => {
      if (this.destroyed) return;
      this.clearConnectTimer();
      if (this.conn === connection) {
        this.conn = null;
        this.callbacks.onDisconnected?.('remote-close');
      }
    });

    connection.on('error', () => {
      if (this.destroyed) return;
      this.clearConnectTimer();
      if (this.conn === connection) {
        this.conn = null;
        this.callbacks.onDisconnected?.('error');
      }
    });
  }

  /**
   * Registers a peer (either stable operator code CW-XXXXXX or room code RM-XXXXXX).
   * Handles "unavailable-id" collision automatically by generating a fresh code.
   */
  public register(
    desiredCode: string,
    mode: 'operator' | 'room',
    localIdentity: PeerIdentityPayload,
    onIncomingMode: 'auto-accept' | 'ask' = 'ask',
    attempt = 0
  ): void {
    this.destroy();
    this.destroyed = false;

    if (!isWebRTCSupported()) {
      this.callbacks.onError?.(formatPeerError('no-webrtc'));
      return;
    }

    const peerId = codeToPeerId(desiredCode);
    if (!peerId) {
      this.callbacks.onError?.(formatPeerError('invalid-code'));
      return;
    }

    let peer: Peer;
    try {
      peer = new Peer(peerId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : undefined;
      this.callbacks.onError?.(formatPeerError('network', msg));
      return;
    }
    this.peer = peer;

    peer.on('open', (openedId) => {
      if (this.destroyed) return;
      this.callbacks.onRegistered?.(desiredCode, openedId, attempt > 0);
    });

    peer.on('connection', (incoming) => {
      if (this.destroyed) return;
      if (this.inBattle || (this.conn && this.conn.open)) {
        incoming.on('open', () => {
          try {
            incoming.send({type: 'busy'} satisfies PeerWireMessage);
          } catch {
            // ignore
          }
          window.setTimeout(() => incoming.close(), 150);
        });
        return;
      }

      if (onIncomingMode === 'auto-accept') {
        this.isHostRole = true;
        this.conn = incoming;
        incoming.on('data', (raw: unknown) => {
          if (this.destroyed || !raw || typeof raw !== 'object') return;
          const msg = raw as PeerWireMessage;
          if (msg.type === 'hello') {
            this.send({
              type: 'accept_challenge',
              payload: {...localIdentity, role: 'host'},
            });
            this.callbacks.onConnected?.(msg.payload, true);
            return;
          }
          this.callbacks.onMessage?.(msg);
        });
        incoming.on('close', () => {
          if (this.destroyed) return;
          if (this.conn === incoming) {
            this.conn = null;
            this.callbacks.onDisconnected?.('remote-close');
          }
        });
        incoming.on('error', () => {
          if (this.destroyed) return;
          if (this.conn === incoming) {
            this.conn = null;
            this.callbacks.onDisconnected?.('error');
          }
        });
      } else {
        this.attachDataConnection(incoming, true, localIdentity, false);
      }
    });

    peer.on('error', (err) => {
      if (this.destroyed) return;
      const errType = (err as {type?: string}).type ?? '';
      if (errType === 'unavailable-id' && attempt < 2) {
        const nextCode =
          mode === 'room' ? generateRoomCode() : generateOperatorCode();
        this.callbacks.onError?.(formatPeerError('unavailable-id'));
        this.register(nextCode, mode, localIdentity, onIncomingMode, attempt + 1);
        return;
      }
      if (errType === 'peer-unavailable') {
        this.clearConnectTimer();
        this.callbacks.onError?.(formatPeerError('peer-unavailable'));
        return;
      }
      if (
        errType === 'network' ||
        errType === 'server-error' ||
        errType === 'socket-error' ||
        errType === 'socket-closed'
      ) {
        this.callbacks.onError?.(formatPeerError('network', err.message));
        return;
      }
      this.callbacks.onError?.(formatPeerError('unknown', err.message));
    });
  }

  /**
   * Connects to a target Room (RM-XXXXXX) or saved Friend operator code (CW-XXXXXX)
   * with a strict 15-second timeout.
   */
  public connectToCode(
    targetCode: string,
    localIdentity: PeerIdentityPayload
  ): void {
    if (!isWebRTCSupported()) {
      this.callbacks.onError?.(formatPeerError('no-webrtc'));
      return;
    }
    if (!isValidConnectableCode(targetCode)) {
      this.callbacks.onError?.(formatPeerError('invalid-code'));
      return;
    }
    const targetPeerId = codeToPeerId(targetCode);
    if (!targetPeerId) {
      this.callbacks.onError?.(formatPeerError('invalid-code'));
      return;
    }

    const startDial = () => {
      if (this.destroyed || !this.peer) return;
      this.closeConnection();
      this.isHostRole = false;

      const conn = this.peer.connect(targetPeerId, {reliable: true});
      this.attachDataConnection(
        conn,
        false,
        {...localIdentity, role: 'guest'},
        true
      );

      this.clearConnectTimer();
      this.connectTimer = window.setTimeout(() => {
        if (this.destroyed) return;
        if (!this.conn || !this.conn.open) {
          this.closeConnection();
          this.callbacks.onError?.(formatPeerError('timeout'));
        }
      }, PEER_CONNECT_TIMEOUT_MS);
    };

    if (!this.peer || this.peer.destroyed) {
      let guestPeer: Peer;
      try {
        guestPeer = new Peer();
      } catch (err) {
        const msg = err instanceof Error ? err.message : undefined;
        this.callbacks.onError?.(formatPeerError('network', msg));
        return;
      }
      this.peer = guestPeer;
      guestPeer.on('open', () => {
        if (!this.destroyed) startDial();
      });
      guestPeer.on('error', (err) => {
        if (this.destroyed) return;
        this.clearConnectTimer();
        const errType = (err as {type?: string}).type ?? '';
        if (errType === 'peer-unavailable') {
          this.callbacks.onError?.(formatPeerError('peer-unavailable'));
        } else if (
          errType === 'network' ||
          errType === 'server-error' ||
          errType === 'socket-error' ||
          errType === 'socket-closed'
        ) {
          this.callbacks.onError?.(formatPeerError('network', err.message));
        } else {
          this.callbacks.onError?.(formatPeerError('unknown', err.message));
        }
      });
    } else if (this.peer.open) {
      startDial();
    } else {
      this.peer.once('open', () => {
        if (!this.destroyed) startDial();
      });
    }
  }

  public acceptIncoming(
    conn: DataConnection,
    localIdentity: PeerIdentityPayload,
    remoteIdentity: PeerIdentityPayload
  ) {
    this.conn = conn;
    this.isHostRole = true;
    this.send({
      type: 'accept_challenge',
      payload: {...localIdentity, role: 'host'},
    });
    this.callbacks.onConnected?.(remoteIdentity, true);
  }

  public declineIncoming(conn: DataConnection) {
    try {
      conn.send({type: 'decline_challenge'} satisfies PeerWireMessage);
    } catch {
      // ignore
    }
    window.setTimeout(() => conn.close(), 100);
    if (this.conn === conn) {
      this.conn = null;
    }
  }

  public send(message: PeerWireMessage): boolean {
    if (!this.conn || !this.conn.open) return false;
    try {
      this.conn.send(message);
      return true;
    } catch {
      return false;
    }
  }

  public closeConnection() {
    this.clearConnectTimer();
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore
      }
      this.conn = null;
    }
    this.inBattle = false;
  }

  public destroy() {
    this.destroyed = true;
    this.closeConnection();
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
  }
}
