-- AlterTable
ALTER TABLE "TenantConfig" ADD COLUMN     "companySize" TEXT,
ADD COLUMN     "dateFormat" TEXT NOT NULL DEFAULT 'MM/DD/YYYY',
ADD COLUMN     "ein" TEXT,
ADD COLUMN     "firstDayOfWeek" TEXT NOT NULL DEFAULT 'mon',
ADD COLUMN     "holidayCalendar" TEXT DEFAULT 'us',
ADD COLUMN     "industry" TEXT,
ADD COLUMN     "legalName" TEXT,
ADD COLUMN     "probationMonths" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "standardHours" DOUBLE PRECISION NOT NULL DEFAULT 8.0;
