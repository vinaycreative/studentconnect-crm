"use client"

import Link from "next/link"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  Building2Icon,
  CircleAlertIcon,
  InfoIcon,
  RefreshCwIcon,
  ServerIcon,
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
import { cn } from "@/lib/utils"

import {
  COMMUNICATION_PERMISSIONS,
  COMMUNICATION_SETTINGS_ROUTES,
  COMMUNICATION_USAGE_ROUTES,
} from "../constants"
import { getCommunicationErrorMessage } from "../errors"
import { useCommunicationAccess } from "../hooks/use-communication-access"
import { useCommunicationPrice } from "../hooks/use-usage-pricing"
import { formatMicroPaiseInr } from "../requests.utils"
import type { GetChannelPriceParams } from "../usage-pricing.types"
import { formatPriceUnavailableReason } from "../usage-pricing.utils"

const PRICE_ROWS: readonly {
  key: string
  channelLabel: string
  unitLabel: string
  query: GetChannelPriceParams
}[] = [
  {
    key: "email-standard",
    channelLabel: "Email",
    unitLabel: "Email recipient",
    query: {
      channel: "email",
      category: "standard",
      billable_unit: "email_recipient",
    },
  },
  {
    key: "sms-transactional",
    channelLabel: "SMS",
    unitLabel: "SMS segment",
    query: {
      channel: "sms",
      category: "transactional",
      billable_unit: "sms_segment",
    },
  },
  {
    key: "whatsapp-utility",
    channelLabel: "WhatsApp",
    unitLabel: "Utility message",
    query: {
      channel: "whatsapp",
      category: "utility",
      billable_unit: "whatsapp_message",
    },
  },
  {
    key: "whatsapp-marketing",
    channelLabel: "WhatsApp",
    unitLabel: "Marketing message",
    query: {
      channel: "whatsapp",
      category: "marketing",
      billable_unit: "whatsapp_message",
    },
  },
]

function PricingSubNav({ canViewUsage }: { canViewUsage: boolean }) {
  return (
    <nav
      aria-label="Communication usage sections"
      className="flex items-center gap-6 border-b"
    >
      {canViewUsage ? (
        <Link
          href={COMMUNICATION_USAGE_ROUTES.usage.href}
          className="-mb-px border-b-2 border-transparent pb-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Usage &amp; allowances
        </Link>
      ) : null}
      <Link
        href={COMMUNICATION_USAGE_ROUTES.pricing.href}
        aria-current="page"
        className="-mb-px border-b-2 border-foreground pb-2.5 text-sm font-medium text-foreground transition-colors"
      >
        Pricing
      </Link>
    </nav>
  )
}

