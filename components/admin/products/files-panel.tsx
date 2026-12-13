"use client";

import { FileUp, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { deleteProductFileAction } from "@/lib/actions/admin/products";
import { formatDateTime, formatNumber } from "@/lib/admin/format";
import { uploadToAdmin } from "@/lib/admin/upload-client";

import { Badge, Mono } from "../ui/primitives";
import { useToast } from "../ui/toast";
import { useAdminAction } from "../ui/use-admin-action";

export type FileRow = {
  id: string;
  filename: string;
  size: number;
  version: number;
  createdAt: string;
  grants: number;
};

function formatSize(bytes: number) {
  if (bytes >= 1024 * 1024)
    return `${formatNumber(Math.round((bytes / 1024 / 1024) * 10) / 10)} MB`;
  return `${formatNumber(Math.max(1, Math.round(bytes / 1024)))} KB`;
}

/**
 * Deliverables (§8 Files): drag-and-drop or pick, streamed to the private bucket. Re-uploading a
 * name adds a version; new orders get the latest, past buyers keep theirs.
 */
export function FilesPanel({ productId, files }: { productId: string; files: FileRow[] }) {
  const t = useTranslations("Admin");
  const toast = useToast();
  const router = useRouter();
  const remove = useAdminAction(deleteProductFileAction);
  const [uploads, setUploads] = useState<{ name: string; progress: number }[]>([]);
  const [over, setOver] = useState(false);

  async function upload(list: FileList | null) {
    if (!list) return;
    for (const file of Array.from(list)) {
      setUploads((u) => [...u, { name: file.name, progress: 0 }]);
      const result = await uploadToAdmin({ target: "file", productId }, file, (progress) =>
        setUploads((u) => u.map((x) => (x.name === file.name ? { ...x, progress } : x))),
      );
      setUploads((u) => u.filter((x) => x.name !== file.name));
      if (result.ok) toast("success", t("upload.done", { name: file.name }));
      else toast("error", `${file.name}: ${t(`upload.errors.${result.error}`)}`);
    }
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void upload(e.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed px-6 py-10 text-center text-sm ${over ? "border-vital-green bg-vital-green/5" : "border-line"}`}
      >
        <FileUp aria-hidden className="size-6 text-muted" />
        <span className="font-medium">{t("upload.drop")}</span>
        <span className="text-xs text-muted">{t("upload.allowed")}</span>
        <input
          type="file"
          multiple
          className="sr-only"
          onChange={(e) => void upload(e.target.files).then(() => (e.target.value = ""))}
        />
      </label>

      {uploads.map((u) => (
        <div key={u.name} className="text-sm">
          <p>{u.name}</p>
          <progress
            value={u.progress}
            max={1}
            aria-label={t("upload.progress")}
            className="h-1.5 w-full"
          />
        </div>
      ))}

      {files.length === 0 ? (
        <p className="text-sm text-muted">{t("upload.none")}</p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {files.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <Mono className="truncate">{f.filename}</Mono>
              <Badge tone="blue">{t("upload.version", { n: formatNumber(f.version) })}</Badge>
              <span className="text-muted">{formatSize(f.size)}</span>
              <span className="text-muted">{formatDateTime(new Date(f.createdAt))}</span>
              <span className="text-muted">
                {t("upload.grants", { n: formatNumber(f.grants) })}
              </span>
              <button
                type="button"
                disabled={f.grants > 0 || remove.pending}
                title={f.grants > 0 ? t("upload.inUse") : t("delete")}
                aria-label={`${t("delete")} ${f.filename}`}
                onClick={() => {
                  if (!window.confirm(t("upload.confirmDelete", { name: f.filename }))) return;
                  void remove.run(
                    { id: f.id },
                    { success: t("deleted"), onSuccess: () => router.refresh() },
                  );
                }}
                className="ms-auto rounded p-1 text-muted hover:text-pulse-red disabled:opacity-30"
              >
                <Trash2 aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
