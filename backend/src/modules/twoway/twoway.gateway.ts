import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  transports: ['websocket', 'polling'],
})
export class TwowayGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  // ============================================================
  // 🔥 BROADCAST NEW MESSAGE
  // ============================================================
  public sendNewMessage(conversationId: string, message: any) {
    console.log('📤 [Gateway] Broadcasting NEW message:', {
      conversationId,
      messageId: message?.id,
      content: message?.content,
      direction: message?.direction,
    });

    if (message.mediaUrl) {
      console.log("🖼 MEDIA MESSAGE:", {
        mediaType: message.mediaType,
        mediaUrl: message.mediaUrl,
      });
    }

    this.server.to(conversationId).emit('newMessage', {
      conversationId,
      message: {
        ...message,
        phoneNumber: message.senderId || message.phoneNumber,
        customerName: message.customerName,
        businessId: message.businessId,
        mediaUrl: message.mediaUrl,
        mediaType: message.mediaType,
      }
    });
    console.log(`📡 [Gateway] Emitted 'newMessage' to room: ${conversationId}`);

    if (message.businessId) {
      this.server.to(`tenant-${message.businessId}`).emit('newMessage', {
        conversationId,
        message: {
          ...message,
          phoneNumber: message.senderId || message.phoneNumber,
          customerName: message.customerName,
          businessId: message.businessId,
          mediaUrl: message.mediaUrl,
          mediaType: message.mediaType,
        }
      });
      console.log(`📡 [Gateway] Emitted 'newMessage' to tenant room: tenant-${message.businessId}`);
    }

  }


  // ============================================================
  // 🔥 STATUS UPDATE
  // ============================================================
  public sendStatusUpdate(
    conversationId: string,
    messageId: string,
    status: 'SENT' | 'DELIVERED' | 'READ',
  ) {
    console.log('📡 [Gateway] Status update broadcast:', {
      conversationId,
      messageId,
      status,
    });

    this.server.to(conversationId).emit('statusUpdate', {
      conversationId,
      messageId,
      status,
    });
  }

  // ============================================================
  // 🔥 TYPING INDICATOR
  // ============================================================
  public sendTyping(conversationId: string, typing: boolean, senderId: string) {
    if (!senderId) senderId = 'unknown';

    console.log('✍️ [Gateway] Typing broadcast:', {
      conversationId,
      typing,
      senderId,
    });

    this.server.to(conversationId).emit('typing', {
      conversationId,
      typing,
      senderId,
    });
  }

  // ============================================================
  // 🔥 DELETE MESSAGE
  // ============================================================
  public deleteMessage(conversationId: string, messageId: string) {
    console.log('🗑 [Gateway] Delete broadcast:', {
      conversationId,
      messageId,
    });

    this.server.to(conversationId).emit('deleteMessage', {
      conversationId,
      messageId,
    });
  }

  // ============================================================
  // CLIENT JOINS CONVERSATION ROOM
  // ============================================================
  @SubscribeMessage('joinConversation')
  handleJoinConversation(
    @MessageBody() data: { conversationId: string },
    @ConnectedSocket() client: Socket,
  ) {
    if (!data?.conversationId) return;

    client.join(data.conversationId);

    console.log(
      `👥 [Gateway] ${client.id} joined room: ${data.conversationId}`,
    );
  }

  // ============================================================
  // CLIENT JOINS TENANT ROOM (FOR GLOBAL UPDATES)
  // ============================================================
  @SubscribeMessage('joinTenant')
  handleJoinTenant(
    @MessageBody() data: { tenantId: string },
    @ConnectedSocket() client: Socket,
  ) {
    if (!data?.tenantId) return;

    client.join(`tenant-${data.tenantId}`);

    console.log(
      `🏢 [Gateway] ${client.id} joined TENANT room: tenant-${data.tenantId}`,
    );
  }

  // ============================================================
  // CLIENT SENDS NEW MESSAGE
  // ============================================================
  @SubscribeMessage('newMessage')
  handleIncomingNewMessage(
    @MessageBody() data: { conversationId: string; message: any },
    @ConnectedSocket() client: Socket,
  ) {
    console.log('📩 [Gateway] New message from client:', {
      clientId: client.id,
      conversationId: data?.conversationId,
      content: data?.message?.content,
    });

    if (!data?.conversationId || !data?.message) return;

    this.server.to(data.conversationId).emit('newMessage', {
      conversationId: data.conversationId,
      message: data.message,
    });
  }

  // ============================================================
  // CLIENT TYPING EVENT
  // ============================================================
  @SubscribeMessage('typing')
  handleTyping(
    @MessageBody()
    data: { conversationId: string; typing: boolean; senderId: string },
    @ConnectedSocket() client: Socket,
  ) {
    if (!data?.conversationId) return;

    const senderId = data.senderId || 'unknown';

    console.log('✍️ [Gateway] Typing event from client:', {
      clientId: client.id,
      conversationId: data.conversationId,
      typing: data.typing,
      senderId,
    });

    this.server.to(data.conversationId).emit('typing', {
      conversationId: data.conversationId,
      typing: data.typing,
      senderId,
    });
  }

  // ============================================================
  // DELETE MESSAGE
  // ============================================================
  @SubscribeMessage('deleteMessage')
  handleDeleteMessage(
    @MessageBody() data: { conversationId: string; messageId: string },
    @ConnectedSocket() client: Socket,
  ) {
    if (!data?.conversationId || !data?.messageId) return;

    console.log('🗑 [Gateway] deleteMessage from client:', {
      clientId: client.id,
      conversationId: data.conversationId,
      messageId: data.messageId,
    });

    this.server.to(data.conversationId).emit('deleteMessage', {
      conversationId: data.conversationId,
      messageId: data.messageId,
    });
  }

  // ============================================================
  // UPDATE STATUS
  // ============================================================
  @SubscribeMessage('updateStatus')
  handleStatusUpdate(
    @MessageBody()
    data: { conversationId: string; messageId: string; status: string },
    @ConnectedSocket() client: Socket,
  ) {
    if (!data?.conversationId || !data?.messageId) return;

    console.log('📡 [Gateway] updateStatus from client:', {
      clientId: client.id,
      conversationId: data.conversationId,
      messageId: data.messageId,
      status: data.status,
    });

    this.server.to(data.conversationId).emit('statusUpdate', {
      conversationId: data.conversationId,
      messageId: data.messageId,
      status: data.status,
    });
  }

  // ============================================================
  // CONNECT / DISCONNECT LOGGING
  // ============================================================
  handleConnection(client: Socket) {
    console.log('✅ [Gateway] Client connected:', client.id);
  }

  handleDisconnect(client: Socket) {
    console.log('❌ [Gateway] Client disconnected:', client.id);
  }
}
