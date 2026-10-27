import { Fragment, type ReactNode } from 'react';

/** **đậm**, dòng bắt đầu "- " thành danh sách, xuống dòng giữ nguyên. Không chèn HTML. */
export function RenderText({ text }: { text: string }) {
  const lines = text.split('\n');
  const out: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) out.push(<ul key={`ul${out.length}`} className="ag-list">{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>);
    list = [];
  };
  lines.forEach((l, i) => {
    if (/^\s*[-*]\s+/.test(l)) { list.push(l.replace(/^\s*[-*]\s+/, '')); return; }
    flush();
    out.push(<Fragment key={i}>{inline(l)}{i < lines.length - 1 && <br />}</Fragment>);
  });
  flush();
  return <>{out}</>;
}

function inline(s: string) {
  return s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => p.startsWith('**') && p.endsWith('**') && p.length > 4 ? <b key={i}>{p.slice(2, -2)}</b> : <Fragment key={i}>{p}</Fragment>);
}
