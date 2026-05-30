"use client"

import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Eye, Edit } from "lucide-react"
import { EditAttendanceModal } from "@/components/ui/edit-attendance-modal"

export type AttendanceRecordRow = {
  id: string
  userId?: string
  date: string
  checkIn?: string | null
  checkOut?: string | null
  status: string
  notes?: string | null
  isOvertime?: boolean
  overtimeHours?: number
  approvalStatus?: string
  user?: {
    firstName?: string
    lastName?: string
    email?: string
    department?: { name?: string }
  }
}

function formatTime(value?: string | null) {
  if (!value) return "—"
  return new Date(value).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
}

export function AttendanceRecordActions({
  record,
  canEdit = false,
}: {
  record: AttendanceRecordRow
  canEdit?: boolean
}) {
  const { t } = useTranslation("attendance")
  const [viewOpen, setViewOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)

  return (
    <>
      <div className="flex space-x-1">
        <Button variant="ghost" size="sm" aria-label={t("record_actions.view")} onClick={() => setViewOpen(true)}>
          <Eye className="h-4 w-4" />
        </Button>
        {canEdit && (
          <Button variant="ghost" size="sm" aria-label={t("record_actions.edit")} onClick={() => setEditOpen(true)}>
            <Edit className="h-4 w-4" />
          </Button>
        )}
      </div>

      <Dialog open={viewOpen} onOpenChange={setViewOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("record_actions.dialog_title")}</DialogTitle>
            <DialogDescription>
              {record.user?.firstName} {record.user?.lastName} ·{" "}
              {new Date(record.date).toLocaleDateString()}
            </DialogDescription>
          </DialogHeader>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <dt className="text-muted-foreground">{t("record_actions.status")}</dt>
            <dd className="font-medium">{record.status}</dd>
            <dt className="text-muted-foreground">{t("record_actions.check_in")}</dt>
            <dd>{formatTime(record.checkIn)}</dd>
            <dt className="text-muted-foreground">{t("record_actions.check_out")}</dt>
            <dd>{formatTime(record.checkOut)}</dd>
            {record.isOvertime && (
              <>
                <dt className="text-muted-foreground">{t("record_actions.overtime")}</dt>
                <dd>{(record.overtimeHours ?? 0).toFixed(2)} h</dd>
              </>
            )}
            {record.approvalStatus && (
              <>
                <dt className="text-muted-foreground">{t("record_actions.approval")}</dt>
                <dd>{record.approvalStatus}</dd>
              </>
            )}
            {record.notes && (
              <>
                <dt className="text-muted-foreground col-span-2">{t("record_actions.notes")}</dt>
                <dd className="col-span-2">{record.notes}</dd>
              </>
            )}
          </dl>
        </DialogContent>
      </Dialog>

      {canEdit && (
        <EditAttendanceModal
          isOpen={editOpen}
          onClose={() => setEditOpen(false)}
          attendanceRecord={{
            id: record.id,
            checkIn: record.checkIn ?? undefined,
            checkOut: record.checkOut ?? undefined,
            status: record.status,
            notes: record.notes ?? undefined,
            user: record.user
              ? {
                  firstName: record.user.firstName ?? "",
                  lastName: record.user.lastName ?? "",
                }
              : undefined,
          }}
        />
      )}
    </>
  )
}
