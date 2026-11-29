import type { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { verifyToken } from './auth.ts';
import { db } from './db.ts';

let ioInstance: Server | null = null;
const onlineSockets = new Map<number, Set<string>>();

export function initSocketServer(httpServer: HttpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: true,
      credentials: true,
    },
  });

  ioInstance.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) {
      return next(new Error('Authentication required'));
    }
    const decoded = verifyToken(token);
    if (!decoded) {
      return next(new Error('Invalid token'));
    }
    (socket as any).user = decoded;
    next();
  });

  ioInstance.on('connection', (socket) => {
    const user = (socket as any).user as { id: number; full_name: string };
    const userId = user.id;

    if (!onlineSockets.has(userId)) {
      onlineSockets.set(userId, new Set());
    }
    onlineSockets.get(userId)!.add(socket.id);
    socket.join(`user:${userId}`);

    db.prepare('UPDATE users SET online_status = 1, last_seen = CURRENT_TIMESTAMP WHERE id = ?').run(userId);
    ioInstance?.emit('presence:update', { userId, online: true });

    socket.on('disconnect', () => {
      const set = onlineSockets.get(userId);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) {
          onlineSockets.delete(userId);
          db.prepare('UPDATE users SET online_status = 0, last_seen = CURRENT_TIMESTAMP WHERE id = ?').run(userId);
          ioInstance?.emit('presence:update', { userId, online: false });
        }
      }
    });
  });

  return ioInstance;
}

export function isUserOnline(userId: number): boolean {
  const set = onlineSockets.get(userId);
  return Boolean(set && set.size > 0);
}

export function emitToUser(userId: number, event: string, payload: unknown) {
  ioInstance?.to(`user:${userId}`).emit(event, payload);
}

export function createAndEmitNotification(params: {
  userId: number;
  type: string;
  title: string;
  body: string;
  link?: string;
}) {
  const info = db
    .prepare(
      `INSERT INTO notifications (user_id, type, title, body, link, is_read)
       VALUES (?, ?, ?, ?, ?, 0)`
    )
    .run(params.userId, params.type, params.title, params.body, params.link || '');

  const notif = db.prepare('SELECT * FROM notifications WHERE id = ?').get(Number(info.lastInsertRowid));
  emitToUser(params.userId, 'notification:new', notif);
  return notif;
}
