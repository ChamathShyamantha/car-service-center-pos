"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Icon } from "./icons";

export function PrintButton({ auto = false, label = "Print" }: { auto?: boolean; label?: string }) {
  const params = useSearchParams();
  useEffect(() => {
    if (auto && params.get("print") === "1") {
      const t = setTimeout(() => window.print(), 500);
      return () => clearTimeout(t);
    }
  }, [auto, params]);

  return (
    <button className="btn-outline btn-sm no-print" onClick={() => window.print()}>
      <Icon.Print size={16} /> {label}
    </button>
  );
}
