import type { Metadata } from "next"

import { RegisterInstituteForm } from "@/features/auth"

export const metadata: Metadata = {
  title: "Register your institute",
}

export default function RegisterPage() {
  return <RegisterInstituteForm />
}
