import type { Metadata } from "next"
import { Suspense } from "react"

import { ActivateAccountSkeleton, ActivateAccountView } from "@/features/auth"

export const metadata: Metadata = {
  title: "Activate account",
}

export default function ActivateAccountPage({
  searchParams,
}: PageProps<"/activate-account">) {
  return (
    <Suspense fallback={<ActivateAccountSkeleton />}>
      <ActivateAccountWithParams searchParams={searchParams} />
    </Suspense>
  )
}

async function ActivateAccountWithParams({
  searchParams,
}: Pick<PageProps<"/activate-account">, "searchParams">) {
  const { token } = await searchParams
  const value = typeof token === "string" && token.trim() ? token.trim() : null
  return <ActivateAccountView key={value ?? ""} token={value} />
}
