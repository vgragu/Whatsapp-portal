"use client"

import { createContext, useState } from "react"

export const HeaderTitleContext = createContext<{
  title: string
  setTitle: (t: string) => void
}>({
  title: "Dashboard",
  setTitle: () => {},
})

export function HeaderProvider({ children }: { children: React.ReactNode }) {
  const [title, setTitle] = useState("Dashboard")

  return (
    <HeaderTitleContext.Provider value={{ title, setTitle }}>
      {children}
    </HeaderTitleContext.Provider>
  )
}
