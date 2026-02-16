"use client";

import { Bot } from "lucide-react";

interface BotDisplayProps {
  bot: { id: string; name: string; businessId?: string };
}

export function BotDisplay({ bot }: BotDisplayProps) {
  return (
    <div className="w-full bg-muted rounded-md p-3 border flex items-center gap-3">
      <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
        <Bot className="w-5 h-5 text-primary" />
      </div>

      <div className="flex flex-col leading-tight">
        <span className="text-sm font-semibold">{bot.name}</span>
        {bot.businessId && (
          <span className="text-xs text-muted-foreground">
            {bot.businessId}
          </span>
        )}
      </div>
    </div>
  );
}
