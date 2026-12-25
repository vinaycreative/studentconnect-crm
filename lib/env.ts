import { z } from "zod"

const envSchema = z.object({
  NEXT_PUBLIC_API_BASE_URL: z
    .string()
    .trim()
    .url()
    .optional()
    .or(z.literal("")),
  NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN: z.string().trim().optional().or(z.literal("")),
})

const websitePreviewOriginSchema = z.string().trim().url().transform((value, context) => {
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    context.addIssue({ code: "custom", message: "Must be a valid website preview origin." })
    return z.NEVER
  }
  const isLocalHttp = parsed.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsed.hostname)
  if ((!isLocalHttp && parsed.protocol !== "https:") || parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash) {
    context.addIssue({ code: "custom", message: "Must be an HTTPS origin, or a localhost HTTP origin, without path, query, or credentials." })
    return z.NEVER
  }
  return parsed.origin
})

const parsedEnv = envSchema.safeParse({
  NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
  NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN: process.env.NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN,
})

if (!parsedEnv.success) {
  throw new Error(
    `Invalid environment configuration: ${parsedEnv.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ")}`
  )
}

export const env = {
  NEXT_PUBLIC_API_BASE_URL: parsedEnv.data.NEXT_PUBLIC_API_BASE_URL || undefined,
  NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN: parsedEnv.data.NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN
    ? websitePreviewOriginSchema.parse(parsedEnv.data.NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN)
    : undefined,
} as const
