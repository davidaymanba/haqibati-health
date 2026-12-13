"use server";

import { z } from "zod";

import { adminAction } from "@/lib/admin/action";
import * as ops from "@/lib/admin/products";
import { idField } from "@/lib/validation/admin/common";
import {
  categorySchema,
  contentItemSchema,
  faqItemSchema,
  listSchema,
  newProductSchema,
  productSchema,
  videoItemSchema,
} from "@/lib/validation/admin/product";

/** Admin catalogue actions (§8). Every one goes through adminAction: staff + 2FA + permission + Zod. */

export const createProductAction = adminAction(
  "products:manage",
  newProductSchema,
  ops.createProduct,
);

export const updateProductAction = adminAction("products:manage", productSchema, ops.updateProduct);

export const setProductStatusAction = adminAction(
  "products:manage",
  z.object({ id: idField, status: z.enum(["draft", "published", "archived"]) }),
  ({ id, status }, ctx) => ops.setProductStatus(id, status, ctx),
);

export const setProductFeaturedAction = adminAction(
  "products:manage",
  z.object({ id: idField, isFeatured: z.boolean() }),
  ({ id, isFeatured }, ctx) => ops.setProductFeatured(id, isFeatured, ctx),
);

export const duplicateProductAction = adminAction(
  "products:manage",
  z.object({ id: idField }),
  ({ id }, ctx) => ops.duplicateProduct(id, ctx),
);

export const deleteProductAction = adminAction(
  "products:manage",
  z.object({ id: idField }),
  ({ id }, ctx) => ops.deleteProduct(id, ctx),
);

export const saveContentsAction = adminAction(
  "products:manage",
  listSchema(contentItemSchema),
  ({ productId, items }, ctx) => ops.saveContents(productId, items, ctx),
);

export const saveFaqsAction = adminAction(
  "products:manage",
  listSchema(faqItemSchema),
  ({ productId, items }, ctx) => ops.saveFaqs(productId, items, ctx),
);

export const saveVideosAction = adminAction(
  "products:manage",
  listSchema(videoItemSchema),
  ({ productId, items }, ctx) => ops.saveVideos(productId, items, ctx),
);

export const deleteProductFileAction = adminAction(
  "products:manage",
  z.object({ id: idField }),
  ({ id }, ctx) => ops.deleteProductFile(id, ctx),
);

export const saveCategoryAction = adminAction(
  "categories:manage",
  categorySchema,
  ops.saveCategory,
);

export const reorderCategoriesAction = adminAction(
  "categories:manage",
  z.object({ ids: z.array(idField).min(1).max(200) }),
  ({ ids }, ctx) => ops.reorderCategories(ids, ctx),
);

export const deleteCategoryAction = adminAction(
  "categories:manage",
  z.object({ id: idField }),
  ({ id }, ctx) => ops.deleteCategory(id, ctx),
);
