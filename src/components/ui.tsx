"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
export { Button } from "./ui/button";
import * as Dialog from "@radix-ui/react-dialog";

import { X } from "lucide-react";
import { motion, MotionConfig, useReducedMotion } from "motion/react";

export function Worker() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="CroMate home">
      <svg viewBox="12 12 72 80" width="34" fill="none" aria-hidden>
        <path
          d="M76 32A32 32 0 1 0 76 76"
          stroke="currentColor"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <circle cx="55" cy="57" r="13" fill="var(--accent)" />
        <path d="M54 49Q54 32 78 37Q71 49 54 49" fill="var(--accent)" />
      </svg>
      <span>
        Cro<span className="accent">M</span>ate
      </span>
    </Link>
  );
}
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const [trigger] = useState(() => document.activeElement);
  const reduced = useReducedMotion();
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          onCloseAutoFocus={(e) => {
            if (trigger instanceof HTMLElement && trigger.isConnected) {
              e.preventDefault();
              trigger.focus({ preventScroll: true });
            }
          }}
          aria-describedby={undefined}
          className="sheet"
        >
          <MotionConfig reducedMotion="user">
            <motion.div
              initial={reduced ? false : { y: 24, opacity: 0 }}
              transition={{ duration: 0.2 }}
              animate={{ y: 0, opacity: 1 }}
              className="stack"
            >
              <div className="row sheetTitle">
                <Dialog.Title>{title}</Dialog.Title>
                <Dialog.Close className="icon" aria-label="Close">
                  <X />
                </Dialog.Close>
              </div>
              {children}
            </motion.div>
          </MotionConfig>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Field({
  label,
  ...props
}: React.ComponentProps<"input"> & { label: string }) {
  return (
    <label>
      {label}
      <input {...props} />
    </label>
  );
}
export function Select({
  label,
  items,
  ...props
}: React.ComponentProps<"select"> & {
  label: string;
  items: readonly string[];
}) {
  return (
    <label>
      {label}
      <select {...props}>
        {items.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}
export const notice =
  "Nutrient values and targets are estimates for adults, not medical advice. Incomplete records cannot establish a deficiency.";
export function Privacy() {
  return (
    <details>
      <summary>Privacy & calculations</summary>
      <p>
        Your account and private records are stored with Supabase. External food
        searches send your query to the selected provider. Exports contain
        sensitive information. You can delete your account from Settings.
      </p>
      <p>{notice}</p>
    </details>
  );
}
