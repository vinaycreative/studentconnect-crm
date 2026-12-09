"use client"

import { useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  CheckIcon,
  ChevronsUpDownIcon,
  GraduationCapIcon,
  Loader2Icon,
} from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { AUTH_ROUTES } from "@/features/auth/constants"
import {
  getInstituteInitials,
  isSelectableInstitute,
  useInstitute,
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

export function InstituteSwitcher() {
  const router = useRouter()
  const { isMobile, state } = useSidebar()
  const {
    accessibleInstitutes,
    activeInstitute,
    instituteId,
    isSwitching,
    pendingInstituteId,
    switchInstitute,
  } = useInstitute()

  useEffect(() => {
    if (accessibleInstitutes.length > 1) {
      router.prefetch(AUTH_ROUTES.home)
    }
  }, [accessibleInstitutes.length, router])

  const currentName = activeInstitute?.name ?? "Select institute"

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
            if (open && accessibleInstitutes.length > 1) {
              router.prefetch(AUTH_ROUTES.home)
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
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
