-- Pulse surveys & eNPS-style responses
CREATE TABLE IF NOT EXISTS "pulse_surveys" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "prompt" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "closesAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pulse_surveys_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "pulse_surveys_isActive_idx" ON "pulse_surveys"("isActive");

ALTER TABLE "pulse_surveys" ADD CONSTRAINT "pulse_surveys_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "pulse_survey_responses" (
    "id" TEXT NOT NULL,
    "surveyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pulse_survey_responses_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "pulse_survey_responses_surveyId_userId_key" ON "pulse_survey_responses"("surveyId", "userId");
CREATE INDEX IF NOT EXISTS "pulse_survey_responses_surveyId_idx" ON "pulse_survey_responses"("surveyId");

ALTER TABLE "pulse_survey_responses" ADD CONSTRAINT "pulse_survey_responses_surveyId_fkey"
    FOREIGN KEY ("surveyId") REFERENCES "pulse_surveys"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "pulse_survey_responses" ADD CONSTRAINT "pulse_survey_responses_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
