'use client';

import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '@/store';

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
}

const SocketContext = createContext<SocketContextType>({ socket: null, isConnected: false });

export const useSocket = () => useContext(SocketContext);

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuthStore();
  const [isConnected, setIsConnected] = useState(false);
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    // Only connect if user is admin and we don't already have a connection
    if (user && user.role === 'admin' && !socket) {
      console.log('Initializing Socket Connection for Admin...');
      
      // Socket.IO lives at the server root; NEXT_PUBLIC_API_URL ends with /api
      const socketUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api').replace(/\/api\/?$/, '');
      const socketInstance = io(socketUrl, {
        withCredentials: true,
        transports: ['websocket', 'polling'],
      });

      socketInstance.on('connect', () => {
        console.log('✅ Socket connected');
        setIsConnected(true);
        socketInstance.emit('join_admin_room');
      });

      socketInstance.on('disconnect', () => {
        console.log('❌ Socket disconnected');
        setIsConnected(false);
      });

      socketInstance.on('new_complaint', (data) => {
        console.log('New Complaint:', data);
      });

      socketInstance.on('new_sos', (data) => {
        console.log('🚨 SOS ALERT:', data);
      });

      setSocket(socketInstance);
      
      // Cleanup logic inside the same useEffect that initializes
      return () => {
        console.log('Cleaning up Socket connection...');
        socketInstance.disconnect();
        setIsConnected(false);
      };
    }
  }, [user]); // Only re-run if the user object changes

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
}
