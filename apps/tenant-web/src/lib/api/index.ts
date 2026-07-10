// Public surface of the API layer. Domain request groups (authApi, employeesApi, …)
// and shared transport types are re-exported here so callers import from "@/lib/api".
export * from "@/lib/api/client";
export * from "@/lib/api/auth";
export * from "@/lib/api/uploads";
export * from "@/lib/api/employees";
