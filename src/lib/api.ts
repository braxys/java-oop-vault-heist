import { LayerSpec } from '../shared/layers';
import {
  JoinResponse,
  PublicState,
  SabotageResponse,
  SabotageType,
  SubmitResponse,
} from '../shared/types';

export interface LayersResponse {
  layers: LayerSpec[];
  sources: Record<string, string>;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const hasServerMessage = Boolean(payload && typeof payload === 'object' && 'message' in payload);
    let message = hasServerMessage
      ? String((payload as { message?: unknown }).message)
      : `Request gagal (${response.status})`;

    // Tanpa body JSON dari backend = request tidak sampai ke Vault Heist.
    // Proxy Vite memberi 404 bila port tujuan dipakai aplikasi lain, dan 500
    // bila backend mati. Keduanya harus dijelaskan, bukan "Request gagal (500)".
    if (!hasServerMessage) {
      message =
        `Backend Vault Heist tidak terjangkau (HTTP ${response.status}). ` +
        'Jalankan `npm run dev` (memilih port bebas otomatis) atau `npm run build && npm start`, ' +
        'lalu buka URL frontend yang dicetak di terminal.';
    }

    throw new Error(message);
  }

  return payload as T;
}

export const api = {
  join(name: string, className: string): Promise<JoinResponse & { message: string }> {
    return request('/api/join', {
      method: 'POST',
      body: JSON.stringify({ name, className }),
    });
  },

  submit(playerId: string, layer: number, code: string): Promise<SubmitResponse> {
    return request('/api/submit', {
      method: 'POST',
      body: JSON.stringify({ playerId, layer, code }),
    });
  },

  sabotage(attackerId: string, targetId: string | null, type: SabotageType): Promise<SabotageResponse> {
    return request('/api/sabotage', {
      method: 'POST',
      body: JSON.stringify({ attackerId, targetId, type }),
    });
  },

  ackInjection(playerId: string, injectionId: string): Promise<{ success: boolean; consumed: boolean }> {
    return request('/api/sabotage/ack', {
      method: 'POST',
      body: JSON.stringify({ playerId, injectionId }),
    });
  },

  state(): Promise<PublicState> {
    return request('/api/state');
  },

  layers(): Promise<LayersResponse> {
    return request('/api/layers');
  },

  admin(
    action: 'start' | 'pause' | 'reset' | 'purge' | 'duration',
    key: string,
    minutes?: number,
  ): Promise<{ success: boolean; message: string }> {
    return request('/api/admin', {
      method: 'POST',
      headers: { 'x-admin-key': key },
      body: JSON.stringify({ action, minutes }),
    });
  },
};
