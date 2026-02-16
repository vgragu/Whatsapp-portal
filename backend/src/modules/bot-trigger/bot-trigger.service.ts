import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBotTriggerDto } from './dto/create-bot-trigger.dto';
import { UpdateBotTriggerDto } from './dto/update-bot-trigger.dto';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { MessageService } from 'src/message/message.service';
import { TwowayGateway } from '../twoway/twoway.gateway';
import { ConversationService } from '../conversation/conversation.service';
import { BotSession } from '@prisma/client';

/** ============================================================
 * FINAL CORRECT RESULT TYPE — NULL SAFE, MATCHES PRISMA OUTPUT
 * ============================================================ */
export interface InboundTriggerResult {
  id: string;
  keyword: string | null;       // ← Prisma returns null sometimes
  message: string | null;       // ← Also may be null
  type: string | null;          // ← If nullable in DB (safe)
  flowJson: any;
  botFlowId: string;
  botFlow: any;
  session: BotSession;
}

@Injectable()
export class BotTriggerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly whatsAppService: WhatsAppService,
    private readonly messageService: MessageService,
    private readonly gateway: TwowayGateway,
    private readonly conversationService: ConversationService,
  ) { }

  /* ============================================================
     CREATE TRIGGER
  ============================================================ */
  async create(dto: CreateBotTriggerDto) {
    return this.prisma.botTrigger.create({
      data: {
        botFlowId: dto.botFlowId,
        businessId: dto.businessId,
        type: dto.type,
        keyword: dto.keyword,
        message: dto.message || '',
        status: dto.status ?? true,
      },
    });
  }

  /* ============================================================
     GET ALL TRIGGERS FOR BUSINESS
  ============================================================ */
  async findAllByBusiness(businessId: string) {
    return this.prisma.botTrigger.findMany({
      where: {
        businessId,
        OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
      },
      include: { messageLinks: true },
    });
  }

  /* ============================================================
     FIND ONE TRIGGER
  ============================================================ */
  async findOne(id: string) {
    return this.prisma.botTrigger.findFirst({
      where: {
        id,
        OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
      },
      include: { messageLinks: true },
    });
  }

  /* ============================================================
     UPDATE TRIGGER
  ============================================================ */
  async update(id: string, dto: UpdateBotTriggerDto) {
    // Sanitize DTO: Prisma will throw if we pass fields not in the schema
    const { responseText, nextStepId, ...data } = dto as any;

    return this.prisma.botTrigger.update({
      where: { id },
      data: data,
    });
  }

  /* ============================================================
     DELETE TRIGGER
  ============================================================ */
  async remove(id: string) {
    return this.prisma.botTrigger.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  /* ============================================================
     MATCH INBOUND MESSAGE TO TRIGGER
  ============================================================ */
  async findMatchingTriggers(businessId: string, text: string) {
    console.log("\n🔍 Checking Bot Triggers...");
    console.log("➡️ businessId:", businessId);
    console.log("➡️ inbound text:", text);

    const triggers = await this.prisma.botTrigger.findMany({
      where: {
        businessId,
        keyword: text,
        status: true,
        OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
      },
      select: {
        id: true,
        keyword: true,
        message: true,
        type: true,
        flowJson: true,
        botFlowId: true,
      },
    });

    console.log("📌 DB Trigger Query Result:", triggers);

    if (triggers.length === 0) {
      console.log("❌ No matching triggers found");
      return [];
    }

    const botFlowIds = triggers.map((t) => t.botFlowId);
    const botFlows = await this.prisma.botFlow.findMany({
      where: { id: { in: botFlowIds } },
    });

    console.log("📌 Loaded BotFlows:", botFlows);

    return triggers.map((t) => ({
      ...t,
      botFlow: botFlows.find((b) => b.id === t.botFlowId),
    }));
  }


  /* ============================================================
     START BOT FLOW SESSION
  ============================================================ */
  async startFlow(userId: string, trigger: any, startNodeId?: string): Promise<BotSession> {
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

    return this.prisma.botSession.create({
      data: {
        userId,
        botId: trigger.botFlow.botId,
        botFlowId: trigger.botFlowId,
        context: {},
        expiresAt: expires,
        currentNode: startNodeId || trigger.botFlow.flowJson?.startNode || 'start',
      } as any,
    });
  }

  /* ============================================================
     PROCESS INBOUND MESSAGE: MATCH TRIGGER & START FLOW
  ============================================================ */
  async processInboundMessage(
    businessId: string,
    userId: string,
    messageContent: string,
  ): Promise<InboundTriggerResult[]> {

    console.log("\n🤖 BOT ENGINE START");
    console.log("➡️ businessId:", businessId);
    console.log("➡️ userId (Original):", userId);

    // 1️⃣ NORMALIZE PHONE NUMBER
    let normalizedUser = userId.replace(/\D/g, '');
    if (normalizedUser.length === 10) {
      normalizedUser = '91' + normalizedUser;
    }
    if (normalizedUser.length > 12) {
      normalizedUser = normalizedUser.slice(-12);
    }

    console.log("➡️ userId (Normalized):", normalizedUser);
    console.log("➡️ message:", messageContent);

    const triggers = await this.findMatchingTriggers(businessId, messageContent);

    console.log("🎯 Matched Triggers Count:", triggers.length);

    const results: InboundTriggerResult[] = [];

    for (const trigger of triggers) {
      console.log("\n⚡ TRIGGER MATCHED:", trigger.id, "TYPE:", trigger.type);

      // ====================================================
      // A) AUTO_REPLY - Send Message & Stop
      // ====================================================
      if (trigger.type === 'auto_reply') {
        const replyText = trigger.message;
        if (replyText) {
          console.log("📤 Sending Auto-Reply:", replyText);

          // 1. Send to WhatsApp
          await this.whatsAppService.sendTextMessage(normalizedUser, replyText, businessId);

          // 2. Save "OUTBOUND" message to DB and Socket
          // We need conversationId. Let's fetch key.
          const conv = await this.conversationService.findByPhoneNumber(normalizedUser, businessId);
          if (conv) {
            const saved = await this.messageService.create(conv.id, {
              content: replyText,
              direction: 'OUTBOUND',
              senderId: 'BOT_AUTO_REPLY'
            });
            this.gateway.sendNewMessage(conv.id, saved);
          }
        }
        // Don't create session
        continue;
      }

      // ====================================================
      // B) TRIGGER (FLOW) - Start Session & Send First Node
      // ====================================================
      if (!trigger.botFlow) {
        console.log("❌ NO botFlow found inside trigger!");
        continue;
      }

      console.log("🧠 Starting bot session for botId:", trigger.botFlow.botId);

      // 1. PRE-CALCULATE START NODE using EDGES
      const flowJson = trigger.botFlow.flowJson as any;
      let currentNodeId = flowJson?.startNode || 'start';

      // Index nodes by ID for quick lookup
      let nodes = Array.isArray(flowJson.nodes)
        ? flowJson.nodes.reduce((acc: any, n: any) => ({ ...acc, [n.id]: n }), {})
        : flowJson.nodes;

      let currentNode = nodes?.[currentNodeId];

      // SKIP LOGIC: If node is "start" or labeled "Start", find target via EDGES
      let edges = Array.isArray(flowJson.edges) ? flowJson.edges : [];

      // Helper to find next node ID from edges
      const getNextNodeId = (sourceId: string) => {
        const edge = edges.find((e: any) => e.source === sourceId);
        return edge ? edge.target : null;
      };

      if (currentNode && (currentNode.id === 'start' || currentNode.data?.label === 'Start')) {
        const nextNodeId = getNextNodeId(currentNodeId);
        if (nextNodeId) {
          console.log(`⏩ Skipping 'Start' node '${currentNodeId}' -> '${nextNodeId}' (via Edge)`);
          currentNodeId = nextNodeId;
          currentNode = nodes?.[currentNodeId];
        }
      }

      // 2. CREATE SESSION AT EFFECTIVE NODE
      const session = await this.startFlow(normalizedUser, trigger, currentNodeId);
      console.log("📦 Session created:", session.id, "at node:", currentNodeId);

      results.push({ ...trigger, session });

      // ====================================================
      // 3. MESSAGE CHAINING LOOP (Auto-Advance)
      // ====================================================
      let currentFlowId = trigger.botFlowId;
      let shouldContinue = true;
      let loopCount = 0;
      const MAX_LOOPS = 10;

      while (shouldContinue && currentNode && loopCount < MAX_LOOPS) {
        loopCount++;

        // A) Node Data
        const nodeType = currentNode.type || 'message';
        const data = currentNode.data || {};
        const replyText = data.text || currentNode.message;
        const options = currentNode.options || data.options;
        const isArray = Array.isArray(options);
        const optionKeys = isArray ? options.map((o: any) => o.text || o.title) : (options ? Object.keys(options) : []);
        const hasOptions = optionKeys.length > 0;

        // B) Handle "Trigger Flow" Node
        if (nodeType === 'trigger' || nodeType === 'flowTrigger') {
          const targetFlowId = data.flowData?.flowId || data.flowId || data.botFlowId;
          if (targetFlowId && targetFlowId !== currentFlowId) {
            const nextFlow = await this.prisma.botFlow.findUnique({ where: { id: targetFlowId } });
            if (nextFlow) {
              console.log(`🔀 Switching Flow: ${currentFlowId} -> ${nextFlow.id}`);
              currentFlowId = nextFlow.id;
              const nextFlowJson = nextFlow.flowJson as any;
              nodes = Array.isArray(nextFlowJson.nodes)
                ? nextFlowJson.nodes.reduce((acc: any, n: any) => ({ ...acc, [n.id]: n }), {})
                : nextFlowJson.nodes;
              edges = Array.isArray(nextFlowJson.edges) ? nextFlowJson.edges : [];

              // Update session to new flow
              await this.prisma.botSession.update({
                where: { id: session.id },
                data: { botFlowId: currentFlowId } as any
              });

              // Jump to start of new flow
              currentNodeId = 'start';
              currentNode = nodes[currentNodeId];
              continue;
            }
          }
        }

        // C) Skip Logic for Start Node
        if (nodeType === 'start' || currentNode.id === 'start' || data.label === 'Start') {
          const nextId = getNextNodeId(currentNodeId);
          if (nextId) {
            currentNodeId = nextId;
            currentNode = nodes[currentNodeId];
            continue;
          }
        }

        // D) Send appropriate message type
        try {
          if (nodeType === 'message' || nodeType === 'messageOptions' || nodeType === 'userInput') {
            const interpolatedText = this.interpolate(replyText, session.context);
            if (hasOptions) {
              const buttonMap = isArray
                ? options.reduce((acc: any, o: any) => ({ ...acc, [o.text || o.title]: o.text || o.title }), {})
                : options;

              if (optionKeys.length <= 3) {
                await this.whatsAppService.sendInteractiveButtons(normalizedUser, interpolatedText, buttonMap, businessId);
              } else {
                const rows = optionKeys.map((key) => ({ id: key, title: key.substring(0, 24), description: '' }));
                await this.whatsAppService.sendInteractiveList(normalizedUser, interpolatedText, 'Select Option', [{ title: 'Menu', rows }], businessId);
              }
              shouldContinue = false;
            } else if (interpolatedText) {
              await this.whatsAppService.sendTextMessage(normalizedUser, interpolatedText, businessId);
            }

            // If it's a userInput node, we STOP and wait for next message
            if (nodeType === 'userInput') {
              shouldContinue = false;
            }
          } else if (['image', 'video', 'audio', 'document'].includes(nodeType)) {
            const interpolatedCaption = this.interpolate(data.caption || '', session.context);

          } else if (nodeType === 'template') {
            await this.whatsAppService.sendTemplateMessage(normalizedUser, data.templateData?.name || data.templateName, 'en_US', [], businessId);
          }

          // E) Save & Broadcast
          const contentToSave = replyText || `[${nodeType}]`;
          const conv = await this.conversationService.findByPhoneNumber(normalizedUser, businessId);
          if (conv) {
            const saved = await this.messageService.create(conv.id, {
              content: contentToSave,
              direction: 'OUTBOUND',
              senderId: 'BOT_FLOW_START'
            });
            this.gateway.sendNewMessage(conv.id, saved);
          }
        } catch (err) {
          console.error(`❌ Bot Trigger Service Error sending ${nodeType}:`, err.message);
        }

        // F) Determine Next Step
        if (shouldContinue) {
          const nextId = getNextNodeId(currentNodeId);
          if (nextId) {
            console.log(`⏩ Auto-Advancing '${currentNodeId}' -> '${nextId}'`);
            currentNodeId = nextId;
            currentNode = nodes?.[currentNodeId];

            await this.prisma.botSession.update({
              where: { id: session.id },
              data: { currentNode: currentNodeId }
            });

            await new Promise(r => setTimeout(r, 600));
          } else {
            shouldContinue = false;
          }
        }
      }
    }

    console.log("🤖 BOT ENGINE END", results.length);
    return results;
  }

  private interpolate(text: string, context: any): string {
    if (!text || !context) return text;
    return text.replace(/\{\{(.*?)\}\}/g, (match, key) => {
      const trimmedKey = key.trim();
      return context[trimmedKey] !== undefined ? context[trimmedKey] : match;
    });
  }
}
