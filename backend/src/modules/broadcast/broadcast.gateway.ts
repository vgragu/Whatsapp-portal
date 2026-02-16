import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server } from 'socket.io';

export let socketServer: Server | null = null;

@WebSocketGateway({
  cors: {
    origin: '*',
  },
  namespace: '/',         // ensure frontend connects correctly
})
export class BroadcastGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  afterInit() {
    console.log('🚀 Socket.IO Gateway initialized on port 3300');

    socketServer = this.server;

    this.server.on('connection', (client) => {
      console.log('🟢 Client connected:', client.id);
    });
  }

  handleConnection(client: any) {
    console.log(`🟢 Client connected: ${client.id}`);
  }

  handleDisconnect(client: any) {
    console.log(`🔴 Client disconnected: ${client.id}`);
  }

  emitJobEvent(event: string, data: any) {
    this.server.emit(event, data);
  }
}
