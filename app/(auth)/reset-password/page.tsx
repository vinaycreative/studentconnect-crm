import type { Metadata } from "next"
import { Suspense } from "react"

import { ResetPasswordSkeleton, ResetPasswordView } from "@/features/auth"

export const metadata: Metadata = {
  title: "Reset password",
}

export default function ResetPasswordPage({
  searchParams,
}: PageProps<"/reset-password">) {
  return (
    <Suspense fallback={<ResetPasswordSkeleton />}>
      <ResetPasswordWithParams searchParams={searchParams} />
    </Suspense>
  )
}

async function ResetPasswordWithParams({
  searchParams,
}: Pick<PageProps<"/reset-password">, "searchParams">) {
  const { token } = await searchParams
  const value = typeof token === "string" && token.trim() ? token.trim() : null
  return <ResetPasswordView key={value ?? ""} initialToken={value} />
}
