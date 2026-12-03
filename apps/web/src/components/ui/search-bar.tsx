"use client"

import * as React from "react"
import {
  Autocomplete as AutocompletePrimitive,
  AutocompleteContent as AutocompleteContentPrimitive,
  AutocompleteGroup as AutocompleteGroupPrimitive,
  AutocompleteGroupLabel as AutocompleteGroupLabelPrimitive,
  AutocompleteInput as AutocompleteInputPrimitive,
  AutocompleteItem as AutocompleteItemPrimitive,
  AutocompleteList as AutocompleteListPrimitive,
} from "@ui-sdk/react/autocomplete"
import { definePrimitive } from "@ui-sdk/core"
import { createParts } from "@ui-sdk/react/primitive"
import { SearchIcon, SparklesIcon } from "lucide-react"
import { Toggle } from "@/components/ui/toggle"
import { cn } from "@/lib/utils"

/**
 * The search as one thing an agent can use (UI SDK's agent key): the
 * bridge can fill the field (its Autocomplete's `setValue`) but has no
 * Enter, so the pair offers `submit`, which does what Enter does: a word
 * search, or in Libro's mode a question (the caller marks it ask-first).
 * No new control on the screen: it is the pair's own box.
 */
const searchBox = definePrimitive({
  name: "search-bar",
  options: { onSearch: "callback" },
  state: (_options: { onSearch?: () => void }) => ({}),
  api: (context) => ({
    submit: () => {
      context.options().onSearch?.()
    },
  }),
  slots: (slot) => ({
    root: slot({ role: "search" }),
  }),
  agent: { actions: ["submit"] },
})

const SearchBox = createParts(searchBox, { root: "div" }).Root

/**
 * The header row's search: a field and, right beside it, Ask Libro, one
 * unit centred in the row. From `md` up it's always there; below, it
 * shows (`open`) across the whole row, over the breadcrumb and Add, until
 * it's closed. `onSearch`: what Enter does, for an agent's `submit`.
 */
function SearchBar({
  open = false,
  onSearch,
  className,
  ...props
}: React.ComponentProps<"div"> & { open?: boolean; onSearch?: () => void }) {
  return (
    <SearchBox
      data-slot="search-bar"
      data-open={open ? "" : undefined}
      onSearch={onSearch}
      className={cn(
        "flex shrink-0 items-center gap-2 max-md:hidden max-md:data-open:absolute max-md:data-open:inset-0 max-md:data-open:z-20 max-md:data-open:flex max-md:data-open:bg-background",
        className
      )}
      {...props}
    />
  )
}

/** A question ready to ask from the empty field, in Libro's mode. */
type Suggestion = { value: string; label: string; hint?: string }

/**
 * The field (UI SDK's Autocomplete: the text is the value, Enter submits
 * it). `libro`: Ask Libro is pressed, so its ring is green and a sparkle
 * leads it. `suggestions` show in a small list under it while it's open
 * (the caller opens it: Libro's mode, nothing typed); `onChoose` gets the
 * one chosen. `end`: what sits at its right, a shortcut's keys or a price.
 * `inputProps` go on the input itself: its name, label and agent marks.
 */
function SearchField({
  value,
  onValueChange,
  open,
  onOpenChange,
  onSubmit,
  onChoose,
  suggestions = [],
  libro = false,
  end,
  inputRef,
  inputProps,
}: {
  value: string
  onValueChange: (value: string) => void
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (value: string) => void
  onChoose: (value: string) => void
  suggestions?: Suggestion[]
  libro?: boolean
  end?: React.ReactNode
  inputRef?: React.Ref<HTMLInputElement>
  inputProps?: React.ComponentProps<typeof AutocompleteInputPrimitive>
}) {
  // The field, the ready questions' anchor: they open from its left edge, at least its width.
  const [field, setField] = React.useState<HTMLDivElement | null>(null)
  return (
    <AutocompletePrimitive
      value={value}
      onValueChange={(next: string, details: { item?: { value: string } }) => {
        if (details.item) onChoose(details.item.value)
        else onValueChange(next)
      }}
      open={open}
      onOpenChange={(next: boolean) => onOpenChange(next)}
      onSubmit={(text: string, details: { event?: Event }) => {
        details.event?.preventDefault()
        onSubmit(text)
      }}
      openOnFocus={suggestions.length > 0}
      filter={false}
    >
      <div
        ref={setField}
        data-slot="search-field"
        data-libro={libro ? "" : undefined}
        className="flex h-9 min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-2.5 text-sm transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 data-libro:border-primary data-libro:ring-3 data-libro:ring-primary/25 max-md:flex-1 md:w-56 lg:w-72 2xl:w-96"
      >
        {libro ? (
          <SparklesIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
        ) : (
          <SearchIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        )}
        <AutocompleteInputPrimitive
          ref={inputRef}
          type="search"
          autoComplete="off"
          maxLength={300}
          className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground max-md:text-base [&::-webkit-search-cancel-button]:hidden"
          {...inputProps}
        />
        {end && <span className="flex shrink-0 items-center text-xs text-muted-foreground">{end}</span>}
      </div>
      {suggestions.length > 0 && (
        <AutocompleteContentPrimitive
          sideOffset={4}
          align="start"
          anchor={field}
          collisionPadding={8}
          // As wide as its longest question and its "1 credit", whole on one line: at least the
          // field's width, at most 28rem, inside the window.
          className="scroll-quiet z-50 max-h-(--available-height) w-max max-w-[min(28rem,var(--available-width))] min-w-(--anchor-width) origin-(--transform-origin) overflow-y-auto rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none transition-[opacity,scale] duration-100 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 motion-reduce:transition-none"
        >
          <AutocompleteListPrimitive>
            <AutocompleteGroupPrimitive>
              <AutocompleteGroupLabelPrimitive className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                Ask Libro
              </AutocompleteGroupLabelPrimitive>
              {suggestions.map((s) => (
                <AutocompleteItemPrimitive
                  key={s.value}
                  value={s.value}
                  label={s.label}
                  className="relative flex min-h-8 cursor-default items-center gap-2 rounded-md px-2 py-1 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground pointer-coarse:min-h-11"
                >
                  <SparklesIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 truncate whitespace-nowrap">{s.label}</span>
                  {s.hint && (
                    <span className="ml-auto shrink-0 pl-3 text-xs text-muted-foreground">{s.hint}</span>
                  )}
                </AutocompleteItemPrimitive>
              ))}
            </AutocompleteGroupPrimitive>
          </AutocompleteListPrimitive>
        </AutocompleteContentPrimitive>
      )}
    </AutocompletePrimitive>
  )
}

/**
 * Ask Libro, beside the field: a toggle the field's height, a sparkle and
 * its words (the sparkle alone on a narrow phone, named all the same).
 */
function SearchModeToggle({
  children,
  ...props
}: React.ComponentProps<typeof Toggle> & { children: React.ReactNode }) {
  return (
    <Toggle size="default" {...props}>
      <SparklesIcon aria-hidden="true" />
      <span className="max-sm:sr-only">{children}</span>
    </Toggle>
  )
}

export { SearchBar, SearchField, SearchModeToggle, type Suggestion }
