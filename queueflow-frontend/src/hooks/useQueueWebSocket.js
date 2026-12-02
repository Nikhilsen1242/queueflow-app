import { useEffect, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

const WS_URL = import.meta.env.VITE_WS_URL || 'http://localhost:8080/ws';

/**
 * Subscribes to real-time queue broadcasts for a given service centre via STOMP + SockJS.
 */
export function useQueueWebSocket(centreId, onQueueUpdate) {
  const [connectionState, setConnectionState] = useState('DISCONNECTED');
  const callbackRef = useRef(onQueueUpdate);
  callbackRef.current = onQueueUpdate;

  useEffect(() => {
    if (!centreId) {
      setConnectionState('DISCONNECTED');
      return undefined;
    }

    setConnectionState('CONNECTING');

    const client = new Client({
      webSocketFactory: () => new SockJS(WS_URL),
      reconnectDelay: 4000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        setConnectionState('LIVE');
        client.subscribe(`/topic/queue/${centreId}`, (message) => {
          try {
            const payload = JSON.parse(message.body);
            if (callbackRef.current) {
              callbackRef.current(payload);
            }
          } catch (err) {
            console.error('Failed to parse WebSocket queue payload:', err);
          }
        });
      },
      onDisconnect: () => {
        setConnectionState('DISCONNECTED');
      },
      onStompError: () => {
        setConnectionState('ERROR');
      },
      onWebSocketClose: () => {
        setConnectionState('RECONNECTING');
      },
    });

    client.activate();

    return () => {
      client.deactivate();
      setConnectionState('DISCONNECTED');
    };
  }, [centreId]);

  return { connectionState };
}
