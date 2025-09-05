"use client"

import type React from "react"
import { useState, createContext, useContext } from "react"
import { Button } from "@/components/ui/button"
import { useIsMobile } from "@/hooks/use-mobile"
import { useIsMobileOrTablet } from "@/hooks/use-tablet"

interface HeaderWithSidebarProps {
  title?: string
  description?: string
  children?: React.ReactNode
}

// Create a context to share the mobile sidebar state
const MobileSidebarContext = createContext<{
  setMobileOpen?: (open: boolean) => void
}>({})

export const useMobileSidebar = () => useContext(MobileSidebarContext)

export function HeaderWithSidebar({ 
  title, 
  description, 
  children 
}: HeaderWithSidebarProps) {
  const isMobile = useIsMobile()
  const isMobileOrTablet = useIsMobileOrTablet()
  const { setMobileOpen } = useMobileSidebar()

  // On mobile and tablet, render the header with the mobile trigger
  if (isMobileOrTablet) {
    return (
      <header className="flex h-16 shrink-0 items-center gap-2 border-b px-4 bg-background">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setMobileOpen?.(true)}
          className="size-7"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 15 15"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M1.5 3C1.22386 3 1 3.22386 1 3.5C1 3.77614 1.22386 4 1.5 4H13.5C13.7761 4 14 3.77614 14 3.5C14 3.22386 13.7761 3 13.5 3H1.5ZM1 7.5C1 7.22386 1.22386 7 1.5 7H13.5C13.7761 7 14 7.22386 14 7.5C14 7.77614 13.7761 8 13.5 8H1.5C1.22386 8 1 7.77614 1 7.5ZM1 11.5C1 11.2239 1.22386 11 1.5 11H13.5C13.7761 11 14 11.2239 14 11.5C14 11.7761 13.7761 12 13.5 12H1.5C1.22386 12 1 11.7761 1 11.5Z"
              fill="currentColor"
              fillRule="evenodd"
              clipRule="evenodd"
            />
          </svg>
          <span className="sr-only">Toggle Sidebar</span>
        </Button>
        <div className="w-px h-4 bg-border mx-2" />
        <div className="flex flex-1 items-center justify-between">
          <div className="min-w-0 flex-1">
            {title && (
              <h1 className="text-lg font-semibold truncate">{title}</h1>
            )}
            {description && (
              <p className="text-sm text-muted-foreground truncate">{description}</p>
            )}
          </div>
          {children && (
            <div className="flex items-center gap-2 flex-shrink-0">
              {children}
            </div>
          )}
        </div>
      </header>
    )
  }

  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b px-4 bg-background">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => {
          // This will be handled by the sidebar's internal toggle
          const event = new CustomEvent('toggle-sidebar')
          window.dispatchEvent(event)
        }}
        className="size-7"
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 15 15"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M1.5 3C1.22386 3 1 3.22386 1 3.5C1 3.77614 1.22386 4 1.5 4H13.5C13.7761 4 14 3.77614 14 3.5C14 3.22386 13.7761 3 13.5 3H1.5ZM1 7.5C1 7.22386 1.22386 7 1.5 7H13.5C13.7761 7 14 7.22386 14 7.5C14 7.77614 13.7761 8 13.5 8H1.5C1.22386 8 1 7.77614 1 7.5ZM1 11.5C1 11.2239 1.22386 11 1.5 11H13.5C13.7761 11 14 11.2239 14 11.5C14 11.7761 13.7761 12 13.5 12H1.5C1.22386 12 1 11.7761 1 11.5Z"
            fill="currentColor"
            fillRule="evenodd"
            clipRule="evenodd"
          />
        </svg>
        <span className="sr-only">Toggle Sidebar</span>
      </Button>
      <div className="w-px h-4 bg-border mx-2" />
      <div className="flex flex-1 items-center justify-between">
        <div className="min-w-0 flex-1">
          {title && (
            <h1 className="text-lg font-semibold truncate">{title}</h1>
          )}
          {description && (
            <p className="text-sm text-muted-foreground truncate">{description}</p>
          )}
        </div>
        {children && (
          <div className="flex items-center gap-2 flex-shrink-0">
            {children}
          </div>
        )}
      </div>
    </header>
  )
}

// Export the context provider
export const MobileSidebarProvider = MobileSidebarContext.Provider
