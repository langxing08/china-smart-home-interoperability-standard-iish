import type { ReactNode } from "react";

/** Renders approved copy text as JSX children, turning [label](/path) inline
 *  links into real anchors — no dangerouslySetInnerHTML, no bare brackets. */
export function InlineText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let key = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(<InlineBold text={text.slice(last, m.index)} k={key++} />);
    parts.push(<a key={`l${key++}`} href={m[2]}>{m[1]}</a>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(<InlineBold text={text.slice(last)} k={key++} />);
  return <>{parts}</>;
}

/** Renders the text between links, turning **bold** spans into <strong>. */
function InlineBold({ text, k }: { text: string; k: number }) {
  const parts: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let key = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(<strong key={`b${key++}`}>{m[1]}</strong>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <span key={`s${k}`}>{parts}</span>;
}
