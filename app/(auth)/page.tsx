import type { Metadata } from "next"
import { Suspense } from "react"

import { ACTIVATED_QUERY_FLAG, LoginForm } from "@/features/auth"

export const metadata: Metadata = {
  title: "Sign in",
}

export default function LoginPage({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<LoginForm />}>
      <LoginFormWithParams searchParams={searchParams} />
    </Suspense>
  )
}

async function LoginFormWithParams({
  searchParams,
}: Pick<PageProps<"/">, "searchParams">) {
  const params = await searchParams
  return <LoginForm justActivated={params[ACTIVATED_QUERY_FLAG] === "1"} />
}
