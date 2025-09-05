"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Clock, MapPin, Coffee, LogOut, LogIn, ArrowLeft } from "lucide-react"
import Link from "next/link"
import { useUser } from "@/lib/stores/auth-store"

export default function CheckInPage() {
  const user = useUser()
  const [currentStatus, setCurrentStatus] = useState<"checked-out" | "checked-in" | "on-break">("checked-out")
  const [location, setLocation] = useState("office")
  const [notes, setNotes] = useState("")
  const [checkInTime] = useState("09:15 AM")
  const [totalHours] = useState("7h 30m")

  const handleCheckIn = () => {
    setCurrentStatus("checked-in")
    // In a real app, this would make an API call
    console.log("Checking in:", { location, notes, time: new Date() })
  }

  const handleCheckOut = () => {
    setCurrentStatus("checked-out")
    // In a real app, this would make an API call
    console.log("Checking out:", { notes, time: new Date() })
  }

  const handleBreakStart = () => {
    setCurrentStatus("on-break")
    // In a real app, this would make an API call
    console.log("Starting break:", { time: new Date() })
  }

  const handleBreakEnd = () => {
    setCurrentStatus("checked-in")
    // In a real app, this would make an API call
    console.log("Ending break:", { time: new Date() })
  }

  const getCurrentTime = () => {
    return new Date().toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
  }

  const getStatusBadge = () => {
    const statusConfig = {
      "checked-out": { color: "bg-red-100 text-red-800", text: "Checked Out" },
      "checked-in": { color: "bg-green-100 text-green-800", text: "Checked In" },
      "on-break": { color: "bg-yellow-100 text-yellow-800", text: "On Break" },
    }
    const config = statusConfig[currentStatus]
    return (
      <Badge className={config.color}>
        <Clock className="mr-1 h-3 w-3" />
        {config.text}
      </Badge>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center space-x-4">
        <Button variant="outline" size="sm" asChild>
          <Link href="/attendance">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Link>
        </Button>
        <div>
          <h1 className="font-serif font-bold text-3xl">Time Tracking</h1>
          <p className="text-muted-foreground">Manage your check-in and check-out times</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Current Status */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              Current Status
              {getStatusBadge()}
            </CardTitle>
            <CardDescription>Your current attendance status for today</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="text-center py-6">
              <div className="text-4xl font-bold mb-2">{getCurrentTime()}</div>
              <p className="text-muted-foreground">Current Time</p>
            </div>

            {currentStatus === "checked-in" && (
              <div className="bg-green-50 p-4 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-muted-foreground">Checked in at:</span>
                  <span className="font-medium">{checkInTime}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Hours worked:</span>
                  <span className="font-medium">{totalHours}</span>
                </div>
              </div>
            )}

            <div className="space-y-3">
              {currentStatus === "checked-out" && (
                <Button onClick={handleCheckIn} className="w-full" size="lg">
                  <LogIn className="mr-2 h-5 w-5" />
                  Check In
                </Button>
              )}

              {currentStatus === "checked-in" && (
                <>
                  <Button onClick={handleBreakStart} variant="outline" className="w-full bg-transparent" size="lg">
                    <Coffee className="mr-2 h-5 w-5" />
                    Start Break
                  </Button>
                  <Button onClick={handleCheckOut} className="w-full" size="lg">
                    <LogOut className="mr-2 h-5 w-5" />
                    Check Out
                  </Button>
                </>
              )}

              {currentStatus === "on-break" && (
                <Button onClick={handleBreakEnd} className="w-full" size="lg">
                  <Clock className="mr-2 h-5 w-5" />
                  End Break
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Check-in Details */}
        <Card>
          <CardHeader>
            <CardTitle>Check-in Details</CardTitle>
            <CardDescription>Provide additional information for your attendance</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="location">Work Location</Label>
              <Select value={location} onValueChange={setLocation}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="office">
                    <div className="flex items-center">
                      <MapPin className="mr-2 h-4 w-4" />
                      Office
                    </div>
                  </SelectItem>
                  <SelectItem value="remote">
                    <div className="flex items-center">
                      <MapPin className="mr-2 h-4 w-4" />
                      Remote/Home
                    </div>
                  </SelectItem>
                  <SelectItem value="client-site">
                    <div className="flex items-center">
                      <MapPin className="mr-2 h-4 w-4" />
                      Client Site
                    </div>
                  </SelectItem>
                  <SelectItem value="other">
                    <div className="flex items-center">
                      <MapPin className="mr-2 h-4 w-4" />
                      Other
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any additional notes about your work day..."
                rows={3}
              />
            </div>

            <div className="bg-muted/50 p-4 rounded-lg">
              <h4 className="font-medium mb-2">Today's Schedule</h4>
              <div className="space-y-1 text-sm text-muted-foreground">
                <p>Expected hours: 8 hours</p>
                <p>Core hours: 10:00 AM - 4:00 PM</p>
                <p>Lunch break: 12:00 PM - 1:00 PM</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
          <CardDescription>Your attendance history for the past few days</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div>
                <p className="font-medium">Yesterday - January 16, 2024</p>
                <p className="text-sm text-muted-foreground">Check-in: 9:00 AM • Check-out: 5:30 PM</p>
              </div>
              <Badge className="bg-green-100 text-green-800">Present</Badge>
            </div>
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div>
                <p className="font-medium">Monday - January 15, 2024</p>
                <p className="text-sm text-muted-foreground">Check-in: 9:15 AM • Check-out: 5:45 PM</p>
              </div>
              <Badge className="bg-yellow-100 text-yellow-800">Late</Badge>
            </div>
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div>
                <p className="font-medium">Friday - January 12, 2024</p>
                <p className="text-sm text-muted-foreground">Check-in: 8:45 AM • Check-out: 5:15 PM</p>
              </div>
              <Badge className="bg-green-100 text-green-800">Present</Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
