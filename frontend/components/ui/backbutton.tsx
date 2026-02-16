"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { cn } from "@/lib/utils"

function BackButton({
  className,
  label = "Back",
  showLabel = false,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  label?: string
  showLabel?: boolean
}) {
  const router = useRouter()

  return (
    <button
      type="button"
      onClick={() => router.back()}
      className={cn(
        " mr-0 inline-flex items-center justify-center rounded-md p-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
      {...props}
    >
      <ArrowLeft className="h-5 w-5" />
      {showLabel && <span className="ml-2">{label}</span>}
    </button>
  )
}

export { BackButton }
