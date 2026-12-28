"use client"

import Link from "next/link"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CircleAlertIcon,
  InfoIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
} from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useInstitute } from "@/features/institutes"

import type { CommunicationRouteMeta } from "../communication.types"
import { useCommunicationAccess } from "../hooks/use-communication-access"

type CommunicationRouteFoundationProps = {
  route: CommunicationRouteMeta
  /** Optional sibling or child routes rendered as permission-filtered navigation cards. */
  links?: readonly CommunicationRouteMeta[]
  /** Optional back link (for Settings sub-pages). */
  backLink?: { label: string; href: string }
  /** Optional cross-link section (for example from Communication Settings to Usage & Credits). */
  secondarySection?: {
    title: string
    description: string
    links: readonly CommunicationRouteMeta[]
  }
}

export function CommunicationRouteFoundation({
  route,
  links,
  backLink,
  secondarySection,
}: CommunicationRouteFoundationProps) {
  const { activeInstitute } = useInstitute()
  const {
    authorization,
    hasPermissionAccess,
    isSubscriptionRestricted,
    isLoading,
    isError,
    error,
    refetchAuthorization,
  } = useCommunicationAccess(route)

  if (authorization.isLoading || (!authorization.isReady && !isError)) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label={`Loading ${route.title}`}>
        <div className="space-y-2">
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    )
  }

  if (isError) {
    return (
      <Alert
        variant="destructive"
        className="border-destructive/30 bg-destructive/5"
      >
        <CircleAlertIcon />
        <AlertTitle>Couldn&apos;t verify permissions</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
          <span>
            {error instanceof Error && error.message
              ? error.message
              : "Unable to verify your permissions for this institute."}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetchAuthorization()}
          >
            <RefreshCwIcon />
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  if (!hasPermissionAccess) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <ShieldAlertIcon className="size-6" />
          </div>
          <div className="max-w-md space-y-1">
            <h2 className="text-base font-semibold">Access restricted</h2>
            <p className="text-sm text-muted-foreground">
              You don&apos;t have permission to view {route.title} in{" "}
              {activeInstitute?.name ?? "this institute"}.
            </p>
          </div>
          <Button nativeButton={false}
            variant="outline"
            size="sm"
            render={<Link href={backLink?.href ?? "/dashboard"} />}
          >
            {backLink ? `Back to ${backLink.label}` : "Return to Dashboard"}
          </Button>
        </CardContent>
      </Card>
    )
  }

  const permittedLinks = (links ?? []).filter((item) =>
    item.anyPermissions && item.anyPermissions.length > 0
      ? authorization.canAccess({ anyPermissions: item.anyPermissions })
      : true
  )

  const permittedSecondaryLinks = (secondarySection?.links ?? []).filter(
    (item) =>
      item.anyPermissions && item.anyPermissions.length > 0
        ? authorization.canAccess({ anyPermissions: item.anyPermissions })
        : true
  )

  return (
    <div className="space-y-6">
      {backLink ? (
        <Button nativeButton={false}
          variant="ghost"
          size="sm"
          className="-ml-2 text-muted-foreground"
          render={<Link href={backLink.href} />}
        >
          <ArrowLeftIcon />
          {backLink.label}
        </Button>
      ) : null}

      <PageHeader title={route.title} description={route.description} />

      {!isLoading && isSubscriptionRestricted ? (
        <Alert>
          <InfoIcon />
          <AlertTitle>Subscription required</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              An active subscription or trial is required to use {route.title}.
              Your role permissions remain unaffected.
            </span>
            <Button nativeButton={false}
              variant="outline"
              size="sm"
              render={<Link href="/settings/subscription" />}
            >
              View subscription
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-base">Not yet available</CardTitle>
            <Badge variant="secondary">Foundation ready</Badge>
          </div>
          <CardDescription>
            This workspace is registered in the CRM navigation and authorization
            foundation. Feature functionality will be implemented in an upcoming
            communication release.
          </CardDescription>
        </CardHeader>
        {route.note ? (
          <CardContent className="pt-0 text-xs text-muted-foreground">
            {route.note}
          </CardContent>
        ) : null}
      </Card>

      {permittedLinks.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {permittedLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group block rounded-xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Card className="h-full transition-colors hover:border-foreground/20 hover:bg-accent/40">
                <CardHeader>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <CardTitle className="text-base">{item.title}</CardTitle>
                    <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </div>
                  <CardDescription>{item.description}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      ) : null}

      {secondarySection && permittedSecondaryLinks.length > 0 ? (
        <div className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold">{secondarySection.title}</h2>
            <p className="text-sm text-muted-foreground">
              {secondarySection.description}
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {permittedSecondaryLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group block rounded-xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Card className="h-full transition-colors hover:border-foreground/20 hover:bg-accent/40">
                  <CardHeader>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <CardTitle className="text-base">{item.title}</CardTitle>
                      <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                    </div>
                    <CardDescription>{item.description}</CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
