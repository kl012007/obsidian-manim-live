// A small Python tokenizer: enough structure to rewrite source safely.
const NAME = /[\p{L}_][\p{L}\p{N}_]*/uy;
const NUMBER = /(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*)?\.?\d[\d_]*(?:[eE][+-]?\d+)?\.?)[jJ]?/y;
const STRING = /(?:[rRbBuUfF]{0,2})("""|'''|"|')/y;
const OP = /\*\*=|\/\/=|>>=|<<=|\.\.\.|->|:=|==|!=|<=|>=|\*\*|\/\/|<<|>>|[-+*/%@&|^]=|[-+*/%@&|^~<>()[\]{},:.;=]/y;

export class PythonSyntaxError extends Error {
  constructor(message, line) {
    super(`${message} (line ${line})`);
    this.name = "SyntaxError";
  }
}

/** Blank out comments: the compiler trips over some that follow a dedent. */
export function stripComments(src) {
  let out = "";
  let pos = 0;
  for (const tok of [...tokenize(src), { a: src.length, b: src.length, s: "" }]) {
    out += src.slice(pos, tok.a).replace(/#[^\n]*/g, "").replace(/[ \t]+(?=\n)/g, "") + tok.s;
    pos = tok.b;
  }
  return `${out.trimEnd()}\n`;
}

/** Tokens: {t: name|num|str|op|nl|end, s, a, b, line}. `nl` only ends logical lines. */
export function tokenize(src) {
  const tokens = [];
  let i = 0;
  let line = 1;
  let depth = 0;
  const match = (re) => ((re.lastIndex = i), re.exec(src));
  const push = (t, s) => {
    tokens.push({ t, s, a: i, b: i + s.length, line });
    for (const ch of s) if (ch === "\n") line++;
    i += s.length;
  };
  while (i < src.length) {
    const c = src[i];
    if (c === " " || c === "\t" || c === "\f" || c === "\r" || c === "\ufeff") i++;
    else if (c === "#") while (i < src.length && src[i] !== "\n") i++;
    else if (c === "\\" && /^\\\r?\n/.test(src.slice(i, i + 3))) {
      i = src.indexOf("\n", i) + 1;
      line++;
    } else if (c === "\n") {
      const last = tokens[tokens.length - 1];
      if (depth === 0 && last && last.t !== "nl") push("nl", "\n");
      else {
        i++;
        line++;
      }
    } else {
      const str = match(STRING);
      if (str) {
        const quote = str[1];
        let j = i + str[0].length;
        while (j < src.length && !src.startsWith(quote, j)) {
          if (quote.length === 1 && src[j] === "\n") break;
          j += src[j] === "\\" ? 2 : 1;
        }
        if (!src.startsWith(quote, j)) throw new PythonSyntaxError("unterminated string", line);
        push("str", src.slice(i, j + quote.length));
        continue;
      }
      const name = match(NAME);
      if (name) {
        push("name", name[0]);
        continue;
      }
      if (/\d/.test(c) || (c === "." && /\d/.test(src[i + 1] ?? ""))) {
        push("num", match(NUMBER)[0]);
        continue;
      }
      const op = match(OP);
      if (!op) throw new PythonSyntaxError(`unexpected character ${JSON.stringify(c)}`, line);
      if ("([{".includes(op[0])) depth++;
      if (")]}".includes(op[0])) depth--;
      push("op", op[0]);
    }
  }
  if (tokens.length && tokens[tokens.length - 1].t !== "nl") tokens.push({ t: "nl", s: "", a: i, b: i, line });

  const stack = [];
  tokens.forEach((tok, k) => {
    tok.i = k;
    if (tok.t !== "op") return;
    if ("([{".includes(tok.s)) stack.push(tok);
    else if (")]}".includes(tok.s)) {
      const open = stack.pop();
      if (!open) throw new PythonSyntaxError(`unmatched '${tok.s}'`, tok.line);
      open.close = k;
      tok.open = open.i;
    }
  });
  if (stack.length) throw new PythonSyntaxError(`'${stack[0].s}' was never closed`, stack[0].line);
  return tokens;
}

const COMPOUND = new Set(["if", "elif", "else", "for", "while", "try", "except", "finally", "with", "def", "class", "async", "match", "case"]);

/**
 * Logical lines with nesting. Each statement: {first, last, indent, kw, colon, body, parent}
 * where first/last are token indexes and `colon` is the suite colon of a compound statement.
 */
export function statements(src, tokens) {
  const all = [];
  let first = 0;
  for (let k = 0; k < tokens.length; k++) {
    if (tokens[k].t !== "nl") continue;
    if (k > first) {
      const start = tokens[first].a;
      const bol = src.lastIndexOf("\n", start - 1) + 1;
      const st = { first, last: k - 1, bol, indent: src.slice(bol, start), body: [], parent: null, colon: -1 };
      let head = tokens[first].s;
      if (head === "async") head = tokens[first + 1].s;
      st.kw = tokens[first].s === "@" ? "@" : tokens[first].t === "name" && COMPOUND.has(head) ? head : "";
      if (COMPOUND.has(st.kw)) {
        let lambdas = 0;
        for (let j = first; j < k; j++) {
          const tok = tokens[j];
          if (tok.close !== undefined) j = tok.close;
          else if (tok.s === "lambda" && tok.t === "name") lambdas++;
          else if (tok.s === ":" && lambdas) lambdas--;
          else if (tok.s === ":") {
            st.colon = j;
            break;
          }
        }
        // `match` and `case` are ordinary names unless a suite follows.
        if (st.colon < 0 || ((st.kw === "match" || st.kw === "case") && (st.colon !== k - 1 && st.kw === "match" || st.colon === first + 1))) {
          if (st.kw === "match" || st.kw === "case") { st.kw = ""; st.colon = -1; }
        }
      }
      all.push(st);
    }
    first = k + 1;
  }
  const width = (s) => s.replace(/\t/g, "        ").length;
  const stack = [];
  const top = [];
  for (const st of all) {
    while (stack.length && width(st.indent) <= width(stack[stack.length - 1].indent)) stack.pop();
    st.parent = stack[stack.length - 1] ?? null;
    (st.parent ? st.parent.body : top).push(st);
    if (st.colon >= 0 && st.colon === st.last) stack.push(st);
  }
  return { all, top };
}

/** Apply [start, end, text] edits to source; insertions at one point keep their order. */
export function applyEdits(src, edits) {
  const sorted = edits.map((e, k) => [...e, k]).sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[3] - y[3]);
  let out = "";
  let pos = 0;
  for (const [a, b, text] of sorted) {
    if (a < pos) throw new Error(`overlapping edits near: ${src.slice(a, a + 60)}`);
    out += src.slice(pos, a) + text;
    pos = b;
  }
  return out + src.slice(pos);
}

/** Split tokens (from, to) exclusive on top-level commas into [first, last] ranges. */
export function splitCommas(tokens, from, to) {
  const parts = [];
  let start = from + 1;
  let lambdas = 0;
  for (let j = from + 1; j < to; j++) {
    if (tokens[j].close !== undefined) j = tokens[j].close;
    else if (tokens[j].t === "name" && tokens[j].s === "lambda") lambdas++;
    else if (tokens[j].s === ":" && lambdas) lambdas--;
    else if (tokens[j].s === "," && !lambdas) {
      if (j > start) parts.push([start, j - 1]);
      start = j + 1;
    }
  }
  if (to > start) parts.push([start, to - 1]);
  return parts;
}

/** Index of the first top-level token with text `s` in [from, to], or -1. */
export function findTop(tokens, from, to, s) {
  for (let j = from; j <= to; j++) {
    if (tokens[j].t === "op" && tokens[j].s === s) return j;
    if (tokens[j].close !== undefined) j = tokens[j].close;
  }
  return -1;
}
