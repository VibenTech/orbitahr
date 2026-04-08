"use client"

import { useState, useEffect } from "react"
import { Clock } from "lucide-react"

interface RealtimeClockProps {
  className?: string
}

export function RealtimeClock({ className = "" }: RealtimeClockProps) {
  const [currentTime, setCurrentTime] = useState(new Date())

  useEffect(() => {
    // Update time immediately
    setCurrentTime(new Date())

    // Set up interval to update every second
    const interval = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)

    // Cleanup interval on unmount
    return () => clearInterval(interval)
  }, [])

  const formatDate = (date: Date) => {
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    })
  }

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    })
  }

  return (
    <div className={`flex items-start gap-2 ${className}`}>
      <Clock className="h-4 w-4 text-muted-foreground mt-0.5" />
      <div>
        <div className="font-medium text-black">{formatDate(currentTime)}</div>
        <div className="text-sm font-medium text-green-600">{formatTime(currentTime)}</div>
      </div>
    </div>
  )
}
