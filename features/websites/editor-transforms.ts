import type { WebsiteEditorConfiguration, WebsiteEditorPage } from "./types"

export function setWebsitePageEnabled(
  configuration: WebsiteEditorConfiguration,
  pageType: WebsiteEditorPage["type"],
  enabled: boolean
): WebsiteEditorConfiguration {
  if (pageType === "home") return configuration
  return {
    ...configuration,
    pages: configuration.pages.map((page) => page.type === pageType ? { ...page, enabled } : page),
    navigation: enabled
      ? configuration.navigation
      : configuration.navigation.map((item) => item.page === pageType ? { ...item, visible: false } : item),
  }
}

export function moveWebsitePageSection(
  configuration: WebsiteEditorConfiguration,
  pageType: WebsiteEditorPage["type"],
  index: number,
  direction: -1 | 1
): WebsiteEditorConfiguration {
  const page = configuration.pages.find((item) => item.type === pageType)
  const target = index + direction
  if (!page || index < 0 || target < 0 || target >= page.sections.length) return configuration
  return {
    ...configuration,
    pages: configuration.pages.map((item) => {
      if (item.type !== pageType) return item
      const sections = [...item.sections]
      ;[sections[index], sections[target]] = [sections[target], sections[index]]
      return { ...item, sections }
    }),
  }
}

export function moveWebsiteNavigationItem(
  configuration: WebsiteEditorConfiguration,
  index: number,
  direction: -1 | 1
): WebsiteEditorConfiguration {
  const target = index + direction
  if (index < 0 || target < 0 || target >= configuration.navigation.length) return configuration
  const navigation = [...configuration.navigation]
  ;[navigation[index], navigation[target]] = [navigation[target], navigation[index]]
  return { ...configuration, navigation }
}