export function ChannelPricingView() {
  const access = useCommunicationAccess(COMMUNICATION_USAGE_ROUTES.pricing)

  const canViewProviders =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [
        COMMUNICATION_PERMISSIONS.providersRead,
        COMMUNICATION_PERMISSIONS.providersManage,
      ],
    })

  const canViewUsage =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [
        COMMUNICATION_PERMISSIONS.accountingRead,
        COMMUNICATION_PERMISSIONS.requestsRead,
      ],
    })

  const emailPriceQuery = useCommunicationPrice(PRICE_ROWS[0]!.query, {
    enabled: access.hasPermissionAccess,
  })
  const smsPriceQuery = useCommunicationPrice(PRICE_ROWS[1]!.query, {
    enabled: access.hasPermissionAccess,
  })
  const whatsappUtilityQuery = useCommunicationPrice(PRICE_ROWS[2]!.query, {
    enabled: access.hasPermissionAccess,
  })
  const whatsappMarketingQuery = useCommunicationPrice(PRICE_ROWS[3]!.query, {
    enabled: access.hasPermissionAccess,
  })

  const queries = [
    emailPriceQuery,
    smsPriceQuery,
    whatsappUtilityQuery,
    whatsappMarketingQuery,
  ]

  const isFetchingAny = queries.some((q) => q.isFetching)
  const refetchAll = () => {
    for (const q of queries) {
      void q.refetch()
    }
  }

  const headerNode = (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          render={<Link href={COMMUNICATION_USAGE_ROUTES.usage.href} />}
          className="-ml-2 text-muted-foreground"
        >
          <ArrowLeftIcon data-icon="inline-start" />
          Usage &amp; allowances
        </Button>
        {access.hasPermissionAccess ? (
          <Button
            variant="outline"
            size="sm"
            onClick={refetchAll}
            disabled={isFetchingAny}
          >
            <RefreshCwIcon
              data-icon="inline-start"
              className={cn(isFetchingAny && "animate-spin")}
            />
            Refresh
          </Button>
        ) : null}
      </div>
      <PageHeader
        title="Communication pricing"
        description="Applicable pricing for your current subscription and provider configuration."
      />
      <PricingSubNav canViewUsage={canViewUsage} />
    </div>
  )

  if (access.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        {headerNode}
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-36 w-full rounded-xl" />
      </div>
    )
  }

  if (access.isError) {
    return (
      <div className="flex flex-col gap-6">
        {headerNode}
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>Unable to verify access</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{getCommunicationErrorMessage(access.error)}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void access.refetchAuthorization()}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  if (!access.hasPermissionAccess) {
    return (
      <div className="flex flex-col gap-6">
        {headerNode}
        <Alert>
          <ShieldAlertIcon />
          <AlertTitle>Access restricted</AlertTitle>
          <AlertDescription>
            You need <code>communication.requests.read</code> permission to view
            applicable communication pricing.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {headerNode}

      {/* Platform-managed providers */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ServerIcon className="size-4 text-muted-foreground" />
            <span>Platform-managed providers</span>
          </CardTitle>
          <CardDescription>
            Communication is processed using StudentConnect-managed provider
            configurations.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs font-medium text-muted-foreground">
                  <th className="py-2.5 pr-4">Channel</th>
                  <th className="px-4 py-2.5">Billing unit</th>
                  <th className="py-2.5 pl-4 text-right">Current rate</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {PRICE_ROWS.map((row, index) => {
                  const query = queries[index]!
                  const result = query.data
                  const formattedRate = formatMicroPaiseInr(
                    result?.price?.selling_price_micro_paise
                  )
                  const isInstituteOwned =
                    result?.external_billing_responsibility === "institute"

                  return (
                    <tr key={row.key}>
                      <td className="py-3.5 pr-4 font-medium">
                        {row.channelLabel}
                      </td>
                      <td className="px-4 py-3.5 text-muted-foreground">
                        {row.unitLabel}
                      </td>
                      <td className="py-3.5 pl-4 text-right">
                        {query.isLoading ? (
                          <Skeleton className="ml-auto h-4 w-16" />
                        ) : query.isError ? (
                          <span className="text-xs text-red-600 dark:text-red-400">
                            Failed to load
                          </span>
                        ) : result?.available && formattedRate ? (
                          <span className="font-medium tabular-nums">
                            {formattedRate}
                          </span>
                        ) : isInstituteOwned ? (
                          <Badge variant="outline" className="font-normal">
                            Billed by provider
                          </Badge>
                        ) : (
                          <div className="flex flex-col items-end gap-0.5">
                            <span className="text-xs font-medium text-muted-foreground">
                              Unavailable
                            </span>
                            {result?.reason ? (
                              <span className="max-w-[240px] text-[11px] text-muted-foreground">
                                {formatPriceUnavailableReason(result.reason)}
                              </span>
                            ) : null}
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
                <tr>
                  <td className="py-3.5 pr-4 font-medium">In-app</td>
                  <td className="px-4 py-3.5 text-muted-foreground">
                    Notification
                  </td>
                  <td className="py-3.5 pl-4 text-right font-medium text-emerald-600 dark:text-emerald-400">
                    Included
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Institute-owned providers */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2Icon className="size-4 text-muted-foreground" />
            <span>Institute-owned providers</span>
          </CardTitle>
          <CardDescription>
            Communication uses the institute&apos;s configured provider account.
            External provider charges and applicable StudentConnect charges must
            be represented separately according to actual billing contracts.
          </CardDescription>
        </CardHeader>
        {canViewProviders ? (
          <CardContent className="border-t pt-4">
            <Link
              href={COMMUNICATION_SETTINGS_ROUTES.providers.href}
              className="flex items-center justify-between text-sm font-medium transition-colors hover:text-primary"
            >
              <span>Manage provider configuration</span>
              <ArrowRightIcon className="size-4" />
            </Link>
          </CardContent>
        ) : null}
      </Card>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <InfoIcon className="mt-0.5 size-3.5 shrink-0" />
        <span>
          Final communication charges are determined by the backend using
          applicable pricing, allowances and billing rules.
        </span>
      </p>
    </div>
  )
}
