import { EmailNotificationSettings } from "@/features/settings/email-notification-settings";

export default function EmailSettingsPage() {
  return (
    <div className="p-6">
      <EmailNotificationSettings isDedicatedPage />
    </div>
  );
}
