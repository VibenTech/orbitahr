"use client"

import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useCreateAsset, useUpdateAsset } from "@/lib/hooks/use-assets"
import {
  LIMITS,
  requiredText,
  optionalText,
  optionalLongText,
  optionalMoneyString,
} from "@/lib/validation/limits"

const CONDITIONS = ['EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'DAMAGED'] as const
const STATUSES   = ['AVAILABLE', 'MAINTENANCE', 'RETIRED', 'LOST'] as const

const COMMON_CATEGORIES = [
  'Electronics', 'Furniture', 'Vehicle', 'IT Equipment', 'Office Supplies',
  'Machinery', 'Tools', 'Software License', 'Other',
]

const assetSchema = z.object({
  name: requiredText("Name", LIMITS.NAME),
  category: requiredText("Category", LIMITS.SHORT),
  description: optionalLongText("Description", LIMITS.LONG),
  serialNumber: optionalText("Serial number", LIMITS.SHORT),
  purchaseDate: optionalText("Purchase date", LIMITS.TINY),
  purchasePrice: optionalMoneyString("Purchase price"),
  currentValue: optionalMoneyString("Current value"),
  condition: z.enum(CONDITIONS),
  status: z.enum(STATUSES),
  location: optionalText("Location", LIMITS.SHORT),
  notes: optionalLongText("Notes", LIMITS.LONG),
})

type FormData = z.infer<typeof assetSchema>

interface Props {
  open: boolean
  onClose: () => void
  asset?: any
}

export function CreateEditAssetModal({ open, onClose, asset }: Props) {
  const isEditing = !!asset
  const create = useCreateAsset()
  const update = useUpdateAsset()

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(assetSchema),
    defaultValues: {
      name: '', category: '', description: '', serialNumber: '',
      purchaseDate: '', purchasePrice: '', currentValue: '',
      condition: 'GOOD', status: 'AVAILABLE', location: '', notes: '',
    },
  })

  useEffect(() => {
    if (asset) {
      reset({
        name: asset.name ?? '',
        category: asset.category ?? '',
        description: asset.description ?? '',
        serialNumber: asset.serialNumber ?? '',
        purchaseDate: asset.purchaseDate ? asset.purchaseDate.split('T')[0] : '',
        purchasePrice: asset.purchasePrice != null ? String(asset.purchasePrice) : '',
        currentValue: asset.currentValue != null ? String(asset.currentValue) : '',
        condition: asset.condition ?? 'GOOD',
        status: asset.status ?? 'AVAILABLE',
        location: asset.location ?? '',
        notes: asset.notes ?? '',
      })
    } else {
      reset({
        name: '', category: '', description: '', serialNumber: '',
        purchaseDate: '', purchasePrice: '', currentValue: '',
        condition: 'GOOD', status: 'AVAILABLE', location: '', notes: '',
      })
    }
  }, [asset, reset])

  const onSubmit = async (data: FormData) => {
    const payload = {
      name: data.name,
      category: data.category,
      description: data.description || undefined,
      serialNumber: data.serialNumber || undefined,
      purchaseDate: data.purchaseDate || undefined,
      purchasePrice: data.purchasePrice ? parseFloat(data.purchasePrice) : undefined,
      currentValue: data.currentValue ? parseFloat(data.currentValue) : undefined,
      condition: data.condition,
      location: data.location || undefined,
      notes: data.notes || undefined,
    }

    if (isEditing) {
      await update.mutateAsync({ id: asset.id, data: { ...payload, status: data.status } })
    } else {
      await create.mutateAsync(payload)
    }
    onClose()
  }

  const isPending = create.isPending || update.isPending

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-2xl">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <SheetTitle>{isEditing ? "Edit Asset" : "Create New Asset"}</SheetTitle>
          <SheetDescription>
            {isEditing ? "Update asset details and status." : "Register a new asset in your inventory."}
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label htmlFor="name">Asset Name *</Label>
              <Input id="name" {...register('name')} placeholder="e.g. MacBook Pro 14-inch" />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>

            <div className="space-y-1">
              <Label htmlFor="category">Category *</Label>
              <input type="hidden" {...register('category')} />
              <Select value={watch('category')} onValueChange={(v) => setValue('category', v, { shouldValidate: true })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {COMMON_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.category && <p className="text-xs text-destructive">Category is required</p>}
            </div>

            <div className="space-y-1">
              <Label htmlFor="serialNumber">Serial Number</Label>
              <Input id="serialNumber" {...register('serialNumber')} placeholder="SN-XXXXXXXX" />
            </div>

            <div className="space-y-1">
              <Label htmlFor="location">Location</Label>
              <Input id="location" {...register('location')} placeholder="e.g. Office Floor 3, Desk 12" />
            </div>

            <div className="space-y-1">
              <Label htmlFor="purchaseDate">Purchase Date</Label>
              <Input id="purchaseDate" type="date" {...register('purchaseDate')} />
            </div>

            <div className="space-y-1">
              <Label htmlFor="purchasePrice">Purchase Price ($)</Label>
              <Input id="purchasePrice" type="number" step="0.01" min="0" {...register('purchasePrice')} placeholder="0.00" />
            </div>

            <div className="space-y-1">
              <Label htmlFor="currentValue">Current Value ($)</Label>
              <Input id="currentValue" type="number" step="0.01" min="0" {...register('currentValue')} placeholder="0.00" />
            </div>

            <div className="space-y-1">
              <Label>Condition</Label>
              <Select value={watch('condition')} onValueChange={(v) => setValue('condition', v as FormData["condition"])}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CONDITIONS.map((c) => (
                    <SelectItem key={c} value={c}>{c.charAt(0) + c.slice(1).toLowerCase()}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {isEditing && (
              <div className="space-y-1">
                <Label>Status</Label>
                <Select value={watch('status')} onValueChange={(v) => setValue('status', v as FormData["status"])}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" {...register('description')} rows={2} placeholder="Optional description..." />
          </div>

          <div className="space-y-1">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" {...register('notes')} rows={2} placeholder="Internal notes..." />
          </div>

          </div>
          <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={isPending}>
              {isPending ? "Saving…" : isEditing ? "Save changes" : "Create asset"}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
