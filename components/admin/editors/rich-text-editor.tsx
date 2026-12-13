"use client";

import { EditorContent, type JSONContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading2, Heading3, Italic, Link2, List, ListOrdered } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";

import type { TiptapDoc } from "@/db/schema/catalog";

import { cx } from "../ui/primitives";

/**
 * Tiptap editor for descriptions and legal pages (§6). Only what RichText
 * (components/site/rich-text.tsx) renders is enabled: paragraphs, two heading levels, lists,
 * bold, italic and links. The server re-validates the JSON (lib/validation/admin/common.ts).
 */
export function RichTextEditor({
  label,
  value,
  onChange,
  dir,
  error,
}: {
  label: string;
  value: TiptapDoc | null;
  onChange: (doc: TiptapDoc | null) => void;
  dir: "rtl" | "ltr";
  error?: string;
}) {
  const t = useTranslations("Admin.editor");
  const labelId = useId();
  const editor = useEditor({
    immediatelyRender: false, // server-rendered page: create the editor after hydration
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        underline: false,
        link: { openOnClick: false, autolink: true },
      }),
    ],
    content: (value as JSONContent | null) ?? "",
    editorProps: {
      attributes: {
        dir,
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": labelId,
        class:
          "min-h-40 px-3 py-2 text-sm leading-relaxed focus:outline-none [&_h2]:text-lg [&_h2]:font-bold [&_h3]:font-bold [&_ol]:list-decimal [&_ol]:ps-6 [&_p]:my-2 [&_ul]:list-disc [&_ul]:ps-6 [&_a]:text-vital-green [&_a]:underline",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? null : (editor.getJSON() as TiptapDoc)),
  });

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            h2: e.isActive("heading", { level: 2 }),
            h3: e.isActive("heading", { level: 3 }),
            bullet: e.isActive("bulletList"),
            ordered: e.isActive("orderedList"),
            link: e.isActive("link"),
          }
        : null,
  });

  function setLink() {
    if (!editor) return;
    const previous = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt(t("linkPrompt"), previous ?? "https://");
    if (url === null) return;
    if (url === "" || url === "https://") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    if (!/^(https?:\/\/|mailto:|tel:)/.test(url)) return;
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }

  const buttons = [
    {
      key: "bold",
      icon: Bold,
      active: state?.bold,
      run: () => editor?.chain().focus().toggleBold().run(),
    },
    {
      key: "italic",
      icon: Italic,
      active: state?.italic,
      run: () => editor?.chain().focus().toggleItalic().run(),
    },
    {
      key: "h2",
      icon: Heading2,
      active: state?.h2,
      run: () => editor?.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      key: "h3",
      icon: Heading3,
      active: state?.h3,
      run: () => editor?.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      key: "bullet",
      icon: List,
      active: state?.bullet,
      run: () => editor?.chain().focus().toggleBulletList().run(),
    },
    {
      key: "ordered",
      icon: ListOrdered,
      active: state?.ordered,
      run: () => editor?.chain().focus().toggleOrderedList().run(),
    },
    { key: "link", icon: Link2, active: state?.link, run: setLink },
  ] as const;

  return (
    <div className="space-y-1.5">
      <p id={labelId} className="text-sm font-medium">
        {label}
      </p>
      <div
        className={cx(
          "rounded-md border bg-background",
          error ? "border-pulse-red" : "border-line focus-within:border-vital-green",
        )}
      >
        <div
          role="toolbar"
          aria-label={t("toolbar")}
          className="flex flex-wrap gap-0.5 border-b border-line p-1"
        >
          {buttons.map(({ key, icon: Icon, active, run }) => (
            <button
              key={key}
              type="button"
              onClick={run}
              aria-pressed={Boolean(active)}
              aria-label={t(key)}
              title={t(key)}
              disabled={!editor}
              className={cx(
                "rounded p-1.5",
                active ? "bg-surface-2 text-foreground" : "text-muted hover:text-foreground",
              )}
            >
              <Icon aria-hidden className="size-4" />
            </button>
          ))}
        </div>
        <EditorContent editor={editor} />
      </div>
      {error ? (
        <p role="alert" className="text-xs text-pulse-red">
          {error}
        </p>
      ) : null}
    </div>
  );
}
