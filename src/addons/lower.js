// Rewrites modern Python into the subset Wanim's compiler accepts, keeping its meaning.
import { applyEdits, findTop, splitCommas, statements, stripComments, tokenize } from "./tokenize.js";

const parse = (src) => {
  const tokens = tokenize(src);
  return { src, tokens, ...statements(src, tokens) };
};
const lineEnd = (src, pos) => {
  const nl = src.indexOf("\n", pos);
  return nl < 0 ? src.length : nl;
};
const lastOf = (st) => (st.body.length ? lastOf(st.body[st.body.length - 1]) : st);
const text = (p, first, last) => p.src.slice(p.tokens[first].a, p.tokens[last].b);
const isName = (tok, s) => tok?.t === "name" && (s === undefined || tok.s === s);
const nameIndex = (p, st) => st.first + (p.tokens[st.first].s === "async" ? 2 : 1);

/** `def f(): x` → two lines. The compiler misreads a decorator that follows a one-line body. */
function expandSuites(src) {
  for (;;) {
    const p = parse(src);
    const edits = [];
    for (const st of p.all) {
      if ((st.kw !== "def" && st.kw !== "class") || st.colon === st.last) continue;
      const indent = /^\s*$/.test(st.indent) ? st.indent : st.indent.match(/^\s*/)[0];
      edits.push([p.tokens[st.colon].b, p.tokens[st.colon + 1].a, `\n${indent}    `]);
    }
    if (!edits.length) return src;
    src = applyEdits(src, edits);
  }
}

/** Remove `if TYPE_CHECKING:` bodies, 3.12 `type X = ...`, and `raise ... from ...`. */
function dropTypingOnly(src) {
  const p = parse(src);
  const edits = [];
  const skip = (st) => {
    st.skipped = true;
    st.body.forEach(skip);
  };
  for (const st of p.all) {
    if (st.skipped) continue;
    const t = p.tokens;
    if (st.kw === "if" && st.body.length && /^(\w+\.)?TYPE_CHECKING$/.test(text(p, st.first + 1, st.colon - 1).trim())) {
      edits.push([t[st.body[0].first].a, t[lastOf(st).last].b, "pass"]);
      edits.push([t[st.first + 1].a, t[st.colon - 1].b, "False"]);
      skip(st);
    } else if (isName(t[st.first], "type") && isName(t[st.first + 1]) && ["=", "["].includes(t[st.first + 2]?.s)) {
      edits.push([t[st.first].a, t[st.last].b, `${t[st.first + 1].s} = None`]);
    } else if (isName(t[st.first], "raise")) {
      for (let j = st.first + 1; j <= st.last; j++) {
        if (t[j].close !== undefined) j = t[j].close;
        else if (isName(t[j], "from")) {
          edits.push([t[j - 1].b, t[st.last].b, ""]);
          break;
        }
      }
    } else if (st.first === st.last && t[st.first].s === "...") edits.push([t[st.first].a, t[st.first].b, "pass"]);
  }
  return applyEdits(src, edits);
}

/** Private names: `self.__x` inside `class A` is `_A__x`. Subclasses rely on them not clashing. */
function mangle(src) {
  const p = parse(src);
  const t = p.tokens;
  const edits = [];
  for (const st of p.all) {
    let cls = st.kw === "class" ? null : st.parent;
    while (cls && cls.kw !== "class") cls = cls.parent;
    if (!cls) continue;
    const owner = t[cls.first + 1].s.replace(/^_+/, "");
    const end = st.colon ?? st.last;
    for (let j = st.first; j <= (st.body?.length ? end : st.last); j++) {
      if (t[j].t === "name" && /^__\w*[^_]_?$/.test(t[j].s)) edits.push([t[j].a, t[j].b, `_${owner}${t[j].s}`]);
    }
  }
  return applyEdits(src, edits);
}

