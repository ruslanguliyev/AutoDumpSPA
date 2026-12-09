import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Namespace, Socket } from 'socket.io';

import { AuthService } from '../auth/auth.service';
import type { JwtPayload } from '../auth/jwt.strategy';
import { getAllowedOrigins } from '../common/config/cors';

export const userRoom = (userId: string) => `user:${userId}`;

/** The token a client sends: `io('/chat', { auth: { token } })`, or `?token=` as a fallback. */
export function handshakeToken(client: Pick<Socket, 'handshake'>): string | null {
  const auth = client.handshake?.auth as { token?: unknown } | undefined;
  const fromAuth = typeof auth?.token === 'string' ? auth.token : null;
  const query = client.handshake?.query?.token;
  const fromQuery = typeof query === 'string' ? query : null;
  const token = (fromAuth ?? fromQuery ?? '').replace(/^Bearer\s+/i, '').trim();
  return token || null;
}

/**
 * Live chat delivery. A signed-in client connects to the /chat namespace with its JWT and is put
 * in its own room; the chat service pushes new messages and read receipts to both sides' rooms.
 * Sending goes through GraphQL, so the same checks and limits apply to every client.
 */
@WebSocketGateway({ namespace: '/chat', cors: { origin: getAllowedOrigins(), credentials: true } })
export class ChatGateway implements OnGatewayConnection {
  @WebSocketServer()
  server: Namespace;

  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly auth: AuthService,
  ) {}

  /** The user id behind a client's token, or null when it is missing, expired or revoked. */
  async authenticate(client: Pick<Socket, 'handshake'>): Promise<string | null> {
    const token = handshakeToken(client);
    if (!token) return null;
    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(token);
      const user = await this.auth.validateUserById(payload.sub);
      if (!user || (payload.tv ?? 0) !== user.tokenVersion) return null;
      return user.id;
    } catch {
      return null;
    }
  }

  async handleConnection(client: Socket): Promise<void> {
    const userId = await this.authenticate(client);
    if (!userId) {
      client.emit('chatError', { code: 'UNAUTHENTICATED' });
      client.disconnect(true);
      return;
    }
    await client.join(userRoom(userId));
    this.logger.debug(`Chat client ${client.id} joined as ${userId}`);
  }

  /** Sends an event to every open tab of these users. Safe before the server starts (tests). */
  emitToUsers(userIds: string[], event: string, payload: unknown): void {
    if (!this.server) return;
    for (const userId of new Set(userIds)) this.server.to(userRoom(userId)).emit(event, payload);
  }
}
