"use client";

import { create } from "zustand";
import type { FieldDef } from "@/components/shared/form-field";
import type { LucideIcon } from "lucide-react";
import type { ConfirmOptions } from "@/components/shared/confirm-dialog";

export type FormLayout = "dialog" | "sheet";

export type FormStep = {
  title: string;
  description?: string;
  fields: FieldDef[];
};

export type ActionDef = {
  id: string;
  title: string;
  description?: string;
  icon?: LucideIcon;
  iconTone?: "primary" | "success" | "warning" | "destructive" | "info" | "emerald";
  fields?: FieldDef[];
  /** Multi-step form: when set, fields are ignored and steps are used instead */
  steps?: FormStep[];
  submitLabel?: string;
  layout?: FormLayout;
  size?: "sm" | "default" | "lg" | "xl";
  // returns success message OR throws
  onSubmit?: (values: Record<string, unknown>) => string | Promise<string>;
  // custom renderer id (for detail sheets etc.)
  customRenderer?: string;
  customData?: unknown;
  /** When set, the ModalHost will call the corresponding CRUD service instead of onSubmit */
  crudEntity?: string;
  /** "create" | "update" — determines which CRUD operation to perform */
  crudMode?: "create" | "update";
  /** For update mode, the ID of the entity being edited */
  editId?: string;
  /** Map form field names to entity field names (if they differ) */
  fieldMap?: Record<string, string>;
  /** Seed values for a create form (e.g. prefill the attendee/manager). Merged over field defaults. */
  initialValues?: Record<string, unknown>;
  /** RBAC module id (from lib/orbita/rbac.ts MODULES) this form belongs to — enables field-level write-gating in ModalHost */
  module?: string;
};

type ModalState = {
  open: boolean;
  action: ActionDef | null;
  confirmOpen: boolean;
  confirm: ConfirmOptions | null;

  openAction: (action: ActionDef) => void;
  closeAction: () => void;

  openConfirm: (opts: ConfirmOptions) => void;
  closeConfirm: () => void;
};

export const useModalStore = create<ModalState>((set) => ({
  open: false,
  action: null,
  confirmOpen: false,
  confirm: null,

  openAction: (action) => set({ open: true, action }),
  closeAction: () => set({ open: false, action: null }),

  openConfirm: (opts) => set({ confirmOpen: true, confirm: opts }),
  closeConfirm: () => set({ confirmOpen: false, confirm: null }),
}));

// Convenience helpers (callable from anywhere)
export function openAction(action: ActionDef) {
  useModalStore.getState().openAction(action);
}

export function closeAction() {
  useModalStore.getState().closeAction();
}

export function openConfirm(opts: ConfirmOptions) {
  useModalStore.getState().openConfirm(opts);
}
