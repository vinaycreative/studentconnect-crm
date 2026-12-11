import type { Metadata } from "next"
import { Suspense } from "react"

import { ActivateAccountSkeleton, ActivateAccountView } from "@/features/auth"

export const metadata: Metadata = {
  title: "Activate account",
}

export default function ActivatePage({
  searchParams,
}: PageProps<"/activate">) {
  return (
    <Suspense fallback={<ActivateAccountSkeleton />}>
      <ActivateWithParams searchParams={searchParams} />
    </Suspense>
  )
}

async function ActivateWithParams({
  searchParams,
}: Pick<PageProps<"/activate">, "searchParams">) {
  const { token } = await searchParams
  const value = typeof token === "string" && token.trim() ? token.trim() : null
  return <ActivateAccountView key={value ?? ""} token={value} />
}
