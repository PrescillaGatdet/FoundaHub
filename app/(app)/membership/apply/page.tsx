import { redirect } from "next/navigation";

// Elite and Venture Partner are by application and hidden until Founda's
// programs exist. The form (ApplicationForm.tsx) is kept for when they return.
export default function ApplyPage() {
  redirect("/pricing");
}
