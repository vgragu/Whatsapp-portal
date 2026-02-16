import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { encrypt, decrypt } from 'src/utils/crypto';
import { Role } from '@prisma/client';

@Injectable()
export class OpportunityService {
    constructor(private prisma: PrismaService) { }

    async upsertOpportunity(data: any, tenantId: string) {
        const encryptedMobile = data.customerMobile ? encrypt(data.customerMobile) : '';
        const decryptedMobile = data.customerMobile; // Assuming data.customerMobile is raw here or passed as raw

        const opportunity = await this.prisma.opportunity.upsert({
            where: { opportunityId: data.opportunityId },
            update: {
                opportunityName: data.opportunityName,
                customerName: data.customerName,
                customerMobile: encryptedMobile,
                opportunityStage: data.opportunityStage,
                assignedAgent: data.assignedAgent,
                company: data.company,
                country: data.country,
                tenantId,
                updatedAt: new Date(),
            },
            create: {
                opportunityId: data.opportunityId,
                opportunityName: data.opportunityName,
                customerName: data.customerName,
                customerMobile: encryptedMobile,
                opportunityStage: data.opportunityStage,
                assignedAgent: data.assignedAgent,
                company: data.company,
                country: data.country,
                tenantId,
            },
        });

        // ⭐ Sync with Conversation
        if (decryptedMobile) {
            const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
            if (tenant) {
                // Normalize phone
                let normalized = decryptedMobile.replace(/\D/g, '');
                if (normalized.startsWith('91') && normalized.length > 10) normalized = normalized.substring(2);
                normalized = normalized.slice(-10);

                let conv = await this.prisma.conversation.findFirst({
                    where: {
                        phoneNumber: normalized,
                        businessId: tenant.id,
                    },
                });

                if (conv) {
                    await this.prisma.conversation.update({
                        where: { id: conv.id },
                        data: {
                            customerName: data.customerName,
                        },
                    });
                } else {
                    await this.prisma.conversation.create({
                        data: {
                            phoneNumber: normalized,
                            customerId: normalized,
                            customerName: data.customerName,
                            businessId: tenant.id,
                            status: 'OPEN',
                        },
                    });
                }
            }
        }

        return opportunity;
    }

    async upsertMany(opportunities: any[], defaultTenantId: string) {
        for (const opp of opportunities) {
            let targetTenantId = defaultTenantId;

            // Try to find a specific tenant for the opportunity's company and country
            if (opp.company && opp.country) {
                const tenant = await this.prisma.tenant.findFirst({
                    where: {
                        company: opp.company,
                        country: opp.country,
                    },
                });
                if (tenant) {
                    targetTenantId = tenant.id;
                }
            }

            await this.upsertOpportunity(opp, targetTenantId);
        }
    }

    async findAll(userRole: Role, tenantId?: string) {
        const opportunities = await this.prisma.opportunity.findMany({
            where: tenantId ? { tenantId } : {},
            orderBy: { createdAt: 'desc' },
        });

        return opportunities.map((opp) => {
            let mobile = opp.customerMobile;

            if (userRole === Role.ADMIN || userRole === Role.MANAGER) {
                try {
                    mobile = opp.customerMobile ? decrypt(opp.customerMobile) : '';
                } catch (e) {
                    console.error(`Failed to decrypt mobile for opportunity ${opp.id}`, e);
                }
            } else if (userRole === Role.PRESALES || userRole === Role.SALES) {
                // Mask the mobile number for presales and sales
                mobile = '********' + (mobile ? mobile.slice(-2) : '');
            }

            return {
                ...opp,
                customerMobile: mobile,
            };
        });
    }
}
