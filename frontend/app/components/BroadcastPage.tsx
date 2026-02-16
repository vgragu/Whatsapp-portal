"use client";

import React from "react";
import { BroadcastForm } from "./BroadcastForm";
import { BroadcastDashboard } from "./BroadcastDashboard";

export const BroadcastPage: React.FC = () => {
  return (
    <div className="p-6 space-y-10">
      {/* Broadcast creation form */}
      <BroadcastForm />

      {/* Dashboard for pending, completed, failed jobs */}
      <BroadcastDashboard />
    </div>
  );
};