/** `(n := expr)` in a simple statement or `if` test: assign first, then use the name. */
function lowerWalrus(src) {
  for (;;) {
    const p = parse(src);
    const t = p.tokens;
    const at = t.findIndex((x) => x.s === ":=" && x.t === "op");
    if (at < 0) return src;
    const st = p.all.find((s) => s.first <= at && at <= s.last);
    if (!["", "if"].includes(st.kw)) throw new Error(`':=' is not supported in this '${st.kw}' (line ${t[at].line})`);
    let end = at + 1;
    while (end <= st.last && t[end].s !== "," && t[end].open === undefined && !(st.kw === "if" && end === st.colon)) end = (t[end].close ?? end) + 1;
    const name = t[at - 1].s;
    src = applyEdits(src, [
      [st.bol, st.bol, `${st.indent}${name} = (${text(p, at + 1, end - 1)})\n`],
      [t[at - 1].a, t[end - 1].b, name],
    ]);
  }
}

/** Drop signature annotations, and lower `*`, `/` and keyword-only parameters. */
function lowerSignatures(src) {
  const p = parse(src);
  const t = p.tokens;
  const edits = [];
  for (const st of p.all) {
    if (st.kw !== "def") continue;
    const name = nameIndex(p, st);
    const open = findTop(t, name + 1, st.colon, "(");
    const close = t[open].close;
    if (open > name + 1) edits.push([t[name].b, t[open].a, ""]);
    if (st.colon > close + 1) edits.push([t[close].b, t[st.colon].a, ""]);
    const params = splitCommas(t, open, close);
    if (!params.length) continue;

    const out = [];
    const prologue = [];
    let star = "";
    let kwargs = "";
    let sawDefault = false;
    for (const [a, b] of params) {
      const lead = t[a].s;
      if (lead === "/") continue;
      if (lead === "*" && a === b) {
        star = "bare";
        continue;
      }
      if (lead === "*" || lead === "**") {
        if (lead === "*") star = "args";
        else kwargs = t[a + 1].s;
        if (lead === "*") out.push(`*${t[a + 1].s}`);
        continue;
      }
      const eq = findTop(t, a, b, "=");
      const def = eq > 0 ? text(p, eq + 1, b) : null;
      if (star === "args") prologue.push([t[a].s, def]);
      else {
        out.push(def !== null ? `${t[a].s}=${def}` : sawDefault ? `${t[a].s}=None` : t[a].s);
        if (def !== null) sawDefault = true;
      }
    }
    if (prologue.length && !kwargs) kwargs = "__wan_kw";
    if (kwargs) out.push(`**${kwargs}`);
    edits.push([t[open].b, t[close].a, out.join(", ")]);
    if (prologue.length) {
      const first = st.body[0];
      const lines = prologue.map(([n, d]) => `${first.indent}${n} = __wan_kwpop(${kwargs}, "${n}"${d === null ? "" : `, ${d}`})\n`);
      edits.push([first.bol, first.bol, lines.join("")]);
    }
  }
  return applyEdits(src, edits);
}

/** The compiler has no nested classes: move them out and leave an alias behind. */
function hoistNestedClasses(src) {
  for (;;) {
    const p = parse(src);
    const inner = p.all.find((st) => st.kw === "class" && st.parent?.kw === "class");
    if (!inner) return src;
    const outer = inner.parent;
    const siblings = outer.body;
    const at = (st) => {
      let k = siblings.indexOf(st);
      while (k > 0 && siblings[k - 1].kw === "@") k--;
      return siblings[k];
    };
    const start = at(inner).bol;
    const end = lineEnd(src, p.tokens[lastOf(inner).last].b);
    const nameTok = p.tokens[inner.first + 1];
    const hoisted = `${p.tokens[outer.first + 1].s}__${nameTok.s}`;
    const block = (src.slice(start, nameTok.a) + hoisted + src.slice(nameTok.b, end))
      .split("\n")
      .map((l) => (l.startsWith(inner.indent) ? outer.indent + l.slice(inner.indent.length) : l))
      .join("\n");
    let top = outer;
    const around = outer.parent ? outer.parent.body : p.top;
    for (let k = around.indexOf(outer); k > 0 && around[k - 1].kw === "@"; k--) top = around[k - 1];
    const renames = [];
    for (const st of siblings) {
      if (st.bol >= start && st.bol < end) continue;
      for (let j = st.first; j <= st.last; j++) {
        const tok = p.tokens[j];
        if (isName(tok, nameTok.s) && p.tokens[j - 1]?.s !== "." && j > st.first) renames.push([tok.a, tok.b, hoisted]);
      }
    }
    src = applyEdits(src, [
      [top.bol, top.bol, `${block}\n`],
      [start, end, `${inner.indent}${nameTok.s} = ${hoisted}`],
      ...renames,
    ]);
  }
}

