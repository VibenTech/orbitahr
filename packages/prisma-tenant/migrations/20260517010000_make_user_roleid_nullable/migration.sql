-- Migration: make_user_roleid_nullable
-- Fix DB-M-06: User.roleId had a hardcoded default UUID that assumed a specific
-- Role row exists in every tenant DB. Making it nullable so onDelete: SetNull
-- semantics are valid and no fragile default is required.

-- Drop the default constraint on users.roleId
ALTER TABLE "users" ALTER COLUMN "roleId" DROP DEFAULT;

-- Make the column nullable
ALTER TABLE "users" ALTER COLUMN "roleId" DROP NOT NULL;
