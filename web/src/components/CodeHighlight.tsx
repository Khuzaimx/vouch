import React from "react";

// Tiny highlighter for the site's code samples (TypeScript, Solidity, JSON, shell). No dependency, runs on the server.
export type CodeLang = "ts" | "sol" | "json" | "bash";

const KEYWORDS = new Set([
  "import", "from", "await", "const", "let", "return", "async", "new", "export", "true", "false", "null",
  "if", "else", "for", "of", "while", "try", "catch", "throw", "type", "interface",
  "function", "event", "error", "returns", "external", "view", "indexed", "enum", "struct", "memory", "calldata",
]);
const SOL_TYPES = /^(u?int\d*|address|bool|string|bytes\d*)$/;

const COLORS = {
  comment: "text-white/40 italic",
  string: "text-[#9fe2a6]",
  number: "text-[#ffb36b]",
  keyword: "text-[#ff6b7a]",
  type: "text-[#5ee0d0]",
  fn: "text-[#7cc4ff]",
  prop: "text-[#c9a7ff]",
  constant: "text-[#ffd76e]",
  flag: "text-[#ff9fb0]",
  punct: "text-white/55",
} as const;

// Groups: 1 comment, 2 string, 3 number, 4 identifier, 5 shell flag, 6 punctuation
const TOKEN = /(\/\/[^\n]*|(?:^|(?<=\s))#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b0x[0-9a-fA-F]+\b|\b\d[\d_]*n?\b)|([A-Za-z_$][\w$]*)|((?<=\s)--?[a-zA-Z][\w-]*)|([{}()[\],.;:=|>])/gm;

export function CodeHighlight({ code, lang = "ts" }: { code: string; lang?: CodeLang }) {
  const out: React.ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of code.matchAll(TOKEN)) {
    const start = m.index ?? 0;
    const [text, comment, str, num, ident, flag, punct] = m;
    // "#" only starts a comment in shell samples.
    if (comment && comment.startsWith("#") && lang !== "bash") continue;
    if (start > last) out.push(code.slice(last, start));
    const rest = code.slice(start + text.length);
    let cls: string | undefined;
    if (comment) cls = COLORS.comment;
    else if (str) cls = /^\s*:/.test(rest) ? COLORS.prop : COLORS.string; // JSON keys read as properties
    else if (num) cls = COLORS.number;
    else if (flag) cls = COLORS.flag;
    else if (punct) cls = COLORS.punct;
    else if (ident) {
      if (KEYWORDS.has(ident)) cls = COLORS.keyword;
      else if (lang === "sol" && SOL_TYPES.test(ident)) cls = COLORS.type;
      else if (lang === "bash" && /^(curl|pnpm|npx|node|git|cd|docker)$/.test(ident)) cls = COLORS.fn;
      else if (/^\s*\(/.test(rest)) cls = COLORS.fn;
      else if (/^\s*:/.test(rest) && lang !== "bash") cls = COLORS.prop;
      else if (/^[A-Z]/.test(ident)) cls = COLORS.constant;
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
