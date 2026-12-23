import { Fragment } from "react";

/**
 * A small, safe markdown renderer for site posts: headings, paragraphs,
 * lists, quotes, images, links, bold, italic and inline code. Everything is
 * rendered as React elements, so no HTML from the post is ever injected.
 */

const safeUrl = (u: string) => (/^(https?:\/\/|\/|#|mailto:)/i.test(u) ? u : "#");

function inline(text: string, key = 0): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /(\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${i++}`;
    if (m[2]) out.push(<strong key={k} className="font-semibold text-white">{m[2]}</strong>);
    else if (m[3]) out.push(<em key={k}>{m[3]}</em>);
    else if (m[4]) out.push(<code key={k} className="mono rounded bg-[#16161b] px-1.5 py-0.5 text-[0.9em] text-[#ff8aa5]">{m[4]}</code>);
    else if (m[5]) out.push(<a key={k} href={safeUrl(m[6])} className="text-[#ff4d73] underline underline-offset-4 hover:text-white">{m[5]}</a>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ source }: { source: string }) {
  const blocks = source.replace(/\r\n/g, "\n").split(/\n{2,}/);
  return (
    <div className="flex flex-col gap-6 text-[18px] leading-[1.75] text-[#c9c9d1]">
      {blocks.map((raw, bi) => {
        const b = raw.trim();
        if (!b) return null;
        const h = /^(#{1,3})\s+(.*)$/.exec(b);
        if (h) {
          const cls = h[1].length === 1 ? "text-[34px]" : h[1].length === 2 ? "text-[28px]" : "text-[22px]";
          return <h2 key={bi} className={`${cls} mt-6 leading-tight font-medium tracking-[-0.02em] text-white`}>{inline(h[2], bi)}</h2>;
        }
        const img = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(b);
        // eslint-disable-next-line @next/next/no-img-element -- post images can come from any host
        if (img) return <img key={bi} src={safeUrl(img[2])} alt={img[1]} className="w-full rounded-2xl border border-[#2a2a32]" />;
        const lines = b.split("\n");
        if (lines.every((l) => /^[-*]\s+/.test(l))) {
          return <ul key={bi} className="flex list-disc flex-col gap-2 pl-6 marker:text-[#f00d46]">{lines.map((l, i) => <li key={i}>{inline(l.replace(/^[-*]\s+/, ""), bi * 100 + i)}</li>)}</ul>;
        }
        if (lines.every((l) => /^\d+\.\s+/.test(l))) {
          return <ol key={bi} className="flex list-decimal flex-col gap-2 pl-6 marker:text-[#ff4d73]">{lines.map((l, i) => <li key={i}>{inline(l.replace(/^\d+\.\s+/, ""), bi * 100 + i)}</li>)}</ol>;
        }
        if (lines.every((l) => l.startsWith(">"))) {
          return <blockquote key={bi} className="border-l-2 border-[#f00d46] pl-5 text-white">{inline(lines.map((l) => l.replace(/^>\s?/, "")).join(" "), bi)}</blockquote>;
        }
        return <p key={bi}>{lines.map((l, i) => <Fragment key={i}>{i > 0 && <br />}{inline(l, bi * 100 + i)}</Fragment>)}</p>;
      })}
    </div>
  );
}
