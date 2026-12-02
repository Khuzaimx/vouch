import React from "react";

// Tiny JS/TS highlighter for the landing-page snippets. No dependency, runs on the server.
const KEYWORDS = new Set(["import", "from", "await", "const", "let", "return", "async", "new", "export", "true", "false", "null"]);

const COLORS = {
  comment: "text-white/40 italic",
  string: "text-[#9fe2a6]",
  number: "text-[#ffb36b]",
  keyword: "text-[#ff6b7a]",
  fn: "text-[#7cc4ff]",
  prop: "text-[#c9a7ff]",
  constant: "text-[#ffd76e]",
  punct: "text-white/55",
} as const;

const TOKEN =
  /(\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`)|(\b\d[\d_]*n?\b)|([A-Za-z_$][\w$]*)|([{}()[\],.;:])/g;

export function CodeHighlight({ code }: { code: string }) {
  const out: React.ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of code.matchAll(TOKEN)) {
    const start = m.index ?? 0;
    if (start > last) out.push(code.slice(last, start));
    const [text, comment, str, num, ident, punct] = m;
    let cls: string | undefined;
    if (comment) cls = COLORS.comment;
    else if (str) cls = COLORS.string;
    else if (num) cls = COLORS.number;
    else if (punct) cls = COLORS.punct;
    else if (ident) {
      const rest = code.slice(start + text.length);
      if (KEYWORDS.has(ident)) cls = COLORS.keyword;
      else if (/^\s*\(/.test(rest)) cls = COLORS.fn;
      else if (/^\s*:/.test(rest)) cls = COLORS.prop;
      else if (/^[A-Z][A-Z0-9_]+$/.test(ident) || /^[A-Z]/.test(ident)) cls = COLORS.constant;
    }
    out.push(
      cls ? (
        <span key={i++} className={cls}>
          {text}
        </span>
      ) : (
        text
      )
    );
    last = start + text.length;
  }
  if (last < code.length) out.push(code.slice(last));
  return <code>{out}</code>;
}
