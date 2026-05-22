"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Clock } from "lucide-react"
import { useUpdateAttendanceRecord } from "@/lib/hooks/use-attendance"
import { toast } from "sonner"

interface EditAttendanceModalProps {
  isOpen: boolean
  onClose: () => void
  attendanceRecord: {
    id: string
    checkIn?: string
    checkOut?: string
    status: string
    notes?: string
    user?: {
      firstName: string
      lastName: string
    }
  } | null
}

export function EditAttendanceModal({ isOpen, onClose, attendanceRecord }: EditAttendanceModalProps) {
  const [checkInTime, setCheckInTime] = useState("")
  const [checkOutTime, setCheckOutTime] = useState("")
  const [status, setStatus] = useState("")
  const [notes, setNotes] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const updateMutation = useUpdateAttendanceRecord()

  // Initialize form data when modal opens
  useEffect(() => {
    if (attendanceRecord && isOpen) {
      setCheckInTime(attendanceRecord.checkIn ? formatTimeForInput(attendanceRecord.checkIn) : "")
      setCheckOutTime(attendanceRecord.checkOut ? formatTimeForInput(attendanceRecord.checkOut) : "")
      setStatus(attendanceRecord.status || "")
      setNotes(attendanceRecord.notes || "")
    }
  }, [attendanceRecord, isOpen])

  const formatTimeForInput = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    })
  }

  const mergeTimeOnRecordDate = (timeHHmm: string, isoDate?: string) => {
    const base = isoDate ? new Date(isoDate) : new Date()
    const [hours, minutes] = timeHHmm.split(":").map(Number)
    base.setHours(hours, minutes, 0, 0)
    return base.toISOString()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!attendanceRecord) return

    setIsSubmitting(true)
    try {
      const updates: {
        checkIn?: string
        checkOut?: string
        status?: string
        notes?: string
      } = {}
      
      if (checkInTime) {
        updates.checkIn = mergeTimeOnRecordDate(
          checkInTime,
          attendanceRecord.checkIn,
        )
      }
      
      if (checkOutTime) {
        updates.checkOut = mergeTimeOnRecordDate(
          checkOutTime,
          attendanceRecord.checkOut ?? attendanceRecord.checkIn,
        )
      }
      
      if (status) {
        updates.status = status
      }
      
      if (notes !== undefined) {
        updates.notes = notes
      }

      await updateMutation.mutateAsync({
        id: attendanceRecord.id,
        updates
      })

      toast.success("Attendance record updated successfully!")
      onClose()
    } catch (error) {
      // Error is handled by the mutation
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClose = () => {
    if (!isSubmitting) {
      onClose()
    }
  }

  const statusOptions = [
    { value: "PRESENT", label: "Present" },
    { value: "ABSENT", label: "Absent" },
    { value: "LATE", label: "Late" },
    { value: "HALF_DAY", label: "Half Day" },
    { value: "SICK_LEAVE", label: "Sick Leave" },
    { value: "VACATION", label: "Vacation" }
  ]

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="w-[95vw] max-w-[425px] mx-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Edit Attendance Record</DialogTitle>
          <DialogDescription className="mt-1">
            Update the attendance record for {attendanceRecord?.user ? 
              `${attendanceRecord.user.firstName} ${attendanceRecord.user.lastName}` : 
              'this employee'
            }
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Time Fields - Responsive Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Check In Time */}
            <div className="space-y-2">
              <Label htmlFor="checkInTime">Check In Time</Label>
              <div className="relative">
                <Input
                  id="checkInTime"
                  type="time"
                  value={checkInTime}
                  onChange={(e) => setCheckInTime(e.target.value)}
                  placeholder="--:--"
                  disabled={isSubmitting}
                  className="pr-10 w-full"
                />
                <Clock className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              </div>
            </div>

            {/* Check Out Time */}
            <div className="space-y-2">
              <Label htmlFor="checkOutTime">Check Out Time</Label>
              <div className="relative">
                <Input
                  id="checkOutTime"
                  type="time"
                  value={checkOutTime}
                  onChange={(e) => setCheckOutTime(e.target.value)}
                  placeholder="--:--"
                  disabled={isSubmitting}
                  className="pr-10 w-full"
                />
                <Clock className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              </div>
            </div>
          </div>

          {/* Status */}
          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <Select value={status} onValueChange={setStatus} disabled={isSubmitting}>
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add any notes about this attendance record..."
              rows={3}
              disabled={isSubmitting}
              className="resize-none"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row justify-end gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
              className="w-full sm:w-auto order-2 sm:order-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || updateMutation.isPending}
              className="bg-green-600 hover:bg-green-700 w-full sm:w-auto order-1 sm:order-2"
            >
              {isSubmitting || updateMutation.isPending ? (
                <>
                  <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Updating...
                </>
              ) : (
                "Update Record"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
