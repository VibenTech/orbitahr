"use client"

import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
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

interface Props {
  open: boolean
  onClose: () => void
  asset: any
}

export function AssignAssetModal({ open, onClose, asset }: Props) {
  const [selectedUserId, setSelectedUserId] = useState('')
  const [notes, setNotes] = useState('')
  const assign = useAssignAsset()
  const { data: empData } = useEmployees({ limit: 200 })
  const employees = empData?.data?.data ?? empData?.data ?? []

  const handleSubmit = async () => {
    if (!selectedUserId) return
    await assign.mutateAsync({ id: asset.id, data: { assignedToId: selectedUserId, notes: notes || undefined } })
    setSelectedUserId('')
    setNotes('')
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Assign Asset</DialogTitle>
          <DialogDescription>
            Assign <span className="font-semibold">{asset?.name}</span> ({asset?.assetTag}) to an employee.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-2">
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
                        <AvatarImage src={emp.avatar} />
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

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose} disabled={assign.isPending}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={!selectedUserId || assign.isPending}>
              {assign.isPending ? 'Assigning...' : 'Assign Asset'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
