"use client";

import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

const Page = ({ currentTab }: { currentTab: string }) => {
  const [activeTab, setActiveTab] = useState(currentTab);

  useEffect(() => {
    setActiveTab(currentTab);
  }, [currentTab]);
  return (
    <div className="flex h-screen text-white">
      {/* Sidebar */}
      <div className="w-30 p-4 flex flex-col gap-2">
        <Link href="/contacts" passHref>
          <Button
            variant={activeTab === "contacts" ? "default" : "ghost"}
            className="w-full justify-start "
            onClick={() => setActiveTab("contacts")}
          >
            Contacts
          </Button>
        </Link>

        <Link href="/users" passHref>
          <Button
            variant={activeTab === "users" ? "default" : "ghost"}
            className="w-full justify-start"
            onClick={() => setActiveTab("users")}
          >
            Users
          </Button>
        </Link>
      </div>
    </div>
  );
};

export default Page;
