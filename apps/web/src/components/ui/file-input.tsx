"use client"

import { useRef, useState } from "react"
import {
  createFileInputController,
  FileInput as FileInputPrimitive,
} from "@ui-sdk/react/file-input"

/** What opens a FilePicker from a button or a menu item: `picker.open()`, during the press. */
type FilePickerController = ReturnType<typeof createFileInputController>

/** A picker's controller, made once for the component that holds it. */
function useFilePicker(): FilePickerController {
  return useState(createFileInputController)[0]
}

/**
 * UI SDK's file input with nothing to see: a button or a menu item elsewhere
 * opens it (`useFilePicker`), and every file chosen goes to `onFiles`, at
 * once, those `accept` leaves out too: `accept` only says what the system's
 * picker offers, and the caller says why it refuses a file. It holds no
 * files, so the same file chosen again is a new choice. Kept from the agent
 * bridge (`data-agent-hidden`): the agent presses the button that opens it.
 */
function FilePicker({
  controller,
  accept,
  multiple = false,
  onFiles,
}: {
  controller: FilePickerController
  accept?: string | readonly string[]
  multiple?: boolean
  onFiles: (files: File[]) => void
}) {
  // One choice can come in two calls (the files taken, then those `accept`
  // left out): they go on together.
  const batch = useRef<File[]>([])
  const take = (files: File[]) => {
    if (files.length === 0) return
    if (batch.current.length === 0)
      queueMicrotask(() => {
        const all = batch.current
        batch.current = []
        onFiles(all)
      })
    batch.current.push(...files)
  }
  return (
    <FileInputPrimitive
      controller={controller}
      accept={accept}
      multiple={multiple}
      className="hidden"
      data-agent-hidden
      announcement={() => null}
      onValueChange={(_, details) => {
        details.cancel()
        take(details.added)
      }}
      onReject={(rejected) => take(rejected.map((r) => r.file))}
    />
  )
}

export { FilePicker, useFilePicker, type FilePickerController }
