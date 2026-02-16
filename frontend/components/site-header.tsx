"use client"
import { useContext } from "react"
import { usePathname } from "next/navigation"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar"
import { HeaderTitleContext } from "./header-provider"
import { BackButton } from "./ui/backbutton"

export function SiteHeader() {
  const { title } = useContext(HeaderTitleContext)
  const pathname = usePathname()
  const { toggleSidebar } = useSidebar()

  const hideHeaderRoutes = [
    '/bots'
  ]

  const shouldHideHeader = hideHeaderRoutes.some(route => 
    pathname.startsWith(route)
  )

  if (shouldHideHeader) {
    return null
  }

  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
      <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
        <BackButton />
        <SidebarTrigger className="-ml-1" variant={"ghost"}/>
        <Separator
          orientation="vertical"
          className="mx-2 data-[orientation=vertical]:h-4"
        />
        <h1 className="text-base font-medium">{title}</h1>
      </div>
    </header>
  )
} 