"use client";

import * as React from "react";
import { SmtpSettings } from "@/features/settings/smtp-settings";

export default function SmtpSettingsPage() {
  return (
    <div className="flex-1 space-y-6 p-6 md:p-8 max-w-7xl mx-auto">
      <SmtpSettings isDedicatedPage={true} />
    </div>
  );
}
