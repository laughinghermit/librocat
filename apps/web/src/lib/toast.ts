import { createToaster } from "@ui-sdk/react/toast";

/**
 * Says what happened, from anywhere: `toast.success("Saved")`,
 * `toast.error(…)`. Four seconds each, as before; the Toaster in the root
 * layout (components/ui/sonner.tsx) shows them.
 */
export const toast = createToaster({ duration: 4000 });
