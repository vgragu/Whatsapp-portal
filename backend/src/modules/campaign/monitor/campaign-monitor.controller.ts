import { Controller, Get, Post, Param } from "@nestjs/common";
import { CampaignMonitorService } from "./campaign-monitor.service";

@Controller("campaign-monitor")
export class CampaignMonitorController {
  constructor(private monitor: CampaignMonitorService) {}

  @Get("pending")
  getPending() {
    return this.monitor.getPending();
  }

  @Get("failed")
  getFailed() {
    return this.monitor.getFailed();
  }

  @Get("completed")
  getCompleted() {
    return this.monitor.getCompleted();
  }

  @Post("retry/:id")
  retry(@Param("id") id: string) {
    return this.monitor.retry(id);
  }
}
