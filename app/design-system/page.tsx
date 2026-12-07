import type { Metadata } from "next"

import { DesignSystemShowcase } from "./design-system-showcase"

export const metadata: Metadata = {
  title: "Design System",
  description:
    "StudentConnect CRM design tokens, typography, sidebar-08 layout, components, and data states.",
}

export default function DesignSystemPage() {
  return <DesignSystemShowcase />
}
