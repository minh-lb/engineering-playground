import { useRef, useState } from "react";

export type CatalogRowAction = "detail" | "edit" | "delete";
type Dialog<T> = { type: "create" } | { type: CatalogRowAction; item: T };

export function useCatalogDialog<T>() {
  const [dialog, setDialog] = useState<Dialog<T>>();
  const trigger = useRef<HTMLButtonElement | null>(null);
  const fallback = useRef<HTMLButtonElement>(null);

  function open(next: Dialog<T>, button: HTMLButtonElement) {
    trigger.current = button;
    setDialog(next);
  }

  function close() {
    const button = trigger.current;
    trigger.current = null;
    setDialog(undefined);
    requestAnimationFrame(() => {
      // A successful delete removes the original trigger. Focus the next stable action instead.
      if (!trigger.current) (button?.isConnected ? button : fallback.current)?.focus();
    });
  }

  return { dialog, open, close, fallback };
}
