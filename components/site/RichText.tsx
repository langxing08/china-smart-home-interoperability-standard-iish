import type { ReactNode } from "react";

// Renders a frozen-copy prose string, turning its markdown-style
// [label](/path/) links into real anchors so no copy ships as raw markup.
export function RichText({ text, className }: { text: string; className?: string }) {
  const nodes: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let key = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const href = m[2];
    const external = /^https?:\/\//.test(href);
    nodes.push(
      external ? (
        <a key={key++} href={href} rel="noopener noreferrer nofollow" target="_blank">
          {m[1]}
        </a>
      ) : (
        <a key={key++} href={href}>
          {m[1]}
        </a>
      )
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  const inline = className?.includes("inline");
  return inline ? (
    <span className={className}>{nodes}</span>
  ) : (
    <p className={className}>{nodes}</p>
  );
}

export default RichText;
