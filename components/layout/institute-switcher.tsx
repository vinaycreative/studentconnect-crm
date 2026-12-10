"use client"

import { useState } from "react"
import Link from "next/link"
import {
  CheckIcon,
  ChevronsUpDownIcon,
  GraduationCapIcon,
  Loader2Icon,
  LockIcon,
  PlusIcon,
} from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  CreateInstituteSheet,
  getInstituteInitials,
  isSelectableInstitute,
  useAdditionalInstituteEligibility,
  useInstitute,
  type AdditionalInstituteEligibility,
} from "@/features/institutes"

/** Brand tile: a light sweep and a small tilt on hover. */
function LogoTile() {
  return (
    <div className="relative flex aspect-square size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
      <GraduationCapIcon className="size-4 transition-transform duration-300 group-hover/menu-button:-rotate-12 group-hover/menu-button:scale-110" />
      <span className="pointer-events-none absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 group-hover/menu-button:translate-x-full motion-reduce:hidden" />
    </div>
  )
}

function getCreateInstituteSubtitle(
  eligibility: AdditionalInstituteEligibility
): string {
  if (eligibility.isChecking && !eligibility.onboardingStatus) {
    return "Checking eligibility…"
  }
  if (eligibility.isError && !eligibility.onboardingStatus) {
    return "Retry eligibility check"
  }

  const metric = eligibility.institutesLimitMetric
  if (eligibility.canCreate) {
    if (metric) {
      if (metric.unlimited) {
        return "Unlimited institutes"
      }
      if (metric.used !== null && metric.limit_value !== null) {
        return `${metric.used} / ${metric.limit_value} used`
      }
    }
    return "Add another institute"
  }

  switch (eligibility.restrictionReason) {
    case "onboarding_incomplete":
      return "Setup required first"
    case "quota_exhausted":
      return metric && metric.used !== null && metric.limit_value !== null
        ? `Limit reached (${metric.used}/${metric.limit_value})`
        : "Institute limit reached"
    case "subscription_restricted":
      return "Subscription required"
    default:
      return "Creation restricted"
  }
}

export function InstituteSwitcher() {
  const { isMobile, state } = useSidebar()
  const [createOpen, setCreateOpen] = useState(false)
  const {
    accessibleInstitutes,
    activeInstitute,
    instituteId,
    isSwitching,
    pendingInstituteId,
    switchInstitute,
  } = useInstitute()
  const eligibility = useAdditionalInstituteEligibility()

  const currentName = activeInstitute?.name ?? "Select institute"
  const createSubtitle = getCreateInstituteSubtitle(eligibility)
  const isRestricted =
    Boolean(eligibility.onboardingStatus) && !eligibility.canCreate

  // Collapsed: just the logo (the arrow on the menu bubble opens the sidebar).
  if (state === "collapsed" && !isMobile) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            size="lg"
            tooltip={isSwitching ? "Switching institute…" : currentName}
            render={<Link href="/dashboard" />}
          >
            <LogoTile />
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    )
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu
          onOpenChange={(open) => {
            if (open && !eligibility.isChecking) {
              void eligibility.refetch()
            }
          }}
        >
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="aria-expanded:bg-sidebar-accent"
              />
            }
          >
            <LogoTile />
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-semibold">{currentName}</span>
              <span className="truncate text-xs text-muted-foreground">
                {isSwitching ? "Switching institute…" : "StudentConnect CRM"}
              </span>
            </div>
            {isSwitching ? (
              <Loader2Icon className="ml-auto size-4 shrink-0 animate-spin text-muted-foreground" />
            ) : (
              <ChevronsUpDownIcon className="ml-auto size-4 shrink-0 text-muted-foreground transition-colors group-hover/menu-button:text-foreground" />
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="start"
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                Institutes
              </DropdownMenuLabel>
              {accessibleInstitutes.length === 0 ? (
                <DropdownMenuItem disabled className="text-xs text-muted-foreground">
                  No accessible institutes
                </DropdownMenuItem>
              ) : (
                accessibleInstitutes.map((institute) => {
                  const selectable = isSelectableInstitute(institute)
                  const isActive = institute.id === instituteId
                  const isPending =
                    isSwitching && pendingInstituteId === institute.id

                  return (
                    <DropdownMenuItem
                      key={institute.id}
                      disabled={!selectable}
                      className="gap-2 p-2"
                      onClick={() => {
                        if (!selectable || isActive) {
                          return
                        }
                        void switchInstitute(institute.id).catch(() => {})
                      }}
                    >
                      <div className="flex size-6 shrink-0 items-center justify-center rounded-md border text-[10px] font-semibold">
                        {getInstituteInitials(institute.name)}
                      </div>
                      <span className="truncate">{institute.name}</span>
                      {isPending ? (
                        <Loader2Icon className="ml-auto size-4 shrink-0 animate-spin" />
                      ) : isActive ? (
                        <CheckIcon className="ml-auto size-4 shrink-0" />
                      ) : null}
                    </DropdownMenuItem>
                  )
                })
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                disabled={isSwitching}
                className="gap-2 p-2"
                onClick={() => setCreateOpen(true)}
              >
                <div className="flex size-6 shrink-0 items-center justify-center rounded-md border border-dashed bg-background text-muted-foreground">
                  {eligibility.isChecking && !eligibility.onboardingStatus ? (
                    <Loader2Icon className="size-3.5 animate-spin" />
                  ) : isRestricted ? (
                    <LockIcon className="size-3.5" />
                  ) : (
                    <PlusIcon className="size-3.5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">Create institute</div>
                  <div className="truncate text-[11px] text-muted-foreground">
                    {createSubtitle}
                  </div>
                </div>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <CreateInstituteSheet
          open={createOpen}
          onOpenChange={setCreateOpen}
          eligibility={eligibility}
        />
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
