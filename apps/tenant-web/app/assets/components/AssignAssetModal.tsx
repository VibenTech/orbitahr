"use client"

import { useState } from "react"
import { z } from "zod"
import { toast } from "sonner"
import { LIMITS, optionalLongText, validateForm } from "@/lib/validation/limits"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useAssignAsset } from "@/lib/hooks/use-assets"
import { useEmployees } from "@/lib/hooks/use-employees"

const assignAssetSchema = z.object({
  notes: optionalLongText("Notes", LIMITS.LONG),
})

interface Props {
  open: boolean
  onClose: () => void
  asset: any
}

export function AssignAssetModal({ open, onClose, asset }: Props) {
  const [selectedUserId, setSelectedUserId] = useState('')
  const [notes, setNotes] = useState('')
  const assign = useAssignAsset()
  const { data: employees = [] } = useEmployees({ limit: 200 })

  const handleSubmit = async () => {
    if (!selectedUserId) {
      toast.error("Please select an employee")
      return
    }

    const check = validateForm(assignAssetSchema, { notes })
    if (!check.success) {
      toast.error(check.firstError)
      return
    }

    await assign.mutateAsync({ id: asset.id, data: { assignedToId: selectedUserId, notes: notes.trim() || undefined } })
    setSelectedUserId('')
    setNotes('')
    onClose()
  }

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-[480px]">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <SheetTitle>Assign Asset</SheetTitle>
          <SheetDescription>
            Assign <span className="font-semibold">{asset?.name}</span> ({asset?.assetTag}) to an employee.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <div className="space-y-1">
            <Label>Select Employee *</Label>
            <Select value={selectedUserId} onValueChange={setSelectedUserId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose an employee..." />
              </SelectTrigger>
              <SelectContent>
                {employees.map((emp: any) => (
                  <SelectItem key={emp.id} value={emp.id}>
                    <div className="flex items-center gap-2">
                      <Avatar className="h-5 w-5">
                        <AvatarImage src={emp.avatar} alt={`${emp.firstName} ${emp.lastName} avatar`} />
                        <AvatarFallback className="text-[10px]">
                          {emp.firstName?.[0]}{emp.lastName?.[0]}
                        </AvatarFallback>
                      </Avatar>
                      <span>{emp.firstName} {emp.lastName}</span>
                      {emp.department?.name && (
                        <span className="text-muted-foreground text-xs">— {emp.department.name}</span>
                      )}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Notes</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Optional assignment notes..."
            />
          </div>

          </div>
          <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
            <Button variant="outline" className="flex-1" onClick={onClose} disabled={assign.isPending}>
              Cancel
            </Button>
            <Button className="flex-1" onClick={handleSubmit} disabled={!selectedUserId || assign.isPending}>
              {assign.isPending ? "Assigning…" : "Assign asset"}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
