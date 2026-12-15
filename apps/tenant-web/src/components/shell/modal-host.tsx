"use client";

import * as React from "react";
import { useModalStore } from "@/lib/orbita/modal-store";
import { changedValues } from "@/lib/changed-values";
import { FormBuilder } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import {
  OrbitaSheet,
  OrbitaSheetContent,
  OrbitaSheetHeader,
  OrbitaSheetBody,
  OrbitaSheetFooter,
} from "@/components/ui/orbita-sheet";
import { ConfirmDialogRenderer } from "@/components/shared/confirm-dialog";
import { toast } from "sonner";
import { hasLeft } from "@/lib/employee-status";
import { cn } from "@/lib/utils";
import { Check, ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";
import type { FieldDef } from "@/components/shared/form-field";
import { useCrud } from "@/hooks/use-crud";
import { useBaseCurrency } from "@/hooks/use-base-currency";
import { useAuthStore } from "@/lib/stores/auth-store";
import { departmentService, positionService, employeeService, currencyService, leaveTypeService, scheduleService, roleService, performanceCycleService, performanceTemplateService, countryService, cityService, jobService, documentFolderService, benefitService, expenseCategoryService, salaryStructureService, taxSchemeService } from "@/services/crud";
import { useCan, usePermission } from "@/hooks/use-permission";
import { isFieldSensitive } from "@/lib/orbita/rbac";
import type { ActionId } from "@/lib/orbita/rbac";
import { validateDateConstraints } from "@/lib/form-date-validation";

const NONE_OPTION = { label: "— None —", value: "__none__" };

const TONE_BG: Record<string, string> = {
  primary: "bg-primary/10 text-primary ring-primary/15",
  success: "bg-success/10 text-success ring-success/20",
  warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
  destructive: "bg-destructive/10 text-destructive ring-destructive/20",
  info: "bg-info/10 text-info ring-info/20",
  emerald: "bg-accent text-accent-foreground ring-accent/30",
};

export function ModalHost() {
  const { open, action, closeAction, confirmOpen, confirm, closeConfirm } = useModalStore();
  const [values, setValues] = React.useState<Record<string, unknown>>({});
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(false);
  const [currentStep, setCurrentStep] = React.useState(0);
  /** The form as loaded, so an edit saves only what the person changed. */
  const loadedValues = React.useRef<Record<string, unknown>>({});

  // Field-level write-gating: a field marked `sensitive` OR whose catalog id
  // (`catalogField ?? name`) the RBAC field catalog marks sensitive is hidden
  // unless the signed-in user's permissions for this action's module include
  // it. Fields with no module or no catalog match are always shown — this
  // only restricts fields the RBAC catalog actually models, never structural
  // ones the catalog doesn't know about.
  const permAction: ActionId = action?.crudMode === "update" ? "edit" : "create";
  const editPerm = usePermission(action?.module ?? "", permAction);
  const canManage = useCan(action?.module ?? "", "edit");
  const createPerm = usePermission(action?.module ?? "", "create");
  // Someone editing their own open request (a pending claim) has no edit right:
  // they see the fields they could fill in when they made it. The API decides
  // whether the change is allowed.
  const modulePerm = permAction === "edit" && !editPerm.allowed && createPerm.allowed ? createPerm : editPerm;
  // Fields that were never meant for this person, so hiding them isn't worth a notice.
  const notForMe = React.useCallback(
    (f: FieldDef) => (!!f.forOthers && modulePerm.scope === "own") || (!!f.managersOnly && !canManage) || (!!f.createOnly && action?.crudMode === "update"),
    [modulePerm.scope, canManage, action?.crudMode],
  );
  const filterFields = React.useCallback(
    (fields: FieldDef[]): FieldDef[] => {
      if (!action?.module) return fields;
      return fields.filter((f) => {
        if (notForMe(f)) return false;
        const catalogId = f.catalogField ?? f.name;
        const gated = f.sensitive || isFieldSensitive(action.module!, catalogId);
        if (!gated) return true;
        return modulePerm.visibleFields.includes(catalogId);
      });
    },
    [action?.module, modulePerm, notForMe],
  );

  // Steps (if any) with hidden fields removed; steps left with no visible
  // fields are dropped entirely so the stepper never shows an empty page.
  const steps = React.useMemo(() => {
    if (!action?.steps) return undefined;
    return action.steps
      .map((s) => ({ ...s, fields: filterFields(s.fields) }))
      .filter((s) => s.fields.length > 0);
  }, [action, filterFields]);

  const hiddenFieldCount = React.useMemo(() => {
    if (!action) return 0;
    const raw = (action.steps ? action.steps.flatMap((s) => s.fields) : action.fields ?? []).filter((f) => !notForMe(f));
    const visible = steps ? steps.flatMap((s) => s.fields) : filterFields(action.fields ?? []);
    return raw.length - visible.length;
  }, [action, steps, filterFields, notForMe]);

  // Determine all fields (from steps or flat fields)
  const allFields: FieldDef[] = React.useMemo(() => {
    if (!action) return [];
    if (steps) return steps.flatMap((s) => s.fields);
    return filterFields(action.fields ?? []);
  }, [action, steps, filterFields]);

  // Live option sources for "select" fields that opt in via optionsSource —
  // replaces hardcoded mock lists (department/position/manager/currency) with
  // real records from the tenant DB. Each source query only runs once the
  // open modal actually has a field asking for it.
  const wants = (source: FieldDef["optionsSource"]) => open && allFields.some((f) => f.optionsSource === source);
  const { items: departments } = useCrud("departments", departmentService, { enabled: wants("departments") || wants("audiences") });
  const { items: positions } = useCrud("positions", positionService, { enabled: wants("positions") });
  const { items: currencies } = useCrud("currencies", currencyService, { enabled: wants("currencies") });
  const { items: employeeCandidates } = useCrud("employees", employeeService, { enabled: wants("managers") || wants("employees") || wants("colleagues") || wants("meetingPartners") });
  const { scope: peopleScope } = usePermission("employee", "view");
  const myEmployeeId = useAuthStore((s) => s.user?.employeeId);
  const { items: leaveTypeCandidates } = useCrud("leaveTypes", leaveTypeService, { enabled: wants("leaveTypes") || wants("leaveTypesEncashable") });
  const { items: scheduleCandidates } = useCrud("schedules", scheduleService, { enabled: wants("schedules") });
  const { items: roleCandidates } = useCrud("roles", roleService, { enabled: wants("roles") });
  const { items: cycleCandidates } = useCrud("performanceCycles", performanceCycleService, { enabled: wants("performanceCycles") });
  const { items: templateCandidates } = useCrud("performanceTemplates", performanceTemplateService, { enabled: wants("performanceTemplates") });
  const { items: countryCandidates } = useCrud("countries", countryService, { enabled: wants("countries") || wants("cities") });
  const { items: cityCandidates } = useCrud("cities", cityService, { enabled: wants("cities") });
  const { items: jobCandidates } = useCrud("jobs", jobService, { enabled: wants("jobs") });
  const { items: folderCandidates } = useCrud("documentFolders", documentFolderService, { enabled: wants("documentFolders") });
  const { items: benefitCandidates } = useCrud("benefits", benefitService, { enabled: wants("benefits") });
  const { items: expenseCategoryCandidates } = useCrud("expenseCategories", expenseCategoryService, { enabled: wants("expenseCategories") });
  const { items: salaryStructureCandidates } = useCrud("salaryStructures", salaryStructureService, { enabled: wants("salaryStructures") });
  const { items: taxSchemeCandidates } = useCrud("taxSchemes", taxSchemeService, { enabled: wants("taxSchemes") });

  const { code: baseCurrency } = useBaseCurrency();
  // Read through a ref when filling defaults, so currencies arriving late never reset a form in use.
  const baseCurrencyRef = React.useRef(baseCurrency);
  React.useEffect(() => {
    baseCurrencyRef.current = baseCurrency;
  }, [baseCurrency]);

  const liveOptions = React.useMemo(() => {
    const me = employeeCandidates.find((e) => e.id === myEmployeeId);
    const employees = employeeCandidates
      .filter((e) => e.id !== action?.editId)
      .map((e) => ({ label: e.name, value: e.id }));
    return {
      departments: departments.map((d) => ({ label: d.name, value: d.id })),
      // Audiences are matched by department name on the API (utils/audience.ts).
      audiences: [{ label: "Everyone", value: "all" }, { label: "Managers only", value: "managers" }, ...departments.map((d) => ({ label: d.name, value: d.name }))],
      positions: [...positions.map((p) => ({ label: p.name, value: p.id })), NONE_OPTION],
      // Someone who has left can't manage anyone.
      managers: [...employeeCandidates.filter((e) => e.id !== action?.editId && !hasLeft(e)).map((e) => ({ label: e.name, value: e.id })), NONE_OPTION],
      employees,
      // People you can recognise or nominate: current staff other than yourself.
      colleagues: employeeCandidates.filter((e) => e.id !== myEmployeeId && !hasLeft(e)).map((e) => ({ label: e.name, value: e.id })),
      // Who the API lets this person book: their manager and direct reports, wider with a wider scope.
      meetingPartners: employeeCandidates.filter((e) => {
        if (e.id === myEmployeeId || hasLeft(e)) return false;
        if (peopleScope === "all") return true;
        if (e.managerId === myEmployeeId || e.id === me?.managerId) return true;
        return peopleScope === "department" && !!me?.departmentId && e.departmentId === me.departmentId;
      }).map((e) => ({ label: e.name, value: e.id })),
      benefits: benefitCandidates.map((b) => ({ label: b.name, value: b.id })),
      expenseCategories: expenseCategoryCandidates.filter((c) => c.isActive !== false).map((c) => ({ label: c.name, value: c.id })),
      // Only admin-enabled currencies (Settings -> Currencies) are offered here.
      currencies: currencies.filter((c) => c.isEnabled).map((c) => ({ label: `${c.code} — ${c.name}`, value: c.code })),
      leaveTypes: leaveTypeCandidates.map((t) => ({ label: t.name, value: t.id })),
      leaveTypesEncashable: leaveTypeCandidates.filter((t) => t.isEncashable).map((t) => ({ label: t.name, value: t.id })),
      schedules: scheduleCandidates.map((s) => ({ label: `${s.name} (${s.startTime}–${s.endTime})`, value: s.id })),
      roles: [NONE_OPTION, ...roleCandidates.map((r) => ({ label: r.name, value: r.id }))],
      performanceCycles: cycleCandidates.map((c) => ({ label: c.name, value: c.id })),
      performanceTemplates: [NONE_OPTION, ...templateCandidates.map((t) => ({ label: t.name, value: t.id }))],
      countries: countryCandidates.map((c) => ({ label: c.name, value: c.name })),
      // Cities are cascade-filtered by the form's currently selected country below.
      cities: cityCandidates.map((c) => ({ label: c.name, value: c.name, countryCode: c.countryCode })),
      jobs: jobCandidates.map((j) => ({ label: j.title, value: j.id })),
      // "General" is where the API files anything without a folder, so it is always offered.
      documentFolders: ["General", ...folderCandidates.map((f) => f.name).filter((n) => n !== "General")].map((n) => ({ label: n, value: n })),
      // Both are optional on their forms, so each offers an explicit "none".
      salaryStructures: [NONE_OPTION, ...salaryStructureCandidates.filter((s) => s.isActive !== false).map((s) => ({ label: s.name, value: s.id }))],
      taxSchemes: [NONE_OPTION, ...taxSchemeCandidates.filter((t) => t.isActive !== false).map((t) => ({ label: t.name, value: t.id }))],
    };
  }, [departments, positions, currencies, employeeCandidates, myEmployeeId, leaveTypeCandidates, scheduleCandidates, roleCandidates, cycleCandidates, templateCandidates, countryCandidates, cityCandidates, jobCandidates, folderCandidates, benefitCandidates, expenseCategoryCandidates, salaryStructureCandidates, taxSchemeCandidates, action?.editId, peopleScope]);

  const withLiveOptions = React.useCallback(
    (fields: FieldDef[]): FieldDef[] =>
      fields.map((f) => {
        if (f.optionsSource === "cities") {
          const selectedCountryName = values.country;
          const countryCode = selectedCountryName
            ? countryCandidates.find((c) => c.name === selectedCountryName)?.code
            : undefined;
          const options = countryCode
            ? liveOptions.cities.filter((c) => c.countryCode === countryCode)
            : liveOptions.cities;
          return { ...f, options };
        }
        if (f.inBaseCurrency) return { ...f, label: `${f.label} (${baseCurrency})` };
        return f.optionsSource ? { ...f, options: liveOptions[f.optionsSource] } : f;
      }),
    [liveOptions, values.country, countryCandidates, baseCurrency],
  );

  // Reset form when action changes, prefilling from the entity record in edit mode
  React.useEffect(() => {
    if (allFields.length > 0) {
      const defaults: Record<string, unknown> = {};
      allFields.forEach((f) => {
        if (f.default !== undefined) defaults[f.name] = f.default;
        else if (f.optionsSource === "currencies") defaults[f.name] = baseCurrencyRef.current;
        else if (f.type === "toggle") defaults[f.name] = false;
        else if (f.type === "checkbox") defaults[f.name] = false;
        else if (f.type === "tags" || f.type === "multiselect") defaults[f.name] = [];
        else defaults[f.name] = "";
      });
      // Seed prefilled values (e.g. attendee/manager) over field defaults.
      if (action?.initialValues) {
        for (const [k, v] of Object.entries(action.initialValues)) {
          if (v !== undefined) defaults[k] = v;
        }
      }
      loadedValues.current = defaults;
      setValues(defaults);
    }
    setErrors({});
    setLoading(false);
    setCurrentStep(0);

    // Edit mode: fetch the record and prefill the form
    if (action?.crudMode === "update" && action.crudEntity && action.editId) {
      let cancelled = false;
      (async () => {
        try {
          const { fetchEntityById } = await import("@/services/crud-dispatcher");
          const record = await fetchEntityById(action.crudEntity!, action.editId!);
          if (!record || cancelled) return;
          const loaded = { ...loadedValues.current };
          for (const f of allFields) {
            // fieldMap maps form field name → entity field name
            const entityKey = action.fieldMap?.[f.name] ?? f.name;
            let v = f.loadFrom ? record[f.loadFrom] : record[entityKey] ?? record[f.name];
            // Currency pickers hold codes; records carry an id plus the code.
            if (f.optionsSource === "currencies" && typeof record.currency === "string") v = record.currency;
            if (v === undefined || v === null) continue;
            if (f.type === "select" && f.options) {
              // Entity values may differ in casing or be stored as labels — resolve to an option value
              const str = String(v);
              const match =
                f.options.find((o) => o.value === str) ??
                f.options.find(
                  (o) =>
                    o.value.toLowerCase() === str.toLowerCase() ||
                    o.label.toLowerCase() === str.toLowerCase(),
                );
              if (!match) continue;
              v = match.value;
            }
            loaded[f.name] = v;
          }
          loadedValues.current = loaded;
          setValues(loaded);
        } catch {
          // Saving a form that isn't showing the record would overwrite it with
          // defaults. Screens that pass the record themselves are fine.
          if (!cancelled && !action.initialValues) {
            toast.error("Could not load this record to edit it");
            closeAction();
          }
        }
      })();
      return () => {
        cancelled = true;
      };
    }
  }, [action, allFields]);

  const handleChange = (name: string, v: unknown) => {
    setValues((s) => ({ ...s, [name]: v }));
    setErrors((e) => ({ ...e, [name]: "" }));
  };

  // Validate only the fields in the current step (for multi-step) or all fields.
  // Runs before every step advance and before final submit, in both create and edit mode.
  const validateStep = (stepIndex?: number): boolean => {
    const fieldsToValidate = stepIndex !== undefined && steps
      ? steps[stepIndex].fields
      : allFields;
    const errs: Record<string, string> = {};
    fieldsToValidate.forEach((f) => {
      const v = values[f.name];
      const empty =
        v === undefined ||
        v === "" ||
        v === null ||
        (Array.isArray(v) && v.length === 0);
      if (f.required && empty) {
        errs[f.name] = `${f.label} is required`;
        return;
      }
      if (f.type === "number" && !empty) {
        const n = Number(v);
        if (Number.isNaN(n)) errs[f.name] = `${f.label} must be a number`;
        else if (f.min !== undefined && n < f.min) errs[f.name] = `${f.label} must be ${f.min} or more`;
        else if (f.max !== undefined && n > f.max) errs[f.name] = `${f.label} must be ${f.max} or less`;
      }
      if (f.type === "email" && v) {
        const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v));
        if (!ok) errs[f.name] = "Enter a valid email";
      }
      // Guards against sending an unparsable date to the backend (e.g. a stray non-ISO string).
      if (f.type === "date" && !empty && Number.isNaN(new Date(String(v)).getTime())) {
        errs[f.name] = `${f.label} is not a valid date`;
      }
    });
    Object.assign(errs, validateDateConstraints(fieldsToValidate, values));
    // Merge: keep error state for steps not being (re-)validated right now, replace it for
    // the fields we just checked — so navigating between steps doesn't silently drop errors.
    setErrors((prev) => {
      const next = { ...prev };
      fieldsToValidate.forEach((f) => delete next[f.name]);
      return { ...next, ...errs };
    });
    return Object.keys(errs).length === 0;
  };

  const isMultiStep = !!steps && steps.length > 0;
  const totalSteps = steps?.length ?? 0;

  const handleNext = () => {
    if (!validateStep(currentStep)) return;
    if (currentStep < totalSteps - 1) {
      setCurrentStep((s) => s + 1);
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep((s) => s - 1);
    }
  };

  const handleSubmit = async () => {
    // For multi-step, validate ALL steps
    if (isMultiStep) {
      let allValid = true;
      for (let i = 0; i < totalSteps; i++) {
        if (!validateStep(i)) {
          allValid = false;
          setCurrentStep(i); // Jump to the first invalid step
          return;
        }
      }
      if (!allValid) return;
    } else {
      if (!validateStep()) return;
    }

    setLoading(true);
    try {
      if (action?.crudEntity) {
        const { performCrudAction } = await import("@/services/crud-dispatcher");
        let payload = values;
        if (action.crudMode === "update") {
          const numberFields = new Set(allFields.filter((f) => f.type === "number").map((f) => f.name));
          payload = changedValues(loadedValues.current, values, numberFields);
          if (Object.keys(payload).length === 0) {
            toast.info("Nothing was changed");
            closeAction();
            return;
          }
        }
        await performCrudAction(action.crudEntity, action.crudMode ?? "create", action.editId, payload, action.fieldMap);
        toast.success(action.crudMode === "update" ? "Updated successfully" : "Created successfully");
        // The signed-in user's own record: their name, title and department show around the app.
        if (action.crudEntity === "employees" && action.editId && action.editId === myEmployeeId) void useAuthStore.getState().refreshPermissions();
        closeAction();
        return;
      }
      if (!action?.onSubmit) {
        toast.success("Done");
        closeAction();
        return;
      }
      const result = await new Promise<string>((resolve, reject) => {
        setTimeout(async () => {
          try {
            resolve(await action.onSubmit!(values));
          } catch (e) {
            reject(e);
          }
        }, 600);
      });
      toast.success(result);
      closeAction();
    } catch (e) {
      toast.error((e instanceof Error ? e.message : undefined) ?? "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  if (!action) {
    return (
      <ConfirmDialogRenderer
        open={confirmOpen}
        options={confirm}
        onOpenChange={(v) => !v && closeConfirm()}
      />
    );
  }

  const icon = action.icon;
  const iconTone = action.iconTone ?? "primary";

  // Render form content (single or multi-step)
  let formContent: React.ReactNode;
  if (isMultiStep && steps) {
    const step = steps[Math.min(currentStep, steps.length - 1)];
    formContent = (
      <div>
        {/* Step progress indicator */}
        <div className="mb-6 flex items-center gap-2">
          {steps.map((s, i) => (
            <React.Fragment key={i}>
              <button
                onClick={() => i < currentStep && setCurrentStep(i)}
                disabled={i > currentStep}
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold transition-all",
                  i < currentStep && "bg-primary text-primary-foreground cursor-pointer hover:bg-primary/90",
                  i === currentStep && "bg-primary text-primary-foreground ring-4 ring-primary/15",
                  i > currentStep && "bg-muted text-muted-foreground",
                )}
              >
                {i < currentStep ? <Check className="h-4 w-4" /> : i + 1}
              </button>
              {i < totalSteps - 1 && (
                <div className={cn("h-0.5 flex-1 rounded-full transition-colors", i < currentStep ? "bg-primary" : "bg-border")} />
              )}
            </React.Fragment>
          ))}
        </div>
        {/* Step title */}
        <div className="mb-4">
          <h3 className="text-[15px] font-semibold text-foreground">{step.title}</h3>
          {step.description && <p className="text-[13px] text-muted-foreground">{step.description}</p>}
        </div>
        {/* Step fields */}
        <FormBuilder
          fields={withLiveOptions(step.fields)}
          values={values}
          onChange={handleChange}
          errors={errors}
        />
      </div>
    );
  } else if (allFields.length > 0) {
    formContent = (
      <FormBuilder
        fields={withLiveOptions(allFields)}
        values={values}
        onChange={handleChange}
        errors={errors}
      />
    );
  } else {
    formContent = <p className="text-sm text-muted-foreground py-4">This action has no configuration.</p>;
  }

  // Footer with step navigation
  const footer = isMultiStep ? (
    <>
      <Button variant="outline" onClick={closeAction} disabled={loading}>
        Cancel
      </Button>
      <div className="flex-1" />
      {currentStep > 0 && (
        <Button variant="outline" onClick={handlePrev} disabled={loading} className="gap-1.5">
          <ChevronLeft className="h-4 w-4" /> Back
        </Button>
      )}
      {currentStep < totalSteps - 1 ? (
        <Button onClick={handleNext} className="gap-1.5">
          Next <ChevronRight className="h-4 w-4" />
        </Button>
      ) : (
        <Button onClick={handleSubmit} disabled={loading} className="gap-1.5">
          {loading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" />}
          {action.submitLabel ?? "Submit"}
        </Button>
      )}
    </>
  ) : (
    <>
      <Button variant="outline" onClick={closeAction} disabled={loading}>
        Cancel
      </Button>
      <Button onClick={handleSubmit} disabled={loading} className="gap-1.5">
        {loading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" />}
        {action.submitLabel ?? "Submit"}
      </Button>
    </>
  );

  const headerIcon = icon ? (
    <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl ring-1", TONE_BG[iconTone])}>
      {React.createElement(icon, { className: "h-5 w-5" })}
    </div>
  ) : null;

  const sheetSize = action.size === "xl" ? "xl" : action.size === "lg" ? "lg" : "lg";

  return (
    <>
      <OrbitaSheet open={open} onOpenChange={(v) => !v && closeAction()}>
        <OrbitaSheetContent size={sheetSize} side="right">
          <OrbitaSheetHeader
            title={action.title}
            description={[action.description, isMultiStep && `Step ${currentStep + 1} of ${totalSteps}`].filter(Boolean).join(" · ") || undefined}
            icon={headerIcon}
          />
          <OrbitaSheetBody>
            {hiddenFieldCount > 0 && (
              <div className="mb-4 flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3">
                <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
                <p className="text-[13px] text-muted-foreground">
                  <span className="font-medium text-foreground">Field-level restrictions active:</span>{" "}
                  {`${hiddenFieldCount} field${hiddenFieldCount === 1 ? "" : "s"} hidden by your role's permissions.`}
                </p>
              </div>
            )}
            {formContent}
          </OrbitaSheetBody>
          <OrbitaSheetFooter>{footer}</OrbitaSheetFooter>
        </OrbitaSheetContent>
      </OrbitaSheet>
      <ConfirmDialogRenderer
        open={confirmOpen}
        options={confirm}
        onOpenChange={(v) => !v && closeConfirm()}
      />
    </>
  );
}
