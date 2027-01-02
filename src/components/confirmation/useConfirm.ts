import { createContext, useContext } from "react";

export type ConfirmOptions = {
  title: string;
  message: string;
  subject?: string;
  /** Následok, ktorý musí človek vidieť, kým potvrdí. `message` sa v okne nezobrazuje. */
  warning?: string;
  question?: string;
  details?: ReadonlyArray<{ label: string; value: string }>;
  confirmLabel?: string;
  variant?: "danger" | "warning";
  requireSecondStep?: boolean;
};

export const ConfirmContext = createContext<
  ((options: ConfirmOptions) => Promise<boolean>) | null
>(null);

export function useConfirm() {
  const confirm = useContext(ConfirmContext);
  if (!confirm) {
    throw new Error("useConfirm musí byť použitý v ConfirmProvider.");
  }
  return confirm;
}
