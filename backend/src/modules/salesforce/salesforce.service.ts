import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class SalesforceService {
    private readonly logger = new Logger(SalesforceService.name);

    private accessToken: string | null = null;
    private tokenExpiry: number = 0;

    constructor(
        private readonly httpService: HttpService,
        private readonly configService: ConfigService,
    ) { }

    private async getAccessToken() {
        if (this.accessToken && Date.now() < this.tokenExpiry) {
            return this.accessToken;
        }

        const tokenUrl = this.configService.get<string>('SALESFORCE_TOKEN_URL');
        const clientId = this.configService.get<string>('SALESFORCE_CLIENT_ID');
        const clientSecret = this.configService.get<string>('SALESFORCE_CLIENT_SECRET');
        const username = this.configService.get<string>('SALESFORCE_USERNAME');
        const password = this.configService.get<string>('SALESFORCE_PASSWORD');

        if (!tokenUrl || !clientId || !clientSecret || !username || !password) {
            this.logger.error('Missing Salesforce OAuth configuration');
            throw new Error('Missing Salesforce OAuth configuration');
        }

        const body = new URLSearchParams();
        body.append('grant_type', 'password');
        body.append('client_id', clientId);
        body.append('client_secret', clientSecret);
        body.append('username', username);
        body.append('password', password);

        try {
            const response = await firstValueFrom(
                this.httpService.post(tokenUrl, body.toString(), {
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                }),
            );

            this.accessToken = response.data.access_token;
            // Use expires_in if available, otherwise default to 1 hour
            this.tokenExpiry = Date.now() + (response.data.expires_in || 3600) * 1000;
            return this.accessToken;
        } catch (error) {
            this.logger.error(`Failed to get Salesforce access token: ${error.message}`);
            throw error;
        }
    }

    async fetchOpportunities(params: {
        email: string;
        company: string[];
        country: string;
        state: string;
        roleName?: string;
    }) {
        const salesforceUrl = this.configService.get<string>('SALESFORCE_API_URL') + "opportunitiesData/";
        if (!salesforceUrl) {
            this.logger.warn('SALESFORCE_API_URL is not defined in config');
            return [];
        }

        try {
            const token = await this.getAccessToken();
            console.log(
                params.email,
                params.company.join(','),
                params.country,
                params.state,
                params.roleName || 'Agent',
            )
            const response = await firstValueFrom(
                this.httpService.get(salesforceUrl, {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                    params: {
                        email: params.email,
                        company: params.company.join(','),
                        country: params.country,
                        state: params.state,
                        roleName: params.roleName || 'Agent',
                    },
                }),
            );
            const opportunities = response.data?.data || [];

            return opportunities
                .filter((opp: any) => opp.opportunityId)
                .map((opp: any) => ({
                    opportunityId: opp.opportunityId,
                    opportunityName: opp.opportunityName || opp.customerName || 'Unknown Opportunity',
                    customerName: opp.customerName || 'Unknown Customer',
                    customerMobile: opp.phone || '',
                    opportunityStage: opp.stageName || 'Unknown',
                    assignedAgent: opp.ownerEmailId || 'Unassigned',
                    company: opp.company || null,
                    country: params.country || null,
                }));
        } catch (error) {
            this.logger.error(`Error fetching Salesforce data from ${salesforceUrl}`);
            if (error.response) {
                this.logger.error(`Status: ${error.response.status}`);
                this.logger.error(`Response: ${JSON.stringify(error.response.data)}`);
            } else {
                this.logger.error(error.message);
            }
            return [];
        }
    }
}
