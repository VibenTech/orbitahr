-- CreateEnum
CREATE TYPE "ComplianceDocStatus" AS ENUM ('PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'EXPIRED');

-- DropForeignKey
ALTER TABLE "OffboardingTask" DROP CONSTRAINT "OffboardingTask_processId_fkey";

-- AlterTable
ALTER TABLE "Employee" ADD COLUMN     "isExpat" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "nationalityCountryCode" TEXT,
ADD COLUMN     "officeId" TEXT;

-- CreateTable
CREATE TABLE "DocumentRequirement" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL,
    "officeId" TEXT,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'IDENTITY',
    "description" TEXT,
    "isMandatory" BOOLEAN NOT NULL DEFAULT true,
    "isExpatOnly" BOOLEAN NOT NULL DEFAULT false,
    "requiresExpiry" BOOLEAN NOT NULL DEFAULT true,
    "expiryNoticeDays" INTEGER NOT NULL DEFAULT 60,
    "isCustomByAdmin" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "DocumentRequirement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeComplianceDoc" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "requirementId" TEXT,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'IDENTITY',
    "documentNumber" TEXT,
    "issueDate" DATE,
    "expiryDate" DATE,
    "hijriExpiryDate" TEXT,
    "verificationStatus" "ComplianceDocStatus" NOT NULL DEFAULT 'PENDING',
    "fileUrl" TEXT,
    "fileUrlBack" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "EmployeeComplianceDoc_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeVisaRecord" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "visaType" TEXT NOT NULL,
    "visaNumber" TEXT,
    "sponsorName" TEXT,
    "issueDate" DATE,
    "expiryDate" DATE,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "EmployeeVisaRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DocumentRequirement_workspaceId_countryCode_idx" ON "DocumentRequirement"("workspaceId", "countryCode");

-- CreateIndex
CREATE INDEX "DocumentRequirement_officeId_idx" ON "DocumentRequirement"("officeId");

-- CreateIndex
CREATE INDEX "EmployeeComplianceDoc_workspaceId_employeeId_idx" ON "EmployeeComplianceDoc"("workspaceId", "employeeId");

-- CreateIndex
CREATE INDEX "EmployeeComplianceDoc_expiryDate_idx" ON "EmployeeComplianceDoc"("expiryDate");

-- CreateIndex
CREATE INDEX "EmployeeComplianceDoc_expiryDate_verificationStatus_idx" ON "EmployeeComplianceDoc"("expiryDate", "verificationStatus");

-- CreateIndex
CREATE INDEX "EmployeeVisaRecord_workspaceId_employeeId_idx" ON "EmployeeVisaRecord"("workspaceId", "employeeId");

-- CreateIndex
CREATE INDEX "EmployeeVisaRecord_expiryDate_idx" ON "EmployeeVisaRecord"("expiryDate");

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_officeId_fkey" FOREIGN KEY ("officeId") REFERENCES "Office"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OffboardingTask" ADD CONSTRAINT "OffboardingTask_processId_fkey" FOREIGN KEY ("processId") REFERENCES "OffboardingProcess"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentRequirement" ADD CONSTRAINT "DocumentRequirement_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeComplianceDoc" ADD CONSTRAINT "EmployeeComplianceDoc_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeComplianceDoc" ADD CONSTRAINT "EmployeeComplianceDoc_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeComplianceDoc" ADD CONSTRAINT "EmployeeComplianceDoc_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "DocumentRequirement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeVisaRecord" ADD CONSTRAINT "EmployeeVisaRecord_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeVisaRecord" ADD CONSTRAINT "EmployeeVisaRecord_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
