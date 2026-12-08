"use client"

import { Autocomplete } from "@base-ui/react/autocomplete"
import { MapPinIcon } from "lucide-react"
import {
  Controller,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormSetValue,
} from "react-hook-form"

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

import { INDIA_STATES, getCitiesForState } from "../india-locations"
import { PLACE_NAME_MAX_LENGTH } from "../schema"
import type { RegisterInstituteFormValues } from "../types"
import { authFieldClass, authLabelClass, autofillFixClass } from "./auth-styles"

const popupClass =
  "max-h-(--available-height) w-(--anchor-width) max-w-(--available-width) origin-(--transform-origin) overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2"

const listClass =
  "no-scrollbar max-h-64 scroll-py-1 overflow-y-auto overscroll-contain p-1 data-empty:p-0"

const itemClass =
  "flex w-full cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"

type LocationFieldsProps = {
  control: Control<RegisterInstituteFormValues>
  errors: FieldErrors<RegisterInstituteFormValues>
  setValue: UseFormSetValue<RegisterInstituteFormValues>
}

/**
 * State (searchable list of all states/UTs) followed by City (suggestions
 * for the chosen state; any city name can still be typed).
 */
export function LocationFields({
  control,
  errors,
  setValue,
}: LocationFieldsProps) {
  const state = useWatch({ control, name: "state" })
  const city = useWatch({ control, name: "city" })
  const cities = getCitiesForState(state)

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field data-invalid={errors.state ? true : undefined}>
        <FieldLabel htmlFor="state" className={authLabelClass}>
          State
        </FieldLabel>
        <Controller
          control={control}
          name="state"
          render={({ field }) => (
            <Combobox
              items={INDIA_STATES}
              autoHighlight
              value={field.value || null}
              onValueChange={(next) => {
                const value = (next as string | null) ?? ""
                if (value !== field.value) {
                  // Keep a typed city only if it belongs to the new state.
                  if (city && !getCitiesForState(value).includes(city)) {
                    setValue("city", "")
                  }
                }
                field.onChange(value)
              }}
            >
              <ComboboxInput
                id="state"
                ref={field.ref}
                onBlur={field.onBlur}
                placeholder="Search state"
                autoComplete="off"
                aria-invalid={errors.state ? true : undefined}
                className={cn(authFieldClass, "w-full pr-1 [&>input]:pl-3.5")}
              />
              <ComboboxContent>
                <ComboboxEmpty>No matching state</ComboboxEmpty>
                <ComboboxList className="max-h-64">
                  {(item: string) => (
                    <ComboboxItem
                      key={item}
                      value={item}
                      className="py-1.5 pl-2"
                    >
                      {item}
                    </ComboboxItem>
                  )}
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
          )}
        />
        <FieldError errors={[errors.state]} />
      </Field>

      <Field data-invalid={errors.city ? true : undefined}>
        <FieldLabel htmlFor="city" className={authLabelClass}>
          City
        </FieldLabel>
        <Controller
          control={control}
          name="city"
          render={({ field }) => (
            <Autocomplete.Root
              items={cities}
              value={field.value}
              onValueChange={(value) => field.onChange(value)}
            >
              <Autocomplete.Input
                render={
                  <Input
                    id="city"
                    ref={field.ref}
                    name={field.name}
                    onBlur={field.onBlur}
                    disabled={!state}
                    autoComplete="off"
                    maxLength={PLACE_NAME_MAX_LENGTH}
                    placeholder={
                      state ? "Type or pick a city" : "Choose a state first"
                    }
                    aria-invalid={errors.city ? true : undefined}
                    className={cn(authFieldClass, "px-3.5", autofillFixClass)}
                  />
                }
              />
              <Autocomplete.Portal>
                <Autocomplete.Positioner
                  sideOffset={6}
                  className="isolate z-50"
                >
                  <Autocomplete.Popup className={popupClass}>
                    <Autocomplete.Empty className="hidden" />
                    <Autocomplete.List className={listClass}>
                      {(city: string) => (
                        <Autocomplete.Item
                          key={city}
                          value={city}
                          className={itemClass}
                        >
                          <MapPinIcon className="size-3.5 text-muted-foreground" />
                          {city}
                        </Autocomplete.Item>
                      )}
                    </Autocomplete.List>
                  </Autocomplete.Popup>
                </Autocomplete.Positioner>
              </Autocomplete.Portal>
            </Autocomplete.Root>
          )}
        />
        <FieldError errors={[errors.city]} />
      </Field>
    </div>
  )
}