/** `for/while ... else` and simple `match` statements. */
function lowerControlFlow(src) {
  let uid = 0;
  for (;;) {
    const p = parse(src);
    const t = p.tokens;
    const edits = [];
    for (const st of p.all) {
      const around = st.parent ? st.parent.body : p.top;
      if (st.kw === "else" && ["for", "while"].includes(around[around.indexOf(st) - 1]?.kw)) {
        const loop = around[around.indexOf(st) - 1];
        const flag = `__wan_broke${uid++}`;
        edits.push([loop.bol, loop.bol, `${loop.indent}${flag} = False\n`]);
        const breaks = (body) => {
          for (const s of body) {
            if (isName(t[s.first], "break")) edits.push([t[s.first].a, t[s.first].a, `${flag} = True; `]);
            else if (s.colon >= 0 && isName(t[s.colon + 1], "break")) {
              edits.push([t[s.colon].b, t[s.colon + 1].a, `\n${s.indent}    ${flag} = True; `]);
            }
            if (!["for", "while", "def", "class"].includes(s.kw)) breaks(s.body);
          }
        };
        breaks(loop.body);
        edits.push([t[st.first].a, t[st.first].b, `if not ${flag}`]);
        break;
      }
      if (st.kw === "match") {
        const subject = `__wan_match${uid++}`;
        edits.push([t[st.first].a, t[st.colon].b, `${subject} = ${text(p, st.first + 1, st.colon - 1)}`]);
        st.body.forEach((c, k) => {
          let guard = "";
          let last = c.colon - 1;
          for (let j = c.first + 1; j < c.colon; j++) {
            if (t[j].close !== undefined) j = t[j].close;
            else if (isName(t[j], "if")) {
              guard = text(p, j + 1, c.colon - 1);
              last = j - 1;
              break;
            }
          }
          const alts = [];
          let from = c.first + 1;
          for (let j = from; j <= last + 1; j++) {
            if (j === last + 1 || t[j].s === "|") {
              alts.push([from, j - 1]);
              from = j + 1;
            } else if (t[j].close !== undefined) j = t[j].close;
          }
          let bind = "";
          const test = alts.map(([a, b]) => {
            const s = text(p, a, b);
            if (s === "_") return "True";
            if (a === b && isName(t[a]) && !["None", "True", "False"].includes(s)) {
              bind = `${s} = ${subject}`;
              return "True";
            }
            if (/^[\w.]+\(\)$/.test(s)) return `isinstance(${subject}, ${s.slice(0, -2)})`;
            if (/[([{]/.test(s)) throw new Error(`Unsupported 'case ${s}' pattern (line ${t[a].line})`);
            return `${subject} == ${s}`;
          }).join(" or ");
          const cond = guard ? `(${test}) and (${guard})` : test;
          edits.push([c.bol, t[c.colon].b, `${st.indent}${k ? "elif" : "if"} ${cond}:${bind ? `\n${c.body[0]?.indent ?? `${c.indent}    `}${bind}` : ""}`]);
        });
        break;
      }
    }
    if (!edits.length) return src;
    src = applyEdits(src, edits);
  }
}

const STRIP_DECORATORS = /^(?:\w+\.)*(?:abstractmethod|override|final|no_type_check|runtime_checkable|total_ordering|deprecated)$/;
const TYPING_BASES = /^(?:\w+\.)*(?:Generic|Protocol|ABC|object)$/;

/** Classes: dataclasses, enums, static/class methods, multiple bases. See runtime.py.js. */
function lowerClasses(src, localClasses, isMain) {
  const p = parse(src);
  const t = p.tokens;
  const edits = [];
  // Wanim finds and plays the note's own Scene classes, so those keep their plain form.
  const scenes = new Set();
  if (isMain) for (const st of p.all) {
    if (st.kw !== "class") continue;
    const head = text(p, st.first + 2, st.colon - 1);
    if (/(Scene|Slide)\b/.test(head) || [...scenes].some((n) => new RegExp(`\\b${n}\\b`).test(head))) scenes.add(t[st.first + 1].s);
  }
  const decoratorsOf = (st) => {
    const around = st.parent ? st.parent.body : p.top;
    const list = [];
    for (let k = around.indexOf(st) - 1; k >= 0 && around[k].kw === "@"; k--) list.unshift(around[k]);
    return list;
  };
  const header = new Set();

  for (const st of p.all) {
    if (st.kw === "def") {
      for (const d of decoratorsOf(st)) {
        const name = text(p, d.first + 1, d.last);
        if (STRIP_DECORATORS.test(name)) edits.push([t[d.first].a, t[d.last].b, ""]);
        else if (/^(?:\w+\.)*cached_property$/.test(name)) edits.push([t[d.first].a, t[d.last].b, "@property"]);
        else if (/^(?:\w+\.)*overload$/.test(name)) d.overload = true;
      }
      continue;
    }
    if (st.kw !== "class") continue;
    const name = t[st.first + 1].s;
    if (scenes.has(name)) continue;
    const open = findTop(t, st.first + 2, st.colon - 1, "(");
    const bases = [];
    if (open > 0) {
      for (const [a, b] of splitCommas(t, open, t[open].close)) {
        if (findTop(t, a, b, "=") >= 0) continue;
        const sub = findTop(t, a, b, "[");
        const base = text(p, a, sub > 0 ? sub - 1 : b);
        if (!TYPING_BASES.test(base)) bases.push(base);
      }
    }
    for (let j = st.first; j <= st.colon; j++) header.add(j);
    // Outer.Inner as a base: the compiler would look it up on the prototype.
    let parent = bases[0];
    bases.forEach((b, k) => (bases[k] = b.replace(/^(\w+)(?=\.)/, (m) => (localClasses.has(m) ? `__wan_static(${m})` : m))));
    if (bases.length && bases[0] !== parent) {
      const decorators = decoratorsOf(st);
      const at = (decorators[0] ?? st).bol;
      parent = `__wan_base_${name}`;
      edits.push([at, at, `${st.indent}${parent} = ${bases[0]}\n`]);
      bases[0] = parent;
    }
    edits.push([t[st.first + 1].b, t[st.colon].a, bases.length ? `(${parent})` : ""]);

    const info = { classmethods: [], members: [], hasInit: false };
    let dataclass = false;
    for (const d of decoratorsOf(st)) {
      const dec = text(p, d.first + 1, d.last);
      if (/^(?:\w+\.)*dataclass\b/.test(dec)) {
        dataclass = true;
        edits.push([t[d.first].a, t[d.last].b, ""]);
      } else if (STRIP_DECORATORS.test(dec)) edits.push([t[d.first].a, t[d.last].b, ""]);
      for (let j = d.first; j <= d.last; j++) header.add(j);
    }
    const fields = [];
    const scope = new Set();
    for (const s of st.body) {
      // Class bodies see names assigned earlier in the same body.
      const eqs = findTop(t, s.first, s.last, "=");
      const inScope = (from, to) => {
        for (let j = from; j <= to; j++) {
          const kwarg = t[j + 1]?.s === "=" && ["(", ","].includes(t[j - 1].s);
          if (isName(t[j]) && scope.has(t[j].s) && t[j - 1].s !== "." && !kwarg) {
            edits.push([t[j].a, t[j].b, `v'${name}.prototype.${t[j].s}'`]);
          }
        }
      };
      if (s.kw === "") inScope(eqs > 0 ? eqs + 1 : s.first + 1, s.last);
      else if (s.kw === "@") {
        const open = findTop(t, s.first, s.last, "(");
        if (open > 0) inScope(open, s.last);
      } else if (s.kw === "def") {
        const open = nameIndex(p, s) + 1;
        for (const [a, b] of splitCommas(t, open, t[open].close)) {
          const eq = findTop(t, a, b, "=");
          if (eq > 0) inScope(eq + 1, b);
        }
        scope.add(t[open - 1].s);
      }
      if (s.kw === "" && isName(t[s.first]) && eqs > 0) scope.add(t[s.first].s);
      if (s.kw === "def") {
        const method = t[nameIndex(p, s)].s;
        if (method === "__init__") info.hasInit = true;
        for (const d of decoratorsOf(s)) {
          if (text(p, d.first + 1, d.last) === "classmethod") {
            info.classmethods.push(method);
            edits.push([t[d.first].a, t[d.last].b, ""]);
          }
        }
      } else if (s.kw === "" && isName(t[s.first])) {
        const next = t[s.first + 1]?.s;
        if (next === "=") info.members.push(t[s.first].s);
        if (next === ":" && s.first + 2 <= s.last) {
          const eq = findTop(t, s.first + 2, s.last, "=");
          const def = eq > 0 ? text(p, eq + 1, s.last) : null;
          if (dataclass && !/\bClassVar\b/.test(text(p, s.first + 2, eq > 0 ? eq - 1 : s.last))) {
            const isField = def !== null && /^(?:\w+\.)*field\s*\(/.test(def);
            const factory = isField ? def.match(/default_factory\s*=\s*(.+?)\s*(?:,\s*\w+\s*=.*)?\)$/s)?.[1] : undefined;
            fields.push(`["${t[s.first].s}", ${factory ?? "None"}]`);
            if (isField) {
              const plain = def.match(/default\s*=\s*(.+?)\s*(?:,\s*\w+\s*=.*)?\)$/s)?.[1];
              edits.push([t[s.first].a, t[s.last].b, plain === undefined ? "pass" : `${t[s.first].s} = ${plain}`]);
            }
          }
        }
      }
    }
    const end = lineEnd(src, t[lastOf(st).last].b);
    const list = (xs) => `[${xs.map((x) => JSON.stringify(x)).join(", ")}]`;
    edits.push([end, end, `\n${st.indent}${name} = __wan_class(${name}, [${bases.join(", ")}], ${list(info.classmethods)}, ${list(info.members)}, ${info.hasInit ? "True" : "False"}${dataclass ? `, [${fields.join(", ")}]` : ""})`]);
  }

  // `Class.attr` goes through the class object rather than the compiler's shortcut, which
  // mishandles class and static methods. `Base.method(self, ...)` needs the same treatment.
  for (let j = 0; j < t.length - 1; j++) {
    if (!isName(t[j]) || t[j + 1].s !== "." || t[j - 1]?.s === "." || header.has(j)) continue;
    const unbound = isName(t[j + 2]) && t[j + 3]?.s === "(" && isName(t[j + 4], "self") && /^[A-Z]/.test(t[j].s);
    if (localClasses.has(t[j].s) || unbound) edits.push([t[j].a, t[j].b, `__wan_static(${t[j].s})`]);
  }
  return applyEdits(src, edits);
}

/** Token index where the expression being called at `open` starts: a.b[0].c( → a. */
export function primaryStart(t, open) {
  let j = open - 1;
  for (;;) {
    if (t[j].open !== undefined) {
      j = t[j].open;
      if (j > 0 && (t[j - 1].open !== undefined || (t[j - 1].t === "name" && !KEYWORDS.has(t[j - 1].s)))) {
        j--;
        continue;
      }
    }
    if (t[j - 1]?.s !== ".") return j;
    j -= 2;
  }
}
const KEYWORDS = new Set("and as assert await del elif else except for from if in is lambda not or print raise return while with yield".split(" "));
export const isCall = (t, k) => t[k].s === "(" && k > 0 && (t[k - 1].open !== undefined || (t[k - 1].t === "name" && !KEYWORDS.has(t[k - 1].s)));

/** f(a, k=1, **x.y): the compiler only takes `**name`, so other calls go through a helper. */
function lowerSpreadCalls(src) {
  const p = parse(src);
  const t = p.tokens;
  const edits = [];
  for (const st of p.all) {
    if (st.kw === "def" || st.kw === "class") continue;
    for (let k = st.first; k <= st.last; k++) {
      if (!isCall(t, k)) continue;
      const args = splitCommas(t, k, t[k].close);
      // A one-argument isinstance() is a compile error here but only a runtime error in Python.
      if (isName(t[k - 1], "isinstance") && args.length === 1) edits.push([t[k - 1].a, t[k - 1].b, "__wan_badcall"]);
      const spreads = args.filter(([a]) => t[a].s === "**");
      if (!spreads.length || (spreads.length === 1 && spreads[0][0] + 1 === spreads[0][1])) continue;
      edits.push([t[primaryStart(t, k)].a, t[primaryStart(t, k)].a, "__wan_call("], [t[k].a, t[k].b, ", ["]);
      let open = true;
      for (const [a, b] of args) {
        const keyword = t[a].s === "**" || (t[a + 1]?.s === "=" && a < b);
        if (keyword && open) {
          edits.push([t[a].a, t[a].a, "], "]);
          open = false;
        }
        if (t[a].s === "**") edits.push([t[a].a, t[a].b, ""]);
        else if (keyword) edits.push([t[a].a, t[a + 1].b, `{"${t[a].s}": `], [t[b].b, t[b].b, "}"]);
      }
    }
  }
  return applyEdits(src, edits);
}

/** Everything else that works statement by statement or token by token. */
/** The compiler leaves `a.b *= c` to JavaScript, which turns arrays into NaN. */
function lowerAugmented(src) {
  const p = parse(src);
  const t = p.tokens;
  const edits = [];
  for (const st of p.all) {
    if (st.kw !== "") continue;
    for (let j = st.first + 1; j < st.last; j++) {
      if (t[j].close !== undefined) { j = t[j].close; continue; }
      const op = t[j].t === "op" && /^(\+|-|\*|\/|\/\/|%|\*\*|@)=$/.exec(t[j].s)?.[1];
      if (!op) continue;
      const target = text(p, st.first, j - 1);
      const value = text(p, j + 1, st.last);
      const helper = { "+": "__wan_iadd", "-": "__wan_isub" }[op];
      edits.push([t[j].a, t[st.last].b, helper ? `= ${helper}(${target}, (${value}))` : `= ${target} ${op} (${value})`]);
      break;
    }
  }
  return applyEdits(src, edits);
}

function lowerExpressions(src) {
  const p = parse(src);
  const t = p.tokens;
  const edits = [];
  let uid = 0;
  for (const st of p.all) {
    if (st.kw !== "") continue;
    // Variable annotations.
    if (["name", "op"].includes(t[st.first].t) && !isName(t[st.first], "lambda")) {
      let colon = -1;
      for (let j = st.first; j <= st.last; j++) {
        if (t[j].close !== undefined) j = t[j].close;
        else if (t[j].s === "=" || isName(t[j], "lambda")) break;
        else if (t[j].s === ":" && t[j].t === "op") {
          colon = j;
          break;
        }
      }
      if (colon > 0) {
        const eq = findTop(t, colon + 1, st.last, "=");
        if (eq < 0) edits.push([t[st.first].a, t[st.last].b, "pass"]);
        else if (/TypeAlias$/.test(text(p, colon + 1, eq - 1))) edits.push([t[colon].a, t[st.last].b, " = None"]);
        else edits.push([t[colon].a, t[eq].a, " "]);
        continue;
      }
    }
    // a, *b = xs
    const eq = findTop(t, st.first, st.last, "=");
    if (eq > 0) {
      const wrapped = t[st.first].close === eq - 1;
      const parts = splitCommas(t, wrapped ? st.first : st.first - 1, wrapped ? eq - 1 : eq);
      const star = parts.findIndex(([a]) => t[a].s === "*");
      if (star >= 0) {
        const tmp = `__wan_unpack${uid++}`;
        const after = parts.length - star - 1;
        const lines = [`${tmp} = list(${text(p, eq + 1, st.last)})`];
        parts.forEach(([a, b], k) => {
          const target = text(p, k === star ? a + 1 : a, b);
          lines.push(`${target} = ${k < star ? `${tmp}[${k}]` : k === star ? `${tmp}[${star}:len(${tmp}) - ${after}]` : `${tmp}[len(${tmp}) - ${parts.length - k}]`}`);
        });
        edits.push([t[st.first].a, t[st.last].b, lines.join(`\n${st.indent}`)]);
      }
    }
  }
  for (const st of p.all) {
    // The compiler mishandles a = b[k] = value, and `raise Name` throws the class itself.
    if (st.kw === "" && t[st.first].s === "raise" && st.last > st.first) {
      const what = text(p, st.first + 1, st.last);
      if (/^(\w+\.)*[A-Z]\w*$/.test(what)) edits.push([t[st.last].b, t[st.last].b, "()"]);
      continue;
    }
    if (st.kw !== "") continue;
    const cuts = [];
    for (let from = st.first, at; (at = findTop(t, from, st.last, "=")) > 0; from = at + 1) cuts.push(at);
    if (cuts.length < 2 || !t.slice(st.first, cuts.at(-1)).some((x) => x.s === "[")) continue;
    const tmp = `__wan_chain${uid++}`;
    edits.push([t[st.first].a, t[cuts.at(-1)].b, `${tmp} =`]);
    const targets = cuts.map((at, k) => text(p, k ? cuts[k - 1] + 1 : st.first, at - 1));
    edits.push([t[st.last].b, t[st.last].b, `\n${st.indent}${targets.map((x) => `${x} = ${tmp}`).join(`\n${st.indent}`)}`]);
  }
  const covered = edits.filter(([a, b]) => b > a).map(([a, b]) => [a, b]);
  const free = (pos) => !covered.some(([a, b]) => pos >= a && pos < b);
  for (const tok of t) {
    if (tok.t === "num" && tok.s.includes("_") && free(tok.a)) edits.push([tok.a, tok.b, tok.s.replace(/_/g, "")]);
    if (tok.close === undefined || !free(tok.a)) continue;
    // d[(a, b)] and {(a, b): c}: the compiler keeps only the last part of the key.
    if (tok.s === "(" && tok.close > tok.i + 2 && t[tok.close - 1].s !== "," && findTop(t, tok.i + 1, tok.close - 1, ",") > 0) {
      const prev = t[tok.i - 1];
      const next = t[tok.close + 1];
      const subscript = prev?.s === "[" && next?.s === "]" && prev.close === tok.close + 1 && /name|str/.test(t[tok.i - 2]?.t) || prev?.s === "[" && next?.s === "]" && [")", "]"].includes(t[tok.i - 2]?.s);
      const literal = next?.s === ":" && next.t === "op" && ["{", ","].includes(prev?.s) && t.some((x) => x.s === "{" && x.i < tok.i && x.close > tok.close);
      if (subscript || literal) edits.push([tok.a, tok.a, "__wan_key"]);
    }
    // Generator expressions become lists: the compiler rejects some and never needs laziness here.
    if (tok.s === "(") {
      let has = false;
      let lambda = false;
      for (let j = tok.i + 1; j < tok.close; j++) {
        if (t[j].close !== undefined) j = t[j].close;
        else if (t[j].s === ",") {
          has = false;
          break;
        } else if (isName(t[j], "lambda")) lambda = true;
        else if (isName(t[j], "for") && !lambda) {
          has = true;
          break;
        }
      }
      if (has) {
        const call = tok.i > 0 && (t[tok.i - 1].t === "name" ? !/^(in|return|and|or|not|if|else|yield|=|is|lambda|print)$/.test(t[tok.i - 1].s) : [")", "]"].includes(t[tok.i - 1].s));
        edits.push([tok.a, tok.b, call ? "([" : "["], [t[tok.close].a, t[tok.close].b, call ? "])" : "]"]);
      }
    }
    // {**a, "k": 1}
    if (tok.s === "{") {
      const parts = splitCommas(t, tok.i, tok.close);
      if (parts.some(([a]) => t[a].s === "**")) {
        const items = parts.map(([a, b]) => (t[a].s === "**" ? text(p, a + 1, b) : `{${text(p, a, b)}}`));
        edits.push([tok.a, t[tok.close].b, `__wan_merge(${items.join(", ")})`]);
        covered.push([tok.a, t[tok.close].b]);
      }
    }
  }
  return applyEdits(src, edits.filter(([a, b], k) => !covered.some(([x, y], q) => q !== k && a >= x && b <= y && !(a === x && b === y) && y - x > b - a)));
}

export function lowerSyntax(src) {
  src = src.replace(/\r\n?/g, "\n").replace(/\t/g, "    ");
  return lowerControlFlow(hoistNestedClasses(lowerSignatures(lowerWalrus(dropTypingOnly(mangle(expandSuites(stripComments(src))))))));
}

/** `not a in b` compiles as `(not a) in b`; spell the grouping out. */
function lowerNot(src) {
  const { tokens: t } = parse(src);
  const edits = [];
  const stop = new Set(["and", "or", "if", "else", "for", "async", ",", ")", "]", "}", ":", "=", ":="]);
  const compare = new Set(["==", "!=", "<", ">", "<=", ">=", "in", "is"]);
  for (let k = 0; k < t.length; k++) {
    if (!isName(t[k], "not") || isName(t[k - 1], "is") || isName(t[k + 1], "in")) continue;
    let j = k + 1;
    let found = false;
    for (; j < t.length && t[j].t !== "nl" && !(stop.has(t[j].s) && t[j].t !== "str"); j++) {
      if (compare.has(t[j].s) && t[j].t !== "str") found = true;
      if (t[j].close !== undefined) j = t[j].close;
    }
    if (found) edits.push([t[k].b, t[k].b, " ("], [t[j - 1].b, t[j - 1].b, ")"]);
  }
  return applyEdits(src, edits);
}

/** `x = (…)` followed by `@decorator` would parse as a matrix product. */
function separateDecorators(src) {
  const p = parse(src);
  const edits = p.all
    .filter((st) => st.kw === "@" && st.first > 0 && [")", "]", "}"].includes([...p.tokens.slice(0, st.first)].reverse().find((x) => x.t !== "nl")?.s))
    .map((st) => [st.bol, st.bol, `${st.indent}pass\n`]);
  return applyEdits(src, edits);
}

export function lowerRest(src, { isMain }) {
  src = lowerNot(separateDecorators(src));
  const p = parse(src);
  const local = new Set(p.all.filter((s) => s.kw === "class").map((s) => p.tokens[s.first + 1].s));
  src = lowerClasses(src, local, isMain);
  return lowerExpressions(lowerSpreadCalls(lowerAugmented(src)));
}

export { parse, text, isName, nameIndex };
