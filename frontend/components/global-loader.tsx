"use client"

import { useState, useEffect } from "react"
import { usePathname } from "next/navigation"
import { LoaderIcon } from "lucide-react"

export function GlobalLoader() {
  const [loading, setLoading] = useState(false)
  const pathname = usePathname()

  useEffect(() => {
    setLoading(true)
    const timeout = setTimeout(() => setLoading(false), 500) 
    return () => clearTimeout(timeout)
  }, [pathname])

  if (!loading) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 backdrop-blur-sm">
      <LoaderIcon className="animate-spin text-primary" size={40} />
    </div>
  )
}
