// Shared timezone option list — used by Settings → General (workspace
// timezone), Settings → Organization (tenant default) and the workspace
// create/edit dialogs. Values match what tenant DBs already store (the
// original General-tab codes), so don't switch them to IANA ids without a
// data migration.
export const TIMEZONE_OPTIONS = [
  { value: "pst", label: "(GMT-08:00) Pacific Time — Los Angeles" },
  { value: "mst", label: "(GMT-07:00) Mountain Time — Denver" },
  { value: "cst", label: "(GMT-06:00) Central Time — Chicago" },
  { value: "est", label: "(GMT-05:00) Eastern Time — New York" },
  { value: "UTC", label: "(GMT+00:00) UTC — London" },
  { value: "cet", label: "(GMT+01:00) Central European — Berlin" },
  { value: "gst", label: "(GMT+04:00) Gulf Standard — Dubai" },
  { value: "pkt", label: "(GMT+05:00) Pakistan Standard — Karachi" },
  { value: "ist", label: "(GMT+05:30) India Standard — Mumbai" },
  { value: "sgt", label: "(GMT+08:00) Singapore Standard — Singapore" },
  { value: "jst", label: "(GMT+09:00) Japan Standard — Tokyo" },
  { value: "aest", label: "(GMT+10:00) Australian Eastern — Sydney" },
] as const;
