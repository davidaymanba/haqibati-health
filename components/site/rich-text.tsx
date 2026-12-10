import type { TiptapDoc } from "@/db/schema/catalog";

/**
 * Server-side renderer for the Tiptap JSON stored in product descriptions (§6).
 * Supports the nodes the admin editor (Phase 5) will allow; anything else is skipped.
 * Text is rendered as React text nodes: never as HTML.
 */
type Mark = { type: string; attrs?: { href?: string } };
type Node = {
  type: string;
  text?: string;
  marks?: Mark[];
  attrs?: { level?: number };
  content?: Node[];
};

function safeHref(href: string | undefined): string | null {
  if (!href) return null;
  try {
    const url = new URL(href, "https://example.invalid");
    return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol) ? href : null;
  } catch {
    return null;
  }
}

function renderText(node: Node, key: number): React.ReactNode {
  let out: React.ReactNode = node.text ?? "";
  for (const mark of node.marks ?? []) {
    if (mark.type === "bold") out = <strong>{out}</strong>;
    else if (mark.type === "italic") out = <em>{out}</em>;
    else if (mark.type === "link") {
      const href = safeHref(mark.attrs?.href);
      if (href) {
        out = (
          <a
            href={href}
            rel="noopener noreferrer"
            className="text-vital-green underline underline-offset-4"
          >
            {out}
          </a>
        );
      }
    }
  }
  return <span key={key}>{out}</span>;
}

function renderNodes(nodes: Node[] | undefined): React.ReactNode[] {
  return (nodes ?? []).map((node, i) => {
    const children = renderNodes(node.content);
    switch (node.type) {
      case "text":
        return renderText(node, i);
      case "paragraph":
        return <p key={i}>{children}</p>;
      case "heading":
        // Product pages own the h1/h2: description headings start at h3.
        return node.attrs?.level === 3 ? <h4 key={i}>{children}</h4> : <h3 key={i}>{children}</h3>;
      case "bulletList":
        return (
          <ul key={i} className="list-disc ps-6">
            {children}
          </ul>
        );
      case "orderedList":
        return (
          <ol key={i} className="list-decimal ps-6">
            {children}
          </ol>
        );
      case "listItem":
        return <li key={i}>{children}</li>;
      case "hardBreak":
        return <br key={i} />;
      default:
        return null;
    }
  });
}

export function RichText({
  doc,
  className,
}: {
  doc: TiptapDoc | null | undefined;
  className?: string;
}) {
  if (!doc?.content?.length) return null;
  return (
    <div
      className={`space-y-4 leading-relaxed [&_h3]:text-xl [&_h3]:font-semibold [&_h4]:font-semibold ${className ?? ""}`}
    >
      {renderNodes(doc.content as Node[])}
    </div>
  );
}
