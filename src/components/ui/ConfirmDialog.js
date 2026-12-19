"use client";

import Modal from "./Modal";
import { AlertTriangle } from "lucide-react";

export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = "Konfirmasi Hapus",
  description = "Apakah Anda yakin ingin menghapus data ini? Tindakan ini tidak dapat dibatalkan.",
  confirmLabel = "Ya, Hapus",
  cancelLabel = "Batal",
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3 rounded-xl bg-[#D97970]/12 p-3.5 text-[#26352A]">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B84A40]" />
          <p className="text-sm leading-relaxed">{description}</p>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[#E3E7DE] bg-white px-4 py-2.5 text-sm font-medium text-[#26352A] transition-colors hover:bg-[#F8F8F3]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="min-h-[44px] rounded-xl bg-[#B84A40] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#9E3C33]"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
