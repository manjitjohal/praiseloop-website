"use client";

import posthog from "posthog-js";
import { Icon } from "@/components/site/icons";

/** Opens the browser's print dialog, where "Save as PDF" makes the file to forward. */
export default function PrintButton() {
  return (
    <button
      type="button"
      className="btn btn-primary"
      onClick={() => {
        if (posthog.__loaded) posthog.capture("syt_summary_printed");
        try {
          const w = window as unknown as { dataLayer?: unknown[] };
          (w.dataLayer = w.dataLayer || []).push({ event: "syt_summary_printed" });
        } catch {
          /* analytics never breaks the page */
        }
        window.print();
      }}
    >
      <Icon.Printer /> Print or save as PDF
    </button>
  );
}
