"use client";

/**
 * Succession planning exports — key roles table and at-risk roles, built
 * from already-loaded data and handed to `downloadSheet` for CSV/Excel export.
 */
import type { SuccessionPlan } from "@/types";
import type { SuccessionRiskRole } from "@/hooks/use-succession-views";
import { downloadSheet } from "@/lib/spreadsheet";

const KEY_ROLES_HEADERS = [
  "Code", "Role", "Department", "Holder", "Successor", "Readiness", "Risk", "Risk score", "Last reviewed",
];

function keyRoleRow(p: SuccessionPlan) {
  return {
    Code: p.code,
    Role: p.role,
    Department: p.department,
    Holder: p.holder,
    Successor: p.successor,
    Readiness: p.readiness,
    Risk: p.riskLevel,
    "Risk score": p.riskScore ?? "",
    "Last reviewed": p.lastReviewed?.slice(0, 10) ?? "",
  };
}

export function exportKeyRolesReport(plans: SuccessionPlan[], format: "csv" | "xlsx" = "csv"): void {
  downloadSheet(plans.map(keyRoleRow), "succession-key-roles", format, {
    sheetName: "Key Roles",
    headers: KEY_ROLES_HEADERS,
  });
}

const RISK_HEADERS = ["Code", "Role", "Department", "Holder", "Risk level", "Risk score", "Reason", "Mitigation steps"];

function riskRow(r: SuccessionRiskRole) {
  return {
    Code: r.roleId,
    Role: r.role,
    Department: r.department,
    Holder: r.holder,
    "Risk level": r.riskLevel,
    "Risk score": r.riskScore,
    Reason: r.reason,
    "Mitigation steps": r.mitigation.join("; "),
  };
}

export function exportRiskReport(risks: SuccessionRiskRole[], format: "csv" | "xlsx" = "csv"): void {
  downloadSheet(risks.map(riskRow), "succession-risk", format, {
    sheetName: "Risk",
    headers: RISK_HEADERS,
  });
}

export function exportSuccessionPlanRow(risk: SuccessionRiskRole, format: "csv" | "xlsx" = "csv"): void {
  downloadSheet([riskRow(risk)], `succession-plan-${risk.roleId}`, format, {
    sheetName: "Plan",
    headers: RISK_HEADERS,
  });
}
