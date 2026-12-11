import type { Metadata } from "next"
import { Suspense } from "react"

import {
  ACTIVATED_QUERY_FLAG,
  LoginForm,
  PASSWORD_RESET_QUERY_FLAG,
} from "@/features/auth"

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
  const nextParam = typeof params.next === "string" ? params.next : undefined

  return (
    <LoginForm
      justActivated={params[ACTIVATED_QUERY_FLAG] === "1"}
      justReset={params[PASSWORD_RESET_QUERY_FLAG] === "1"}
      nextPath={nextParam}
    />
  )
}
