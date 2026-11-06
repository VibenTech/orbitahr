import { redirect } from "next/navigation";

export default function LegacySmtpSettingsPage() {
  redirect("/settings/email");
}
