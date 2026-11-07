-- Logo used in every branded email (Admin → Email Templates → Brand logo). NULL = bundled OrbitaHR logo.
ALTER TABLE "PlatformSettings" ADD COLUMN "emailLogoUrl" TEXT;
