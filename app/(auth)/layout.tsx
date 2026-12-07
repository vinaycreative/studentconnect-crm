import { AuthFrame, AuthShowcase } from "@/features/auth"

// Full-screen layout for sign-in, registration and account screens. The form
// and the product panel swap sides (animated) between Sign in and Register.
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <AuthFrame showcase={<AuthShowcase className="h-full w-full" />}>
      {children}
    </AuthFrame>
  )
}
