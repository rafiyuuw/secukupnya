"use client";

import { useSecukupnya } from "@/context/SecukupnyaContext";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

export default function ToastContainer() {
  const { toasts, dismissToast } = useSecukupnya();

  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-24 left-4 z-50 flex flex-col gap-2 sm:top-5 sm:right-5 sm:bottom-auto sm:left-auto sm:w-88"
    >
      {toasts.map((toast) => {
        const isInfo = toast.tone === "info";
        const isError = toast.tone === "error";
        return (
          <div
            key={toast.id}
            role={isError ? "alert" : "status"}
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium text-white shadow-lg ${
              isError
                ? "border-[#B84A40] bg-[#8A2C24]"
                : "border-[#E3E7DE] bg-[#26352A]"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {isError ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#F3D98B]" />
              ) : isInfo ? (
                <Info className="h-4 w-4 shrink-0 text-[#F3D98B]" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#97C49E]" />
              )}
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Tutup notifikasi"
              className="rounded-lg p-1 text-white/75 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
