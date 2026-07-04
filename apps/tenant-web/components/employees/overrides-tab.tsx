"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  ShieldAlert,
  Plus,
  Trash2,
  RefreshCw
} from "lucide-react"
import { usePermissions, useUserOverrides, useGrantOverride, useRevokeOverride } from "@/lib/hooks/use-settings"
import { useTranslation } from "react-i18next"

interface EmployeeOverridesTabProps {
  employeeId: string
}

export function EmployeeOverridesTab({ employeeId }: EmployeeOverridesTabProps) {
  const { t } = useTranslation()
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [selectedPermissionId, setSelectedPermissionId] = useState("")
  const [expiresAt, setExpiresAt] = useState("")

  const { data: allPermissions = [], isLoading: permsLoading } = usePermissions()
  const { data: overrides = [], isLoading: overridesLoading } = useUserOverrides(employeeId)

  const grantMutation = useGrantOverride()
  const revokeMutation = useRevokeOverride()

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedPermissionId) return

    try {
      await grantMutation.mutateAsync({
        userId: employeeId,
        permissionId: selectedPermissionId,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null
      })
      setIsDialogOpen(false)
      setSelectedPermissionId("")
      setExpiresAt("")
    } catch (err) {
      // Handled by hook
    }
  }

  const handleRevoke = async (permissionId: string) => {
    if (confirm("Are you sure you want to revoke this permission override?")) {
      try {
        await revokeMutation.mutateAsync({
          userId: employeeId,
          permissionId
        })
      } catch (err) {
        // Handled by hook
      }
    }
  }

  const formatExpiry = (dateStr?: string | null) => {
    if (!dateStr) return <Badge variant="secondary">Never</Badge>
    const date = new Date(dateStr)
    const isExpired = date < new Date()
    return (
      <div className="flex items-center gap-2">
        <Badge variant={isExpired ? "destructive" : "outline"}>
          {isExpired ? "Expired" : "Active"}
        </Badge>
        <span className="text-xs text-muted-foreground">
          {date.toLocaleString()}
        </span>
      </div>
    )
  }

  // Filter permissions that don't already have an active override
  const availablePermissions = allPermissions.filter(
    (p) => !overrides.some((o: any) => o.permissionId === p.id)
  )

  const isLoading = permsLoading || overridesLoading

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-primary" />
            Permission Overrides
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Grant temporary or permanent permission exceptions directly to this employee profile.
          </p>
        </div>
        <Button onClick={() => setIsDialogOpen(true)} className="sm:self-end">
          <Plus className="h-4 w-4 mr-2" />
          Grant Override
        </Button>
      </div>

      <Card className="border-0 shadow-md">
        <CardHeader className="border-b bg-muted/10">
          <CardTitle>Active Overrides</CardTitle>
          <CardDescription>
            List of direct custom permission overrides assigned to this employee.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Permission</TableHead>
                <TableHead>Group</TableHead>
                <TableHead>Status / Expiry</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : overrides.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center text-muted-foreground italic">
                    No custom overrides granted to this employee.
                  </TableCell>
                </TableRow>
              ) : (
                overrides.map((override: any) => (
                  <TableRow key={override.permissionId} className="group hover:bg-muted/30">
                    <TableCell>
                      <div className="space-y-0.5">
                        <p className="font-bold text-sm">{override.permission?.label || override.permission?.key}</p>
                        <Badge variant="outline" className="text-[10px] font-mono lowercase h-4 px-1">
                          {override.permission?.key}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="capitalize text-xs text-muted-foreground">
                      {override.permission?.group || "General"}
                    </TableCell>
                    <TableCell>{formatExpiry(override.expiresAt)}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => handleRevoke(override.permissionId)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleGrant}>
            <DialogHeader>
              <DialogTitle>Grant Permission Override</DialogTitle>
              <DialogDescription>
                Select a permission to explicitly assign to this user as a direct override.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="permission">Permission</Label>
                <Select
                  value={selectedPermissionId}
                  onValueChange={setSelectedPermissionId}
                  required
                >
                  <SelectTrigger id="permission">
                    <SelectValue placeholder="Select a permission..." />
                  </SelectTrigger>
                  <SelectContent>
                    {availablePermissions.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.label} ({p.key})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="expiry">Expiration Date & Time (Optional)</Label>
                <div className="relative">
                  <Input
                    id="expiry"
                    type="datetime-local"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full"
                  />
                </div>
                <p className="text-[10px] text-muted-foreground italic">
                  Leave blank to grant permanent access. Otherwise, the exception will be automatically removed at the specified time.
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDialogOpen(false)}
                disabled={grantMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={grantMutation.isPending || !selectedPermissionId}
              >
                {grantMutation.isPending && (
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                )}
                Grant Override
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
