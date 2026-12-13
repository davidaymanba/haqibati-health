"use client";

import { ImageUp, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { uploadToAdmin } from "@/lib/admin/upload-client";

import { useToast } from "../ui/toast";

/** Public image picker: uploads to /api/admin/upload (target=image) and stores the /api/media URL. */
export function ImageField({
  label,
  value,
  onChange,
  scope,
  hint,
}: {
  label: string;
  value: string | null;
  onChange: (url: string | null) => void;
  scope: "product" | "content";
  hint?: string;
}) {
  const t = useTranslations("Admin");
  const toast = useToast();
  const id = useId();
  const [progress, setProgress] = useState<number | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setProgress(0);
    const result = await uploadToAdmin<{ url: string }>(
      { target: "image", scope },
      file,
      setProgress,
    );
    setProgress(null);
    if (result.ok) onChange(result.data.url);
    else toast("error", t(`upload.errors.${result.error}`));
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <div className="flex items-center gap-3">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin preview of an uploaded image
          <img src={value} alt="" className="size-16 rounded-md border border-line object-cover" />
        ) : (
          <div className="grid size-16 place-items-center rounded-md border border-dashed border-line text-muted">
            <ImageUp aria-hidden className="size-5" />
          </div>
        )}
        <input
          id={id}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            void onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
          className="text-sm file:me-3 file:rounded-md file:border file:border-line file:bg-surface file:px-3 file:py-1.5 file:text-sm file:text-foreground"
        />
        {value ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label={t("upload.removeImage")}
            className="rounded p-1 text-muted hover:text-pulse-red"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>
      {progress !== null ? (
        <progress
          value={progress}
          max={1}
          aria-label={t("upload.progress")}
          className="h-1.5 w-full"
        />
      ) : null}
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}
