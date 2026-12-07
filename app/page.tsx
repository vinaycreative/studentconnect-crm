import Link from "next/link"
import { ArrowRightIcon, GraduationCapIcon, PaletteIcon } from "lucide-react"

import { ThemeModeSwitcher } from "@/components/common/theme-mode-switcher"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export default function HomePage() {
  return (
    <main className="flex min-h-svh flex-1 items-center justify-center p-4 md:p-8">
      <Card className="w-full max-w-lg shadow-sm">
        <CardHeader className="gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
                <GraduationCapIcon className="size-5" />
              </div>
              <div>
                <CardTitle className="text-lg font-semibold tracking-tight">
                  StudentConnect CRM
                </CardTitle>
                <CardDescription>
                  Multi-tenant SaaS ERP for coaching institutes
                </CardDescription>
              </div>
            </div>
            <Badge variant="secondary">Design Ready</Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Unified workspace for enquiries, admissions, students, courses,
            batches, attendance, fees, examinations, and institute operations.
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-3">
            <div className="space-y-0.5">
              <p className="text-sm font-medium">Appearance</p>
              <p className="text-xs text-muted-foreground">
                Switch between Light, Dark, and System themes.
              </p>
            </div>
            <ThemeModeSwitcher />
          </div>
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/design-system" />}
          >
            <PaletteIcon data-icon="inline-start" />
            Design System
          </Button>
          <Button nativeButton={false} render={<Link href="/dashboard" />}>
            Open CRM Workspace
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </CardFooter>
      </Card>
    </main>
  )
}
