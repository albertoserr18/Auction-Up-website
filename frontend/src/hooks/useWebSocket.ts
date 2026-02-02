"use client";

import { useEffect, useRef, useState, useCallback } from "react";

export type WebSocketEventType =
  | "auction_created"
  | "auction_updated"
  | "bid_placed"
  | "rating_created"
  | "rating_updated"
  | "rating_deleted"
  | "subscribed"
  | "unsubscribed"
  | "pong";

export interface WebSocketEvent {
  type: WebSocketEventType;
  data: any;
  timestamp: string;
}

export interface UseWebSocketOptions {
  token?: string | null;
  onMessage?: (event: WebSocketEvent) => void;
  onError?: (error: Event) => void;
  onOpen?: () => void;
  onClose?: () => void;
  autoConnect?: boolean;
}

export function useWebSocket(options: UseWebSocketOptions = {}) {
  const {
    token,
    onMessage,
    onError,
    onOpen,
    onClose,
    autoConnect = true,
  } = options;

  const [isConnected, setIsConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<WebSocketEvent | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 5;
  const reconnectDelay = 3000; // 3 seconds

  const API_BASE_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  // Convert https:// to wss:// and http:// to ws:// for WebSocket connections
  const wsUrl = API_BASE_URL
    .replace(/^https:\/\//, "wss://")
    .replace(/^http:\/\//, "ws://") + "/api/ws/";

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return; // Already connected
    }

    try {
      const url = token ? `${wsUrl}?token=${token}` : wsUrl;
      console.log("Connecting to WebSocket:", url);
      const ws = new WebSocket(url);

      ws.onopen = () => {
        console.log("WebSocket connected");
        setIsConnected(true);
        reconnectAttempts.current = 0;
        onOpen?.();

        // Subscribe to all auctions by default
        ws.send(
          JSON.stringify({
            action: "subscribe",
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const data: WebSocketEvent = JSON.parse(event.data);
          setLastMessage(data);
          onMessage?.(data);
        } catch (error) {
          console.error("Error parsing WebSocket message:", error);
        }
      };

      ws.onerror = (error) => {
        console.warn("WebSocket connection failed - this is non-critical:", {
          error,
          url,
          readyState: ws.readyState,
          API_BASE_URL,
        });
        // Note: Railway may not support WebSockets on default domains
        // The app will still work without WebSocket - just without real-time updates
        console.warn("App will continue to work, but real-time updates may not be available");
        onError?.(error);
      };

      ws.onclose = (event) => {
        console.log("WebSocket disconnected", {
          code: event.code,
          reason: event.reason,
          wasClean: event.wasClean,
        });
        setIsConnected(false);
        onClose?.();

        // Attempt to reconnect only if not a clean close
        if (event.code !== 1000 && reconnectAttempts.current < maxReconnectAttempts) {
          reconnectAttempts.current++;
          reconnectTimeoutRef.current = setTimeout(() => {
            console.log(
              `Attempting to reconnect (${reconnectAttempts.current}/${maxReconnectAttempts})...`
            );
            connect();
          }, reconnectDelay);
        } else if (reconnectAttempts.current >= maxReconnectAttempts) {
          console.warn("Max WebSocket reconnection attempts reached - continuing without real-time updates");
          console.warn("This is non-critical - the app will work normally, just without live updates");
        }
      };

      wsRef.current = ws;
    } catch (error) {
      console.error("Error creating WebSocket:", error);
    }
  }, [token, wsUrl, onMessage, onError, onOpen, onClose]);

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsConnected(false);
  }, []);

  const sendMessage = useCallback(
    (message: { action: string; auction_id?: number }) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify(message));
      } else {
        console.warn("WebSocket is not connected");
      }
    },
    []
  );

  const subscribeToAuction = useCallback(
    (auctionId: number) => {
      sendMessage({ action: "subscribe", auction_id: auctionId });
    },
    [sendMessage]
  );

  const unsubscribeFromAuction = useCallback(
    (auctionId: number) => {
      sendMessage({ action: "unsubscribe", auction_id: auctionId });
    },
    [sendMessage]
  );

  useEffect(() => {
    if (autoConnect) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [autoConnect, connect, disconnect]);

  // Reconnect when token changes
  useEffect(() => {
    if (autoConnect && token !== undefined) {
      disconnect();
      connect();
    }
  }, [token, autoConnect, connect, disconnect]);

  return {
    isConnected,
    lastMessage,
    connect,
    disconnect,
    sendMessage,
    subscribeToAuction,
    unsubscribeFromAuction,
  };
}

