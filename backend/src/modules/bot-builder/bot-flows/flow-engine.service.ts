import { Injectable, NotFoundException } from '@nestjs/common';
import { BotSessionsService } from '../bot-sessions/bot-sessions.service';
import { PrismaService } from 'src/modules/prisma/prisma.service';

@Injectable()
export class FlowEngineService {
  constructor(
    private prisma: PrismaService,
    private botSessionsService: BotSessionsService,
  ) { }

  async handleMessage(userId: string, businessId: string, botId: string, message: string) {
    let normalizedPhone = userId.replace(/\D/g, '');
    if (normalizedPhone.length === 10) {
      normalizedPhone = '91' + normalizedPhone;
    }
    userId = normalizedPhone;
    let session: any = await this.botSessionsService.findActiveSession(userId , businessId);
    if (!session) {
      session = await this.botSessionsService.getOrCreateSession({
        userId,
        botId,
        context: {},
      });
    }

    if (!session) throw new NotFoundException('Could not create/find bot session');

    // 2. Fetch the specific Flow
    let botFlow;
    if (session.botFlowId) {
      botFlow = await this.prisma.botFlow.findUnique({ where: { id: session.botFlowId } });
    }

    // Fallback to first flow if none in session or session flow not found
    if (!botFlow) {
      botFlow = await this.prisma.botFlow.findFirst({ where: { botId: session.botId || botId } });
    }

    if (!botFlow) throw new NotFoundException(`No flow found for bot ${session.botId || botId}`);

    let flowJson = botFlow.flowJson as any;
    let nodes = Array.isArray(flowJson.nodes)
      ? flowJson.nodes.reduce((acc: any, n: any) => ({ ...acc, [n.id]: n }), {})
      : flowJson.nodes;
    let edges = Array.isArray(flowJson.edges) ? flowJson.edges : [];

    let currentNodeId = session.currentNode || 'start';
    let currentNode = nodes[currentNodeId];

    if (!currentNode) {
      // Fallback logic if session node is lost
      currentNodeId = 'start';
      currentNode = nodes[currentNodeId];
    }

    if (!currentNode) throw new NotFoundException(`Node ${currentNodeId} not found in flow ${botFlow.id}`);

    // 1. Process User Input for Current Node
    let nextNodeId: string | null = null;

    // A) Handle Data Capturing for userInput Nodes
    if (currentNode.type === 'userInput' && currentNode.data?.fieldName) {
      if (!session.context) session.context = {};
      session.context[currentNode.data.fieldName] = message;
    }

    if (currentNode.options && currentNode.options[message]) {
      nextNodeId = currentNode.options[message];
    } else if (currentNode.data?.options && Array.isArray(currentNode.data.options)) {
      // Find matching option by text or value
      const foundIdx = currentNode.data.options.findIndex((o: any) => {
        const text = typeof o === 'string' ? o : (o.text || o.value);
        return text === message;
      });

      if (foundIdx !== -1) {
        const found = currentNode.data.options[foundIdx];
        const optionId = (typeof found === 'object' && (found.id || found.value)) || `option-${foundIdx}`;

        // Find edge from this option
        const edge = edges.find((e: any) =>
          e.source === currentNodeId &&
          (e.sourceHandle === optionId || e.sourceHandle === `option-${foundIdx}`)
        );

        nextNodeId = edge?.target || (typeof found === 'object' ? found.next : null);
      }
    }

    if (!nextNodeId && currentNode.next) {
      nextNodeId = currentNode.next;
    } else if (!nextNodeId) {
      // Check edges
      const edge = edges.find((e: any) => e.source === currentNodeId && !e.sourceHandle);
      if (edge) nextNodeId = edge.target;
    }

    if (!nextNodeId) {
      return { nextNode: null, responses: [], context: session.context };
    }

    // 4. Return results with all collected messages
    const responses: any[] = [];
    let ptrId = nextNodeId;
    let iterations = 0;
    let currentFlowId = botFlow.id;

    while (ptrId && iterations < 15) {
      iterations++;
      let node = nodes[ptrId];
      if (!node) break;

      // Handle Skip Logic for "start" node
      if (node.id === 'start' || node.data?.label === 'Start' || node.type === 'start') {
        const edge = edges.find((e: any) => e.source === ptrId);
        if (edge && edge.target) {
          ptrId = edge.target;
          continue;
        } else break;
      }

      // Handle "Trigger Flow" Node
      if (node.type === 'trigger' || node.type === 'flowTrigger') {
        const targetFlowId = node.data?.flowData?.flowId || node.data?.flowId || node.data?.botFlowId;
        if (targetFlowId && targetFlowId !== currentFlowId) {
          const nextFlow = await this.prisma.botFlow.findUnique({ where: { id: targetFlowId } });
          if (nextFlow) {
            // Switch Flow context
            currentFlowId = nextFlow.id;
            flowJson = nextFlow.flowJson as any;
            nodes = Array.isArray(flowJson.nodes)
              ? flowJson.nodes.reduce((acc: any, n: any) => ({ ...acc, [n.id]: n }), {})
              : flowJson.nodes;
            edges = Array.isArray(flowJson.edges) ? flowJson.edges : [];

            // Jump to the start of the new flow
            ptrId = 'start';
            continue;
          }
        }
      }

      // Collect Data from Node
      const nodeType = node.type || 'message';
      const data = node.data || {};

      if (nodeType === 'message' || nodeType === 'messageOptions' || nodeType === 'userInput') {
        const text = data.text || node.message || data.label;
        if (text) {
          responses.push({ type: 'text', content: this.interpolate(text, session.context) });
        }

        // If it's a userInput node, we STOP and wait for next message
        if (nodeType === 'userInput') {
          break;
        }
      } else if (['image', 'video', 'audio', 'document'].includes(nodeType)) {
        responses.push({
          type: nodeType,
          mediaUrl: data.url || null,
          mediaId: data.media_id || null,
          caption: this.interpolate(data.caption || '', session.context) || null,
        });
      } else if (nodeType === 'template') {
        responses.push({
          type: 'template',
          templateName: data.templateData?.name || data.templateName || null,
        });
      }

      // Branching logic: If node has options, we stop and attach buttons to the LAST response
      const options = node.options || data.options;
      const hasOptions = options && (Object.keys(options).length > 0 || (Array.isArray(options) && options.length > 0));

      if (hasOptions) {
        let buttons = null;
        if (Array.isArray(options)) {
          buttons = options.reduce((acc: any, opt: any) => {
            const key = opt.text || opt.title || 'Option';
            acc[key] = key;
            return acc;
          }, {});
        } else {
          buttons = options;
        }

        // Attach buttons to the last text response if possible, or create a new one
        const lastResp = responses[responses.length - 1];
        if (lastResp && lastResp.type === 'text') {
          lastResp.buttons = buttons;
        } else {
          responses.push({ type: 'text', content: 'Please select an option:', buttons });
        }
        break;
      }

      // Auto-advance
      let next = node.next;
      if (!next) {
        const edge = edges.find((e: any) => e.source === ptrId && !e.sourceHandle);
        next = edge?.target;
      }

      if (!next) break;
      ptrId = next;
    }

    const finalNodeId = ptrId || nextNodeId;

    // 3. Update Session in DB
    const updatePayload: any = {
      currentNode: finalNodeId,
      context: session.context,
      botId: session.botId,
    };
    if (currentFlowId) {
      updatePayload.botFlowId = currentFlowId;
    }

    await this.botSessionsService.update(session.id, updatePayload);

    return {
      nextNode: finalNodeId,
      responses,
      context: session.context,
      botFlowId: currentFlowId
    };
  }

  private interpolate(text: string, context: any): string {
    if (!text || !context) return text;
    return text.replace(/\{\{(.*?)\}\}/g, (match, key) => {
      const trimmedKey = key.trim();
      return context[trimmedKey] !== undefined ? context[trimmedKey] : match;
    });
  }
}
