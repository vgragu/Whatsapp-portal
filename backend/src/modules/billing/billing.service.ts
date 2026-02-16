import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { decrypt } from 'src/utils/crypto';
import axios from 'axios';

@Injectable()
export class BillingService {
    private readonly logger = new Logger(BillingService.name);
    private readonly apiVersion = process.env.WHATSAPP_API_VERSION || 'v23.0';

    constructor(private readonly prisma: PrismaService) { }

    async getMonthlyConsumption(tenantId: string) {
        const tenant = await this.prisma.tenant.findUnique({
            where: { id: tenantId },
        });

        if (!tenant || !tenant.accessToken || !tenant.businessId) {
            throw new Error('Tenant configuration incomplete for billing');
        }

        const accessToken = decrypt(tenant.accessToken);
        const wabaId = tenant.businessId;

        // Calculate start and end of current month
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime() / 1000;
        const endOfMonth = now.getTime() / 1000;

        try {
            // First, ensure insights are enabled
            await axios.post(
                `https://graph.facebook.com/${this.apiVersion}/${wabaId}`,
                { is_enabled_for_insights: true },
                {
                    headers: { Authorization: `Bearer ${accessToken}` },
                }
            ).catch(() => {
                // Ignore if already enabled or failed activation
            });

            // Fetch conversation analytics
            const response = await axios.get(
                `https://graph.facebook.com/${this.apiVersion}/${wabaId}`,
                {
                    params: {
                        fields: `conversation_analytics.start(${Math.floor(startOfMonth)}).end(${Math.floor(endOfMonth)}).granularity(MONTHLY).dimensions(conversation_category,conversation_type,conversation_direction)`,
                        access_token: accessToken,
                    },
                }
            );

            const analytics = response.data?.conversation_analytics?.data || [];

            // Note: Meta Analytics API might return data in different formats. 
            // We sum up the 'cost' field if available, or calculate based on conversation counts if Meta provides it.
            // For now, we'll try to extract the cost or return a placeholder if data structure varies.

            let totalCost = 0;
            analytics.forEach((item: any) => {
                if (item.cost) {
                    totalCost += parseFloat(item.cost);
                }
            });

            return {
                totalCost,
                currency: 'USD', // Meta usually defaults to USD in API unless configured otherwise
                month: now.toLocaleString('default', { month: 'long' }),
                dataPoints: analytics.length
            };

        } catch (error) {
            this.logger.error(`Failed to fetch Meta billing data: ${error.message}`);
            // Return zero if API fails to avoid breaking dashboard
            return {
                totalCost: 0,
                currency: 'USD',
                month: now.toLocaleString('default', { month: 'long' }),
                error: 'Could not fetch data from Meta'
            };
        }
    }
}
