import { redirect } from "next/navigation"

/** Legacy ACL path — attendance lives at /attendance. */
export default function MyAttendanceRedirectPage() {
  redirect("/attendance")
}
