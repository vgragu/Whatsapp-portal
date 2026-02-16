import { Controller, Get, Post, Param, Query } from '@nestjs/common';
import { BroadcastMonitorService } from './broadcast-monitor.service';
import { ApiExcludeEndpoint } from '@nestjs/swagger';

@Controller('broadcast/monitor')
export class BroadcastMonitorController {
  constructor(private readonly monitorService: BroadcastMonitorService) {}

  @Get('pending')
  async getPendingJobs(@Query('tenantId') tenantId: string) {
    const jobs = await this.monitorService.getPendingJobs( tenantId );
    return jobs.map(j => ({
      id: j.id,
      data: j.data,
      attempts: j.attemptsMade,
      timestamp: j.timestamp,
    }));
  }

  @Get('failed')
  async getFailedJobs(@Query('tenantId') tenantId: string) {
    return this.monitorService.getFailedJobs( tenantId );
  }

  @Get('completed')
  async getCompletedJobs(@Query('tenantId') tenantId: string, @Query("page") page: number = 1, @Query("limit") limit: number = 10) {
    return this.monitorService.getCompletedJobs( tenantId, Number(page), Number(limit) );
  }

  @Get('stats')
  async getStats(@Query('tenantId') tenantId: string) {
    return this.monitorService.getQueueStats( tenantId );
  }

  @ApiExcludeEndpoint()
  @Post('retry/:id')
  async retryJob(@Param('id') id: string) {
    const job = await this.monitorService.retryJob(id);
    return { status: 'success', jobId: job.id };
  }

  @ApiExcludeEndpoint()
  @Post('remove/:id')
  async removeJob(@Param('id') id: string) {
    try {
      await this.monitorService.removeJob(id);
      return { status: 'success', message: `Job ${id} removed` };
    } catch (error) {
      return { status: 'error', message: error.message };
    }
  }

  @Post('clean/completed')
  async cleanCompleted() {
    try {
      const removed = await this.monitorService.cleanCompletedJobs();
      return { status: 'success', removed: removed.length };
    } catch (error) {
      return { status: 'error', message: error.message };
    }
  }

  @Post('clean/failed')
  async cleanFailed() {
    try {
      const removed = await this.monitorService.cleanFailedJobs();
      return { status: 'success', removed: removed.length };
    } catch (error) {
      return { status: 'error', message: error.message };
    }
  }

  @Post('clean/all')
  async cleanAll() {
    return this.monitorService.cleanAllJobs();
  }

  /*@Post('clean/completed')
  async cleanCompleted() {
    try {
      const count = await this.monitorService.cleanCompletedJobs();
      return { status: 'success', removed: count.length };
    } catch (error) {
      return { status: 'error', message: error.message };
    }
  }

  @Post('clean/failed')
  async cleanFailed() {
    try {
      const count = await this.monitorService.cleanFailedJobs();
      return { status: 'success', removed: count.length };
    } catch (error) {
      return { status: 'error', message: error.message };
    }
  } */

}


/*import { Controller, Get } from '@nestjs/common';
import { BroadcastMonitorService } from './broadcast-monitor.service';

@Controller('broadcast-monitor')
export class BroadcastMonitorController {
  constructor(private readonly monitorService: BroadcastMonitorService) {}

  @Get('pending')
  async pending() {
    return this.monitorService.getPendingJobs();
  }

  @Get('failed')
  async failed() {
    return this.monitorService.getFailedJobs();
  }

  @Get('completed')
  async completed() {
    return this.monitorService.getCompletedJobs();
  }
}*/
