// File uploads (avatars, documents, …) — proxied through tenant-api's MinIO-backed
// storage service. Not a CRUD entity, so it doesn't go through crud.ts.
import { apiRequest, type ApiResponse } from "@/lib/api/client";

export interface UploadResult {
  url: string;
  objectKey: string;
  category: string;
}

export const uploadsApi = {
  upload(file: File, category: "avatars" | "documents" | "payslips" | "resumes" | "logos"): Promise<ApiResponse<UploadResult>> {
    const form = new FormData();
    form.append("file", file);
    form.append("category", category);
    return apiRequest<UploadResult>("/api/uploads", { method: "POST", body: form });
  },
};
