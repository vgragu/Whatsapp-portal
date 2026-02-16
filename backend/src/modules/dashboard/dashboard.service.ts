import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
    constructor(private readonly prisma: PrismaService) { }

    async getOverviewStats(tenantId: string) {
        const now = new Date();
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

        // Using simpler queries to avoid Prisma/Mongo null or nested filtering issues
        const [
            totalContacts,
            prevTotalContacts,
            activeConversations,
            prevActiveConversations,
            totalBroadcasts,
            prevTotalBroadcasts,
            messagesSentMTD,
            prevMessagesSentMTD
        ] = await Promise.all([
            // Total Contacts - Simplified to fix the 0 count issue
            this.prisma.contact.count({
                where: { businessId: tenantId }
            }),
            this.prisma.contact.count({
                where: { businessId: tenantId, createdAt: { lt: thirtyDaysAgo } }
            }),

            // Active Conversations
            this.prisma.conversation.count({
                where: {
                    businessId: tenantId,
                    status: { in: ['OPEN', 'ASSIGNED'] },
                },
            }),
            this.prisma.conversation.count({
                where: {
                    businessId: tenantId,
                    status: { in: ['OPEN', 'ASSIGNED'] },
                    createdAt: { lt: thirtyDaysAgo }
                },
            }),

            // Total Broadcasts
            this.prisma.broadcast.count({ where: { tenantId } }),
            this.prisma.broadcast.count({ where: { tenantId, createdAt: { lt: thirtyDaysAgo } } }),

            // Messages Sent MTD
            this.prisma.message.count({
                where: {
                    conversation: { businessId: tenantId },
                    direction: 'OUTBOUND',
                    createdAt: {
                        gte: new Date(now.getFullYear(), now.getMonth(), 1),
                    },
                },
            }),
            this.prisma.message.count({
                where: {
                    conversation: { businessId: tenantId },
                    direction: 'OUTBOUND',
                    createdAt: {
                        gte: new Date(now.getFullYear(), now.getMonth() - 1, 1),
                        lt: new Date(now.getFullYear(), now.getMonth(), 1),
                    },
                },
            }),
        ]);

        const calculateTrend = (current: number, previous: number) => {
            if (previous === 0) return current > 0 ? '+100%' : '+0%';
            const diff = ((current - previous) / previous) * 100;
            return (diff >= 0 ? '+' : '') + diff.toFixed(1) + '%';
        };

        return {
            totalContacts: {
                value: totalContacts,
                trend: calculateTrend(totalContacts, prevTotalContacts),
                description: 'Total subscribers'
            },
            activeConversations: {
                value: activeConversations,
                trend: calculateTrend(activeConversations, prevActiveConversations),
                description: 'Requiring attention'
            },
            totalBroadcasts: {
                value: totalBroadcasts,
                trend: calculateTrend(totalBroadcasts, prevTotalBroadcasts),
                description: 'Campaigns sent'
            },
            messagesSentMTD: {
                value: messagesSentMTD,
                trend: calculateTrend(messagesSentMTD, prevMessagesSentMTD),
                description: 'Sent this month'
            },
        };
    }

    async getMessageTrends(tenantId: string, days: number = 90) {
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - days);

        // Fetch messages by joining via conversation businessId
        // Since we fixed businessId to be @db.ObjectId, this should now work
        const messages = await this.prisma.message.findMany({
            where: {
                conversation: { businessId: tenantId },
                createdAt: { gte: startDate },
            },
            select: {
                createdAt: true,
                direction: true,
            },
        });

        const trendsMap = messages.reduce((acc, msg) => {
            const date = msg.createdAt.toISOString().split('T')[0];
            if (!acc[date]) {
                acc[date] = { date, inbound: 0, outbound: 0 };
            }
            if (msg.direction === 'INBOUND') {
                acc[date].inbound++;
            } else {
                acc[date].outbound++;
            }
            return acc;
        }, {} as Record<string, { date: string; inbound: number; outbound: number }>);

        return Object.values(trendsMap).sort((a: any, b: any) => a.date.localeCompare(b.date));
    }
}
