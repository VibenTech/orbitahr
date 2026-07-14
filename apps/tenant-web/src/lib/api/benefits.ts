// Benefits domain — cost analytics. Plan CRUD goes through benefitService;
// enrollment create/cancel go through the generic benefitEnrollmentService
// (create = enroll, update({status:'CANCELLED'}) = cancel).
import { apiRequest, type ApiResponse } from "@/lib/api/client";

export interface BenefitCostAnalytics {
  totalCost: number;
  enrollmentCount: number;
  costByType: Array<{ type: string; amount: number }>;
  costByDepartment: Array<{ department: string; amount: number }>;
}

export const benefitsApi = {
  costAnalytics(): Promise<ApiResponse<BenefitCostAnalytics>> {
    return apiRequest<BenefitCostAnalytics>("/api/benefits/analytics/cost");
  },
};
