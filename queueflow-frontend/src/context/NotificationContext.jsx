import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';

const NotificationContext = createContext(null);
const MAX_NOTIFICATIONS = 25;

function getStorageKey(userId) {
  return `queueflow_notifications_${userId}`;
}

function loadNotifications(userId) {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function NotificationProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const userId = isAuthenticated ? user?.id : null;
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    setNotifications(loadNotifications(userId));
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    try {
      localStorage.setItem(getStorageKey(userId), JSON.stringify(notifications));
    } catch {
      // ignore storage quota errors
    }
  }, [userId, notifications]);

  useEffect(() => {
    if (!userId) return undefined;

    const handleEvent = (event) => {
      const detail = event?.detail;
      if (!detail?.message) return;
      setNotifications((prev) => [
        {
          id: detail.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          message: detail.message,
          type: detail.type || 'info',
          createdAt: detail.createdAt || new Date().toISOString(),
          read: false,
        },
        ...prev,
      ].slice(0, MAX_NOTIFICATIONS));
    };

    window.addEventListener('queueflow:notification', handleEvent);
    return () => window.removeEventListener('queueflow:notification', handleEvent);
  }, [userId]);

  const markAsRead = useCallback((id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => (n.read ? n : { ...n, read: true })));
  }, []);

  const clearAll = useCallback(() => {
    setNotifications([]);
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        markAsRead,
        markAllRead,
        clearAll,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return ctx;
}
