"use client";

import React, { useState } from "react";
import { Lock, Unlock, X, KeyRound } from "lucide-react";
import { useToast } from "@/components/providers/toast-provider";

export function EditLockModal({
  open,
  mode,
  hasPin,
  onClose,
  onSuccess,
}: {
  open: boolean;
  mode: "unlock" | "lock";
  hasPin: boolean;
  onClose: () => void;
  onSuccess: (state: { unlocked: boolean; hasPin: boolean }) => void;
}) {
  const { toast } = useToast();
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/edit-lock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: mode,
          pin: pin.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update edit lock.");
        setLoading(false);
        return;
      }

      toast({
        title: data.unlocked ? "Editing unlocked" : "Editing locked",
        description: data.unlocked
          ? "You can now create folders, upload files, paste code, and edit."
          : "Site is now in public read-only view.",
        type: "success",
      });
      setPin("");
      setLoading(false);
      onSuccess({ unlocked: data.unlocked, hasPin: data.hasPin });
      onClose();
    } catch {
      setError("Network error.");
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-[#111622] border border-[#263042] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#1E293B] border border-[#3B82F6]/35 flex items-center justify-center text-[#3B82F6]">
              {mode === "unlock" ? (
                <Unlock className="w-4 h-4" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#F8FAFC]">
                {mode === "unlock" ? "Unlock Editing" : "Lock Editing"}
              </h3>
              <p className="text-[11px] text-[#94A3B8]">
                {mode === "unlock"
                  ? hasPin
                    ? "Enter your edit passcode to enable changes."
                    : "Enable folder creation, uploads, and file edits."
                  : "Switch back to public read-only view."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#94A3B8] hover:text-[#F8FAFC]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 px-3 py-2 text-xs text-[#EF4444]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {((mode === "unlock" && hasPin) || mode === "lock") && (
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1.5">
                {mode === "unlock"
                  ? "Edit Passcode"
                  : hasPin
                    ? "New Passcode (optional — leave blank to keep current)"
                    : "Set Edit Passcode (optional)"}
              </label>
              <div className="relative">
                <KeyRound className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  autoFocus
                  required={mode === "unlock" && hasPin}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder={
                    mode === "unlock" ? "Enter passcode" : "Optional passcode"
                  }
                  className="w-full rounded-xl bg-[#0B0F17] border border-[#263042] focus:border-[#3B82F6] focus:outline-none pl-9 pr-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-[#263042] text-xs text-[#94A3B8] hover:text-[#F8FAFC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium disabled:opacity-50"
            >
              {loading
                ? "Processing..."
                : mode === "unlock"
                  ? "Unlock Editing"
                  : "Lock Editing"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
