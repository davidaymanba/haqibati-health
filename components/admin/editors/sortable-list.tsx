"use client";

import {
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, GripVertical, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useId } from "react";

/**
 * Drag-to-reorder list (§8 "Bag Contents", FAQs, categories). Each row also has move up/down
 * buttons, so ordering works without a pointer; dnd-kit adds keyboard dragging on the handle.
 */
export type Keyed<T> = T & { key: string };

export function SortableList<T>({
  items,
  onChange,
  renderItem,
  itemLabel,
  removable = true,
}: {
  items: Keyed<T>[];
  onChange: (items: Keyed<T>[]) => void;
  renderItem: (item: Keyed<T>, index: number) => ReactNode;
  itemLabel: (item: Keyed<T>, index: number) => string;
  removable?: boolean;
}) {
  // A stable id keeps dnd-kit's aria-describedby the same on server and client (hydration).
  const dndId = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = items.findIndex((i) => i.key === active.id);
    const to = items.findIndex((i) => i.key === over.id);
    onChange(arrayMove(items, from, to));
  }

  return (
    <DndContext
      id={dndId}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={items.map((i) => i.key)} strategy={verticalListSortingStrategy}>
        <ol className="space-y-2">
          {items.map((item, index) => (
            <SortableRow
              key={item.key}
              id={item.key}
              label={itemLabel(item, index)}
              first={index === 0}
              last={index === items.length - 1}
              onMove={(delta) => onChange(arrayMove(items, index, index + delta))}
              onRemove={
                removable ? () => onChange(items.filter((i) => i.key !== item.key)) : undefined
              }
            >
              {renderItem(item, index)}
            </SortableRow>
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}

function SortableRow({
  id,
  label,
  first,
  last,
  onMove,
  onRemove,
  children,
}: {
  id: string;
  label: string;
  first: boolean;
  last: boolean;
  onMove: (delta: number) => void;
  onRemove?: () => void;
  children: ReactNode;
}) {
  const t = useTranslations("Admin.sortable");
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex gap-2 rounded-lg border border-line bg-surface p-3 ${isDragging ? "relative z-10 shadow-lg" : ""}`}
    >
      <div className="flex flex-col items-center gap-1">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={t("drag", { item: label })}
          className="cursor-grab rounded p-1 text-muted hover:text-foreground active:cursor-grabbing"
        >
          <GripVertical aria-hidden className="size-4" />
        </button>
        <button
          type="button"
          disabled={first}
          onClick={() => onMove(-1)}
          aria-label={t("up", { item: label })}
          className="rounded p-1 text-muted hover:text-foreground disabled:opacity-30"
        >
          <ArrowUp aria-hidden className="size-4" />
        </button>
        <button
          type="button"
          disabled={last}
          onClick={() => onMove(1)}
          aria-label={t("down", { item: label })}
          className="rounded p-1 text-muted hover:text-foreground disabled:opacity-30"
        >
          <ArrowDown aria-hidden className="size-4" />
        </button>
      </div>
      <div className="min-w-0 flex-1">{children}</div>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={t("remove", { item: label })}
          className="self-start rounded p-1 text-muted hover:text-pulse-red"
        >
          <Trash2 aria-hidden className="size-4" />
        </button>
      ) : null}
    </li>
  );
}

export function withKeys<T>(items: T[]): Keyed<T>[] {
  return items.map((item) => ({ ...item, key: crypto.randomUUID() }));
}

/** The rows without their client-only keys, ready to send to an action. */
export function stripKeys<T>(items: Keyed<T>[]): T[] {
  return items.map((item) => {
    const copy: Partial<Keyed<T>> = { ...item };
    delete copy.key;
    return copy as T;
  });
}
