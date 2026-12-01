import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PublicState } from '../shared/types';
import { getSocket } from '../lib/socket';
import { api } from '../lib/api';

interface UseGameStateOptions {
  playerId?: string;
  fallbackPollMs?: number;
}

export function useGameState({ playerId, fallbackPollMs = 2000 }: UseGameStateOptions = {}) {
  const [state, setState] = useState<PublicState | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const receivedAtRef = useRef<number>(Date.now());
  const socketRef = useRef(getSocket());

  const applyState = useCallback((next: PublicState) => {
    receivedAtRef.current = Date.now();
    setState(next);
    setError(null);
  }, []);

  useEffect(() => {
    const socket = socketRef.current;
    let active = true;

    const onState = (next: PublicState) => {
      if (!active) return;
      applyState(next);
    };
    const onConnect = () => {
      setConnected(true);
      if (playerId) socket.emit('player:register', { playerId });
      api
        .state()
        .then((snapshot) => active && applyState(snapshot))
        .catch((err: Error) => active && setError(err.message));
    };
    const onDisconnect = () => setConnected(false);

    socket.on('state:update', onState);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    if (socket.connected) onConnect();

    const poll = window.setInterval(() => {
      if (!socket.connected) {
        api
          .state()
          .then((snapshot) => active && applyState(snapshot))
          .catch((err: Error) => active && setError(err.message));
      }
    }, fallbackPollMs);

    const heartbeat = window.setInterval(() => {
      if (playerId && socket.connected) socket.emit('player:heartbeat', { playerId });
    }, 15_000);

    return () => {
      active = false;
      socket.off('state:update', onState);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      window.clearInterval(poll);
      window.clearInterval(heartbeat);
    };
  }, [playerId, fallbackPollMs, applyState]);

  const self = useMemo(() => {
    if (!state || !playerId) return null;
    return state.players.find((player) => player.id === playerId) ?? null;
  }, [state, playerId]);

  return { state, self, connected, error, setState, receivedAt: receivedAtRef.current };
}
