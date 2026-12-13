/**
 * Browser side of /api/admin/upload: the file is the raw PUT body (streamed server-side), with
 * progress through XMLHttpRequest (fetch has no upload progress).
 */
export type UploadError =
  "forbidden" | "tooLarge" | "type" | "empty" | "contents" | "notFound" | "storage" | "network";

export function uploadToAdmin<T>(
  query: Record<string, string>,
  file: File,
  onProgress?: (ratio: number) => void,
): Promise<{ ok: true; data: T } | { ok: false; error: UploadError }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", `/api/admin/upload?${new URLSearchParams({ ...query, filename: file.name })}`);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      let body: unknown = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        // Not JSON (proxy error page).
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve({ ok: true, data: body as T });
      else if (xhr.status === 413) resolve({ ok: false, error: "tooLarge" });
      else
        resolve({ ok: false, error: (body as { error?: UploadError } | null)?.error ?? "storage" });
    };
    xhr.onerror = () => resolve({ ok: false, error: "network" });
    xhr.send(file);
  });
}
