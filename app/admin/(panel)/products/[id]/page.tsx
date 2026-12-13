import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";

import { ProductEditor } from "@/components/admin/products/product-editor";
import { Skeleton } from "@/components/admin/ui/primitives";
import { categoryOptions } from "@/lib/admin/products";
import { getProductForEdit } from "@/lib/admin/queries/products";
import { requireStaff } from "@/lib/auth/guards";

async function Editor({ params }: PageProps<"/admin/products/[id]">) {
  await requireStaff({ permission: "products:manage" });
  await connection();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [data, categories] = await Promise.all([getProductForEdit(id), categoryOptions()]);
  if (!data) notFound();
  const { product, contents, faqs, videos, files } = data;
  return (
    <ProductEditor
      // Remount after a save that changed the server state (fresh defaults).
      key={product.updatedAt.toISOString()}
      product={{
        ...product,
        updatedAt: product.updatedAt.toISOString(),
      }}
      categories={categories}
      lists={{
        contents: contents.map((c) => ({
          titleAr: c.titleAr,
          titleEn: c.titleEn ?? "",
          kind: c.kind,
          count: c.count === null ? "" : String(c.count),
          previewImage: c.previewImage,
        })),
        faqs: faqs.map((f) => ({ qAr: f.qAr, qEn: f.qEn ?? "", aAr: f.aAr, aEn: f.aEn ?? "" })),
        videos: videos.map((v) => ({
          provider: v.provider,
          videoRef: v.videoRef,
          durationMinutes:
            v.durationSeconds === null ? "" : String(Math.round(v.durationSeconds / 60)),
        })),
      }}
      files={files.map((f) => ({ ...f, createdAt: f.createdAt.toISOString() }))}
    />
  );
}

export default function ProductEditPage(props: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-[80vh]" />}>
      <Editor {...props} />
    </Suspense>
  );
}
