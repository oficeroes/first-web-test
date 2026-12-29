import { readFile, writeFile, createFile, getNode, listDir, deleteNode, VFS_EVENTS } from './vfs.js';

function isTextFilePath(pathOrName) {
  return String(pathOrName || '').toLowerCase().endsWith('.txt');
}

const LINE_HEIGHT_PX = 22;
const EDITOR_PAD_TOP_PX = 12;
const INDENT_UNIT = '    ';
const DEFAULT_UNTITLED_TEMPLATE = `# 新建 Python 脚本
def greet(name: str) -> str:
    return f"你好，{name}！欢迎使用 Python 编辑器。"


if __name__ == "__main__":
    print(greet("演示者"))
    numbers = [i * i for i in range(1, 6)]
    print("平方数列:", numbers, "总和:", sum(numbers))
`;

const KEYWORDS = new Set([
  'def', 'class', 'lambda', 'and', 'or', 'not', 'in', 'is',
  'True', 'False', 'None', 'global', 'nonlocal', 'assert', 'del',
]);

const CONTROL_KEYWORDS = new Set([
  'if', 'elif', 'else', 'for', 'while', 'break', 'continue',
  'return', 'yield', 'try', 'except', 'finally', 'raise',
  'with', 'as', 'pass', 'import', 'from', 'async', 'await',
  'match', 'case',
]);

const SELF_NAMES = new Set(['self', 'cls']);

const BUILTIN_NAMES = new Set([
  'print', 'range', 'len', 'int', 'float', 'str', 'list', 'dict', 'set',
  'tuple', 'bool', 'frozenset', 'enumerate', 'zip', 'map', 'filter', 'sum',
  'max', 'min', 'abs', 'round', 'sorted', 'reversed', 'type', 'isinstance',
  'issubclass', 'open', 'input', 'format', 'any', 'all', 'super', 'chr',
  'ord', 'hex', 'bin', 'oct', 'pow', 'divmod', 'repr', 'id', 'hash',
  'next', 'iter', 'callable', 'hasattr', 'getattr', 'setattr', 'object',
  'Exception', 'ValueError', 'TypeError', 'KeyError', 'IndexError',
  'ZeroDivisionError', 'AttributeError', 'RuntimeError', 'StopIteration',
  'AssertionError', 'NameError',
]);

let instanceSeq = 0;

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function span(cls, text) {
  if (!text) return '';
  return `<span class="${cls}">${escapeHtml(text)}</span>`;
}

function dirname(p) {
  if (!p || p === '/') return '/';
  const clean = p.replace(/\/+$/, '');
  const idx = clean.lastIndexOf('/');
  return idx <= 0 ? '/' : clean.slice(0, idx);
}

function basename(p) {
  if (!p) return '';
  const clean = p.replace(/\/+$/, '');
  const idx = clean.lastIndexOf('/');
  return idx < 0 ? clean : clean.slice(idx + 1);
}

function formatTimeNow() {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function isIdentStart(ch) {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 95 ||
    code >= 128
  );
}

function isIdentPart(ch) {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return isIdentStart(ch) || (code >= 48 && code <= 57);
}

function isDigit(ch) {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return code >= 48 && code <= 57;
}

function isHexDigit(ch) {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 70) ||
    (code >= 97 && code <= 102)
  );
}

// ══════════════════════════════════════════════════════════════════
// SVG Icon Helpers (unique gradient IDs per IDE instance)
// ══════════════════════════════════════════════════════════════════

function makeIcons(uid) {
  return {
    python: `<svg class="pyide-tab-icon" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="${uid}-pb" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#387EB8"/><stop offset="100%" stop-color="#366994"/></linearGradient><linearGradient id="${uid}-py" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFE052"/><stop offset="100%" stop-color="#FFC331"/></linearGradient></defs><path fill="url(#${uid}-pb)" d="M11.9 2C7.4 2 7.7 3.9 7.7 3.9V6H12V6.7H6.1C6.1 6.7 3 6.35 3 11.2C3 16.05 5.7 15.85 5.7 15.85H7.3V13.6C7.3 13.6 7.2 10.9 9.95 10.9H14.2C14.2 10.9 16.7 10.94 16.7 8.45V4.45C16.7 4.45 17.08 2 11.9 2ZM9.45 3.45A0.85 0.85 0 1 1 9.45 5.15A0.85 0.85 0 1 1 9.45 3.45Z"/><path fill="url(#${uid}-py)" d="M12.1 22C16.6 22 16.3 20.1 16.3 20.1V18H12V17.3H17.9C17.9 17.3 21 17.65 21 12.8C21 7.95 18.3 8.15 18.3 8.15H16.7V10.4C16.7 10.4 16.8 13.1 14.05 13.1H9.8C9.8 13.1 7.3 13.06 7.3 15.55V19.55C7.3 19.55 6.92 22 12.1 22ZM14.55 20.55A0.85 0.85 0 1 1 14.55 18.85A0.85 0.85 0 1 1 14.55 20.55Z"/></svg>`,
    txt: `<svg class="pyide-tab-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.2" d="M5 2.5H14.5L19 7V20.5C19 21.05 18.55 21.5 18 21.5H5C4.45 21.5 4 21.05 4 20.5V3.5C4 2.95 4.45 2.5 5 2.5Z"/><path fill="#E2E8F0" d="M14.5 2.5V6.2C14.5 6.64 14.86 7 15.3 7H19L14.5 2.5Z"/><line x1="7" y1="10" x2="15.8" y2="10" stroke="#94A3B8" stroke-width="1.4" stroke-linecap="round"/><line x1="7" y1="13" x2="16.5" y2="13" stroke="#94A3B8" stroke-width="1.4" stroke-linecap="round"/><line x1="7" y1="16" x2="12.8" y2="16" stroke="#94A3B8" stroke-width="1.4" stroke-linecap="round"/><rect x="6.5" y="17.8" width="11" height="2.4" rx="0.8" fill="#475569"/><text x="12" y="19.6" text-anchor="middle" fill="#FFFFFF" font-size="2.1" font-family="system-ui, sans-serif" font-weight="700">TXT</text></svg>`,
    sidebar: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="11" rx="1.8"/><line x1="5.5" y1="2.5" x2="5.5" y2="13.5"/></svg>`,
    newFile: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 1.8H4A1.5 1.5 0 0 0 2.5 3.3v9.4A1.5 1.5 0 0 0 4 14.2h8a1.5 1.5 0 0 0 1.5-1.5V5.8L9.5 1.8Z"/><path d="M9.5 1.8v4h4"/><path d="M8 7.6v4M6 9.6h4"/></svg>`,
    open: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M1.8 4.2A1.4 1.4 0 0 1 3.2 2.8h2.9l1.3 1.4h5.4a1.4 1.4 0 0 1 1.4 1.4v1.1H3.3L1.8 11.4V4.2Z"/><path d="M3.3 6.7h11.1l-1.4 5.2a1.2 1.2 0 0 1-1.15.9H2.9a1.1 1.1 0 0 1-1.08-1.35L3.3 6.7Z"/></svg>`,
    save: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 3.2A1.2 1.2 0 0 1 3.7 2h7.2l2.6 2.6v8.2a1.2 1.2 0 0 1-1.2 1.2H3.7a1.2 1.2 0 0 1-1.2-1.2V3.2Z"/><path d="M5.2 2v3.6h4.8V2"/><rect x="4.8" y="8.8" width="6.4" height="5.2" rx="0.6"/></svg>`,
    play: `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 2.75a.75.75 0 0 1 1.14-.64l8.2 5.25a.75.75 0 0 1 0 1.28l-8.2 5.25A.75.75 0 0 1 4 13.25V2.75Z"/></svg>`,
    trash: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4h11M6 4V2.5h4V4M4.2 4l.6 9.2a1 1 0 0 0 1 .9h4.4a1 1 0 0 0 1-.9L11.8 4"/></svg>`,
    terminal: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="11" rx="1.8"/><path d="M4.5 6.2 6.8 8l-2.3 1.8M7.8 10.1h3.5"/></svg>`,
    close: `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M2.5 2.5 9.5 9.5M9.5 2.5 2.5 9.5"/></svg>`,
    plus: `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M6 2v8M2 6h8"/></svg>`,
    folder: `<svg viewBox="0 0 16 16" fill="#F4C142" aria-hidden="true"><path d="M1.5 3.8A1.3 1.3 0 0 1 2.8 2.5h3l1.2 1.3h6.2a1.3 1.3 0 0 1 1.3 1.3v7.1a1.3 1.3 0 0 1-1.3 1.3H2.8a1.3 1.3 0 0 1-1.3-1.3V3.8Z"/></svg>`,
    chevron: `<svg class="pyide-tree-chevron" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5"/></svg>`,
    refresh: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.46-3.54L13 6"/><path d="M13 2.8V6H9.8"/></svg>`,
    collapseDown: `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.5 6 8 9.5 4.5"/></svg>`,
    sparkles: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.2 9.4 6l3.8 1.4-3.8 1.4L8 12.6 6.6 8.8 2.8 7.4 6.6 6 8 2.2Z"/><path d="M12.6 2.4v2M11.6 3.4h2"/></svg>`,
    pause: `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3.5" y="2.6" width="3.2" height="10.8" rx="0.8"/><rect x="9.3" y="2.6" width="3.2" height="10.8" rx="0.8"/></svg>`,
    stepBack: `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="2.5" y="2.8" width="1.9" height="10.4" rx="0.6"/><path d="M12.8 3.2a.7.7 0 0 0-1.08-.58L5.4 7.42a.7.7 0 0 0 0 1.16l6.32 4.8a.7.7 0 0 0 1.08-.58V3.2Z"/></svg>`,
    stepFwd: `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="11.6" y="2.8" width="1.9" height="10.4" rx="0.6"/><path d="M3.2 3.2a.7.7 0 0 1 1.08-.58l6.32 4.8a.7.7 0 0 1 0 1.16l-6.32 4.8A.7.7 0 0 1 3.2 12.8V3.2Z"/></svg>`,
  };
}

// ══════════════════════════════════════════════════════════════════
// Pure Single-Pass Python Syntax Tokenizer (NO chained regex!)
// ══════════════════════════════════════════════════════════════════

function highlightStringBody(str, quote, isRaw, isDocstring) {
  const cls = isDocstring ? 'py-tok-docstring' : 'py-tok-string';
  if (isRaw) {
    return span(cls, str);
  }
  let out = '';
  let buf = '';
  let i = 0;
  while (i < str.length) {
    if (str[i] === '\\' && i + 1 < str.length) {
      if (buf) {
        out += span(cls, buf);
        buf = '';
      }
      let end = i + 2;
      const next = str[i + 1];
      if (next === 'x' && i + 3 < str.length) end = i + 4;
      else if (next === 'u' && i + 5 < str.length) end = i + 6;
      else if (next === 'U' && i + 9 < str.length) end = i + 10;
      out += span('py-tok-escape', str.slice(i, end));
      i = end;
    } else {
      buf += str[i++];
    }
  }
  if (buf) out += span(cls, buf);
  return out;
}

function scanBalancedExprEnd(src, startIdx) {
  let i = startIdx;
  let braceDepth = 1;
  let parenDepth = 0;
  let bracketDepth = 0;
  let formatColonIdx = -1;

  while (i < src.length) {
    const ch = src[i];
    if (ch === '"' || ch === "'") {
      const triple = src.slice(i, i + 3) === ch.repeat(3);
      const q = triple ? ch.repeat(3) : ch;
      i += q.length;
      while (i < src.length) {
        if (src[i] === '\\') {
          i += 2;
          continue;
        }
        if (src.slice(i, i + q.length) === q) {
          i += q.length;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === '(') parenDepth++;
    else if (ch === ')' && parenDepth > 0) parenDepth--;
    else if (ch === '[') bracketDepth++;
    else if (ch === ']' && bracketDepth > 0) bracketDepth--;
    else if (ch === '{') braceDepth++;
    else if (ch === '}') {
      braceDepth--;
      if (braceDepth === 0) {
        return { end: i, formatColonIdx };
      }
    } else if (
      ch === ':' &&
      braceDepth === 1 &&
      parenDepth === 0 &&
      bracketDepth === 0 &&
      formatColonIdx === -1
    ) {
      // Avoid confusing dict literal or lambda inside expr (check for := too)
      if (src[i + 1] !== '=' && src[i - 1] !== ':') {
        formatColonIdx = i;
      }
    }
    i++;
  }
  return { end: src.length, formatColonIdx };
}

function highlightFString(fullText, prefixLen, quote, isRaw) {
  const prefix = fullText.slice(0, prefixLen);
  const bodyStart = prefixLen + quote.length;
  const hasClosing =
    fullText.length >= bodyStart + quote.length &&
    fullText.endsWith(quote);
  const bodyEnd = hasClosing ? fullText.length - quote.length : fullText.length;
  const inner = fullText.slice(bodyStart, bodyEnd);

  let out = span('py-tok-string', prefix + quote);
  let buf = '';
  let i = 0;

  const flush = () => {
    if (buf) {
      out += highlightStringBody(buf, quote, isRaw, false);
      buf = '';
    }
  };

  while (i < inner.length) {
    const ch = inner[i];
    if (ch === '{') {
      if (inner[i + 1] === '{') {
        buf += '{{';
        i += 2;
        continue;
      }
      flush();
      const { end, formatColonIdx } = scanBalancedExprEnd(inner, i + 1);
      out += span('py-tok-fbrace', '{');
      if (formatColonIdx !== -1 && formatColonIdx < end) {
        const exprCode = inner.slice(i + 1, formatColonIdx);
        const fmtSpec = inner.slice(formatColonIdx, end);
        out += tokenizePythonCore(exprCode);
        out += span('py-tok-fbrace', fmtSpec);
      } else {
        const exprCode = inner.slice(i + 1, end);
        out += tokenizePythonCore(exprCode);
      }
      if (end < inner.length && inner[end] === '}') {
        out += span('py-tok-fbrace', '}');
        i = end + 1;
      } else {
        i = end;
      }
      continue;
    }
    if (ch === '}' && inner[i + 1] === '}') {
      buf += '}}';
      i += 2;
      continue;
    }
    if (ch === '\\' && !isRaw && i + 1 < inner.length) {
      flush();
      let end = i + 2;
      const next = inner[i + 1];
      if (next === 'x' && i + 3 < inner.length) end = i + 4;
      else if (next === 'u' && i + 5 < inner.length) end = i + 6;
      out += span('py-tok-escape', inner.slice(i, end));
      i = end;
      continue;
    }
    buf += ch;
    i++;
  }
  flush();
  if (hasClosing) out += span('py-tok-string', quote);
  return out;
}

function tryReadStringPrefix(code, idx) {
  const ch1 = code[idx];
  const ch2 = code[idx + 1];
  const ch3 = code[idx + 2];
  const c1 = ch1 ? ch1.toLowerCase() : '';
  const c2 = ch2 ? ch2.toLowerCase() : '';
  const twoChars = c1 + c2;

  if (
    (twoChars === 'rf' || twoChars === 'fr' || twoChars === 'rb' || twoChars === 'br') &&
    (ch3 === '"' || ch3 === "'")
  ) {
    return { prefixLen: 2, isRaw: twoChars.includes('r'), isF: twoChars.includes('f') };
  }
  if ((c1 === 'r' || c1 === 'f' || c1 === 'b' || c1 === 'u') && (ch2 === '"' || ch2 === "'")) {
    return { prefixLen: 1, isRaw: c1 === 'r', isF: c1 === 'f' };
  }
  if (ch1 === '"' || ch1 === "'") {
    return { prefixLen: 0, isRaw: false, isF: false };
  }
  return null;
}

function tokenizePythonCore(code) {
  let out = '';
  let i = 0;
  const n = code.length;
  let atLineStart = true;
  let expectDefName = false;
  let expectClassName = false;
  let afterDot = false;

  while (i < n) {
    const ch = code[i];

    // Newline
    if (ch === '\n') {
      out += '\n';
      atLineStart = true;
      afterDot = false;
      expectDefName = false;
      expectClassName = false;
      i++;
      continue;
    }

    // Horizontal whitespace
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      let j = i;
      while (j < n && (code[j] === ' ' || code[j] === '\t' || code[j] === '\r')) j++;
      out += code.slice(i, j);
      i = j;
      continue;
    }

    // Comment
    if (ch === '#') {
      let j = i;
      while (j < n && code[j] !== '\n') j++;
      out += span('py-tok-comment', code.slice(i, j));
      i = j;
      atLineStart = false;
      continue;
    }

    // Decorator at line start
    if (ch === '@' && atLineStart) {
      let j = i + 1;
      while (j < n && (isIdentPart(code[j]) || code[j] === '.')) j++;
      out += span('py-tok-decorator', code.slice(i, j));
      i = j;
      atLineStart = false;
      afterDot = false;
      continue;
    }

    // Strings (including prefixes and triple quotes)
    const strMeta = tryReadStringPrefix(code, i);
    if (strMeta) {
      const qStart = i + strMeta.prefixLen;
      const qc = code[qStart];
      const isTriple = code.slice(qStart, qStart + 3) === qc.repeat(3);
      const quote = isTriple ? qc.repeat(3) : qc;
      let j = qStart + quote.length;
      while (j < n) {
        if (code[j] === '\\' && j + 1 < n) {
          j += 2;
          continue;
        }
        if (code.slice(j, j + quote.length) === quote) {
          j += quote.length;
          break;
        }
        if (!isTriple && code[j] === '\n') {
          break;
        }
        j++;
      }
      const rawToken = code.slice(i, j);
      if (strMeta.isF) {
        out += highlightFString(rawToken, strMeta.prefixLen, quote, strMeta.isRaw);
      } else {
        const isDoc = isTriple && atLineStart;
        out += highlightStringBody(rawToken, quote, strMeta.isRaw, isDoc);
      }
      i = j;
      atLineStart = false;
      afterDot = false;
      expectDefName = false;
      expectClassName = false;
      continue;
    }

    // Numbers
    if (isDigit(ch) || (ch === '.' && isDigit(code[i + 1]))) {
      let j = i;
      if (code[j] === '0' && j + 1 < n) {
        const p = code[j + 1].toLowerCase();
        if (p === 'x') {
          j += 2;
          while (j < n && (isHexDigit(code[j]) || code[j] === '_')) j++;
        } else if (p === 'b') {
          j += 2;
          while (j < n && (code[j] === '0' || code[j] === '1' || code[j] === '_')) j++;
        } else if (p === 'o') {
          j += 2;
          while (j < n && ((code[j] >= '0' && code[j] <= '7') || code[j] === '_')) j++;
        } else {
          while (j < n && (isDigit(code[j]) || code[j] === '_')) j++;
        }
      } else {
        while (j < n && (isDigit(code[j]) || code[j] === '_')) j++;
      }
      if (code[j] === '.' && code[j + 1] !== '.') {
        j++;
        while (j < n && (isDigit(code[j]) || code[j] === '_')) j++;
      }
      if ((code[j] === 'e' || code[j] === 'E') && j < n) {
        const save = j;
        j++;
        if (code[j] === '+' || code[j] === '-') j++;
        if (isDigit(code[j])) {
          while (j < n && (isDigit(code[j]) || code[j] === '_')) j++;
        } else {
          j = save;
        }
      }
      if (code[j] === 'j' || code[j] === 'J') j++;
      out += span('py-tok-number', code.slice(i, j));
      i = j;
      atLineStart = false;
      afterDot = false;
      expectDefName = false;
      expectClassName = false;
      continue;
    }

    // Identifiers, keywords, def/class names, builtins, calls
    if (isIdentStart(ch)) {
      let j = i + 1;
      while (j < n && isIdentPart(code[j])) j++;
      const word = code.slice(i, j);
      let nextNonSpace = j;
      while (nextNonSpace < n && (code[nextNonSpace] === ' ' || code[nextNonSpace] === '\t')) {
        nextNonSpace++;
      }
      const isCall = code[nextNonSpace] === '(';

      if (expectDefName) {
        out += span('py-tok-defname', word);
        expectDefName = false;
      } else if (expectClassName) {
        out += span('py-tok-classname', word);
        expectClassName = false;
      } else if (afterDot) {
        out += isCall ? span('py-tok-call', word) : escapeHtml(word);
      } else if (CONTROL_KEYWORDS.has(word)) {
        out += span('py-tok-ctrl', word);
      } else if (KEYWORDS.has(word)) {
        out += span('py-tok-keyword', word);
        if (word === 'def') expectDefName = true;
        else if (word === 'class') expectClassName = true;
      } else if (SELF_NAMES.has(word)) {
        out += span('py-tok-self', word);
      } else if (BUILTIN_NAMES.has(word)) {
        out += span('py-tok-builtin', word);
      } else if (isCall) {
        out += span('py-tok-call', word);
      } else {
        out += escapeHtml(word);
      }

      i = j;
      atLineStart = false;
      afterDot = false;
      continue;
    }

    // Multi-character operators
    const tri = code.slice(i, i + 3);
    if (tri === '**=' || tri === '//=' || tri === '<<=' || tri === '>>=' || tri === '...') {
      out += span('py-tok-operator', tri);
      i += 3;
      atLineStart = false;
      afterDot = false;
      continue;
    }
    const duo = code.slice(i, i + 2);
    if (
      duo === '==' || duo === '!=' || duo === '<=' || duo === '>=' ||
      duo === '//' || duo === '**' || duo === '->' || duo === ':=' ||
      duo === '+=' || duo === '-=' || duo === '*=' || duo === '/=' ||
      duo === '%=' || duo === '&=' || duo === '|=' || duo === '^=' ||
      duo === '<<' || duo === '>>'
    ) {
      out += span('py-tok-operator', duo);
      i += 2;
      atLineStart = false;
      afterDot = false;
      continue;
    }

    // Punctuation & single operators
    if ('+-*/%=<>&|^~@!'.includes(ch)) {
      out += span('py-tok-operator', ch);
      afterDot = false;
    } else if (ch === '.') {
      out += span('py-tok-punct', ch);
      afterDot = true;
    } else if ('()[]{}:,;'.includes(ch)) {
      out += span('py-tok-punct', ch);
      afterDot = false;
    } else {
      out += escapeHtml(ch);
      afterDot = false;
    }
    atLineStart = false;
    expectDefName = false;
    expectClassName = false;
    i++;
  }

  return out;
}

export function tokenizePython(code) {
  const normalized = String(code ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  // Trailing newline guarantees empty last line matches textarea height & scrolling
  return `${tokenizePythonCore(normalized)}\n`;
}

function splitHighlightedHtmlIntoLines(html) {
  const rawLines = String(html || '').replace(/\n$/, '').split('\n');
  const openTags = [];
  const out = [];
  const tagRe = /<\/?span\b[^>]*>/g;
  for (const raw of rawLines) {
    const prefix = openTags.join('');
    let m;
    tagRe.lastIndex = 0;
    while ((m = tagRe.exec(raw)) !== null) {
      if (m[0].startsWith('</')) {
        openTags.pop();
      } else {
        openTags.push(m[0]);
      }
    }
    const suffix = openTags.slice().reverse().map(() => '</span>').join('');
    out.push(`${prefix}${raw}${suffix}`);
  }
  return out;
}

// ══════════════════════════════════════════════════════════════════
// Zero-eval Mini Python Interpreter (Lexer -> AST Parser -> Evaluator)
// ══════════════════════════════════════════════════════════════════

class PyError extends Error {
  constructor(type, message, line = 0) {
    super(message);
    this.pyTypeName = type;
    this.line = line;
  }
}

class ReturnSignal {
  constructor(value) {
    this.value = value;
  }
}

class BreakSignal {}
class ContinueSignal {}

function makeTuple(items) {
  return { __pyType: 'tuple', items: Array.from(items) };
}

function makeSet(iterable = []) {
  const entries = new Map();
  const s = { __pyType: 'set', map: entries };
  for (const v of iterable) {
    entries.set(dictKeyOf(v), v);
  }
  return s;
}

function makeDict(pairs = []) {
  const map = new Map();
  const d = { __pyType: 'dict', map };
  for (const [k, v] of pairs) {
    map.set(dictKeyOf(k), { key: k, value: v });
  }
  return d;
}

function isTuple(v) { return v && typeof v === 'object' && v.__pyType === 'tuple'; }
function isDict(v) { return v && typeof v === 'object' && v.__pyType === 'dict'; }
function isSet(v) { return v && typeof v === 'object' && v.__pyType === 'set'; }
function isFunc(v) { return v && typeof v === 'object' && v.__pyType === 'func'; }
function isClass(v) { return v && typeof v === 'object' && v.__pyType === 'class'; }
function isInstance(v) { return v && typeof v === 'object' && v.__pyType === 'instance'; }
function isModule(v) { return v && typeof v === 'object' && v.__pyType === 'module'; }
function isRange(v) { return v && typeof v === 'object' && v.__pyType === 'range'; }
function isBoundMethod(v) { return v && typeof v === 'object' && v.__pyType === 'bound'; }

function dictKeyOf(val, line = 0) {
  if (val === null) return 'none';
  if (typeof val === 'boolean') return `num:${val ? 1 : 0}`;
  if (typeof val === 'number') return `num:${Object.is(val, -0) ? 0 : val}`;
  if (typeof val === 'string') return `str:${val}`;
  if (isTuple(val)) {
    return `tup:(${val.items.map((x) => dictKeyOf(x, line)).join('\x00')})`;
  }
  if (isFunc(val) || isClass(val)) {
    return `obj:${val.__id || val.name}`;
  }
  throw new PyError('TypeError', `不可哈希的类型: '${pyTypeName(val)}'`, line);
}

function isPyFile(val) {
  return Boolean(val && typeof val === 'object' && val.__pyType === 'file');
}

function pyTypeName(val) {
  if (val === null) return 'NoneType';
  if (typeof val === 'boolean') return 'bool';
  if (typeof val === 'number') return Number.isInteger(val) ? 'int' : 'float';
  if (typeof val === 'string') return 'str';
  if (Array.isArray(val)) return 'list';
  if (isTuple(val)) return 'tuple';
  if (isDict(val)) return 'dict';
  if (isSet(val)) return 'set';
  if (isRange(val)) return 'range';
  if (isPyFile(val)) return 'TextIOWrapper';
  if (isFunc(val) || isBoundMethod(val)) return 'function';
  if (isClass(val)) return 'type';
  if (isInstance(val)) return val.cls.name;
  if (isModule(val)) return 'module';
  return typeof val;
}

function pyBool(val) {
  if (val === null || val === false) return false;
  if (val === true) return true;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') return val.length > 0;
  if (Array.isArray(val)) return val.length > 0;
  if (isTuple(val)) return val.items.length > 0;
  if (isDict(val)) return val.map.size > 0;
  if (isSet(val)) return val.map.size > 0;
  if (isRange(val)) return rangeLen(val) > 0;
  return true;
}

function rangeLen(r) {
  if (r.step > 0) return r.start >= r.stop ? 0 : Math.ceil((r.stop - r.start) / r.step);
  return r.start <= r.stop ? 0 : Math.ceil((r.start - r.stop) / -r.step);
}

function toIterable(val, line = 0) {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') return Array.from(val);
  if (isTuple(val)) return val.items;
  if (isDict(val)) return Array.from(val.map.values(), (e) => e.key);
  if (isSet(val)) return Array.from(val.map.values());
  if (isPyFile(val)) {
    if (val.closed) throw new PyError('ValueError', 'I/O operation on closed file.', line);
    if (!val.readable) throw new PyError('UnsupportedOperation', '文件当前模式不支持读取', line);
    const lines = [];
    while (val.pos < val.content.length) {
      const idx = val.content.indexOf('\n', val.pos);
      if (idx === -1) {
        lines.push(val.content.slice(val.pos));
        val.pos = val.content.length;
      } else {
        lines.push(val.content.slice(val.pos, idx + 1));
        val.pos = idx + 1;
      }
    }
    return lines;
  }
  if (isRange(val)) {
    const out = [];
    const count = rangeLen(val);
    if (count > 100000) {
      throw new PyError('MemoryError', 'range 迭代规模超出演示沙箱限制', line);
    }
    if (val.step > 0) {
      for (let x = val.start; x < val.stop; x += val.step) out.push(x);
    } else {
      for (let x = val.start; x > val.stop; x += val.step) out.push(x);
    }
    return out;
  }
  throw new PyError('TypeError', `'${pyTypeName(val)}' 对象不可迭代`, line);
}

function pyEq(a, b) {
  if (a === b) return true;
  if (a === null || b === null) return false;
  if ((typeof a === 'boolean' || typeof a === 'number') && (typeof b === 'boolean' || typeof b === 'number')) {
    return Number(a) === Number(b);
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, idx) => pyEq(v, b[idx]));
  }
  if (isTuple(a) && isTuple(b)) {
    return a.items.length === b.items.length && a.items.every((v, idx) => pyEq(v, b.items[idx]));
  }
  if (isDict(a) && isDict(b)) {
    if (a.map.size !== b.map.size) return false;
    for (const [k, entry] of a.map.entries()) {
      if (!b.map.has(k) || !pyEq(entry.value, b.map.get(k).value)) return false;
    }
    return true;
  }
  if (isSet(a) && isSet(b)) {
    if (a.map.size !== b.map.size) return false;
    for (const k of a.map.keys()) {
      if (!b.map.has(k)) return false;
    }
    return true;
  }
  return false;
}

function pyCompare(a, b, line = 0) {
  if ((typeof a === 'number' || typeof a === 'boolean') && (typeof b === 'number' || typeof b === 'boolean')) {
    const x = Number(a);
    const y = Number(b);
    return x < y ? -1 : x > y ? 1 : 0;
  }
  if (typeof a === 'string' && typeof b === 'string') {
    return a < b ? -1 : a > b ? 1 : 0;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    const len = Math.min(a.length, b.length);
    for (let i = 0; i < len; i++) {
      const c = pyCompare(a[i], b[i], line);
      if (c !== 0) return c;
    }
    return a.length < b.length ? -1 : a.length > b.length ? 1 : 0;
  }
  if (isTuple(a) && isTuple(b)) {
    const len = Math.min(a.items.length, b.items.length);
    for (let i = 0; i < len; i++) {
      const c = pyCompare(a.items[i], b.items[i], line);
      if (c !== 0) return c;
    }
    return a.items.length < b.items.length ? -1 : a.items.length > b.items.length ? 1 : 0;
  }
  throw new PyError('TypeError', `不支持在 '${pyTypeName(a)}' 与 '${pyTypeName(b)}' 之间进行大小比较`, line);
}

function pyContains(container, item, line = 0) {
  if (typeof container === 'string') {
    if (typeof item !== 'string') {
      throw new PyError('TypeError', `'in <string>' 左侧需要字符串`, line);
    }
    return container.includes(item);
  }
  if (isDict(container)) {
    try {
      return container.map.has(dictKeyOf(item, line));
    } catch {
      return false;
    }
  }
  if (isSet(container)) {
    try {
      return container.map.has(dictKeyOf(item, line));
    } catch {
      return false;
    }
  }
  if (isRange(container)) {
    if (typeof item !== 'number' && typeof item !== 'boolean') return false;
    const n = Number(item);
    if (!Number.isInteger(n)) return false;
    if (container.step > 0) {
      return n >= container.start && n < container.stop && (n - container.start) % container.step === 0;
    }
    return n <= container.start && n > container.stop && (container.start - n) % -container.step === 0;
  }
  const items = toIterable(container, line);
  return items.some((x) => pyEq(x, item));
}

function pyRepr(val) {
  if (val === null) return 'None';
  if (val === true) return 'True';
  if (val === false) return 'False';
  if (typeof val === 'number') {
    if (Number.isNaN(val)) return 'nan';
    if (!Number.isFinite(val)) return val > 0 ? 'inf' : '-inf';
    return String(val);
  }
  if (typeof val === 'string') {
    const escaped = val
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/\r/g, '\\r')
      .replace(/\t/g, '\\t');
    if (val.includes("'") && !val.includes('"')) return `"${escaped}"`;
    return `'${escaped.replace(/'/g, "\\'")}'`;
  }
  if (Array.isArray(val)) return `[${val.map(pyRepr).join(', ')}]`;
  if (isTuple(val)) {
    if (val.items.length === 1) return `(${pyRepr(val.items[0])},)`;
    return `(${val.items.map(pyRepr).join(', ')})`;
  }
  if (isDict(val)) {
    const parts = Array.from(val.map.values(), (e) => `${pyRepr(e.key)}: ${pyRepr(e.value)}`);
    return `{${parts.join(', ')}}`;
  }
  if (isSet(val)) {
    if (val.map.size === 0) return 'set()';
    return `{${Array.from(val.map.values(), pyRepr).join(', ')}}`;
  }
  if (isPyFile(val)) {
    return `<_io.TextIOWrapper name='${val.name}' mode='${val.mode}' encoding='${val.encoding}'>`;
  }
  if (isRange(val)) {
    return val.step === 1
      ? `range(${val.start}, ${val.stop})`
      : `range(${val.start}, ${val.stop}, ${val.step})`;
  }
  if (isFunc(val)) return `<function ${val.name}>`;
  if (isClass(val)) return `<class '${val.name}'>`;
  if (isModule(val)) return `<module '${val.name}'>`;
  if (isInstance(val)) return `<${val.cls.name} object>`;
  return String(val);
}

function pyStr(val, callMethod = null) {
  if (typeof val === 'string') return val;
  if (isInstance(val) && callMethod) {
    const strFn = val.cls.methods.get('__str__') || val.cls.methods.get('__repr__');
    if (strFn) return String(callMethod(strFn, [val], {}));
  }
  return pyRepr(val);
}

function addGrouping(intStr, sep) {
  return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

function pyFormatValue(val, spec, callMethod = null) {
  if (!spec) return pyStr(val, callMethod);
  const m = spec.match(/^(?:([^<>=^])?([<>=^]))?([+\- ])?(#)?(0)?(\d+)?([,_])?(?:\.(\d+))?([bcdeEfFgGnosxX%])?$/);
  if (!m) return pyStr(val, callMethod);

  let [, fill, align, sign, alt, zeroPad, widthStr, groupSep, precStr, type] = m;
  const width = widthStr ? parseInt(widthStr, 10) : 0;
  const prec = precStr !== undefined ? parseInt(precStr, 10) : undefined;
  const isNum = typeof val === 'number' || typeof val === 'boolean';
  let result = '';
  let signPrefix = '';

  if (type === 's' || (!type && !isNum)) {
    result = pyStr(val, callMethod);
    if (prec !== undefined) result = result.slice(0, prec);
    align = align || '<';
  } else if (isNum) {
    let num = Number(val);
    if (num < 0) {
      signPrefix = '-';
      num = -num;
    } else if (sign === '+') {
      signPrefix = '+';
    } else if (sign === ' ') {
      signPrefix = ' ';
    }

    const effType = type || (Number.isInteger(val) && typeof val === 'number' ? 'd' : typeof val === 'boolean' ? 's' : 'g');

    if (effType === 's') {
      result = pyStr(val, callMethod);
      signPrefix = '';
      align = align || '<';
    } else if (effType === 'd' || effType === 'n') {
      let raw = Math.trunc(num).toString(10);
      if (groupSep) raw = addGrouping(raw, groupSep);
      result = raw;
      align = align || (zeroPad ? '=' : '>');
    } else if (effType === 'f' || effType === 'F') {
      const p = prec !== undefined ? prec : 6;
      const fixed = num.toFixed(p);
      const [intPart, decPart] = fixed.split('.');
      const gInt = groupSep ? addGrouping(intPart, groupSep) : intPart;
      result = decPart !== undefined ? `${gInt}.${decPart}` : gInt;
      if (effType === 'F') result = result.toUpperCase();
      align = align || (zeroPad ? '=' : '>');
    } else if (effType === '%') {
      const p = prec !== undefined ? prec : 6;
      const fixed = (num * 100).toFixed(p);
      const [intPart, decPart] = fixed.split('.');
      const gInt = groupSep ? addGrouping(intPart, groupSep) : intPart;
      result = `${decPart !== undefined ? `${gInt}.${decPart}` : gInt}%`;
      align = align || (zeroPad ? '=' : '>');
    } else if (effType === 'e' || effType === 'E') {
      const p = prec !== undefined ? prec : 6;
      result = num.toExponential(p);
      if (effType === 'E') result = result.toUpperCase();
      align = align || (zeroPad ? '=' : '>');
    } else if (effType === 'g' || effType === 'G') {
      if (prec !== undefined) {
        result = num.toPrecision(Math.max(1, prec));
      } else {
        result = String(num);
      }
      if (effType === 'G') result = result.toUpperCase();
      align = align || '>';
    } else if (effType === 'x' || effType === 'X') {
      let raw = Math.trunc(num).toString(16);
      if (effType === 'X') raw = raw.toUpperCase();
      if (alt) signPrefix += effType === 'X' ? '0X' : '0x';
      result = raw;
      align = align || (zeroPad ? '=' : '>');
    } else if (effType === 'o') {
      let raw = Math.trunc(num).toString(8);
      if (alt) signPrefix += '0o';
      result = raw;
      align = align || (zeroPad ? '=' : '>');
    } else if (effType === 'b') {
      let raw = Math.trunc(num).toString(2);
      if (alt) signPrefix += '0b';
      result = raw;
      align = align || (zeroPad ? '=' : '>');
    } else if (effType === 'c') {
      result = String.fromCodePoint(Math.trunc(num));
      signPrefix = '';
      align = align || '<';
    }
  } else {
    result = pyStr(val, callMethod);
    align = align || '<';
  }

  fill = fill || (zeroPad && !align ? '0' : zeroPad && align === '=' ? '0' : ' ');
  const full = signPrefix + result;
  if (width > full.length) {
    const padCount = width - full.length;
    if (align === '>') return fill.repeat(padCount) + full;
    if (align === '=') return signPrefix + fill.repeat(padCount) + result;
    if (align === '^') {
      const left = Math.floor(padCount / 2);
      return fill.repeat(left) + full + fill.repeat(padCount - left);
    }
    return full + fill.repeat(padCount);
  }
  return full;
}

// ── Stage 1: Lexer ───────────────────────────────────────────────

function decodeEscapes(raw) {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '\\' && i + 1 < raw.length) {
      const next = raw[i + 1];
      if (next === 'n') { out += '\n'; i++; }
      else if (next === 't') { out += '\t'; i++; }
      else if (next === 'r') { out += '\r'; i++; }
      else if (next === '\\') { out += '\\'; i++; }
      else if (next === "'") { out += "'"; i++; }
      else if (next === '"') { out += '"'; i++; }
      else if (next === '0') { out += '\0'; i++; }
      else if (next === '\n') { i++; }
      else if (next === 'x' && i + 3 < raw.length) {
        const hex = raw.slice(i + 2, i + 4);
        if (/^[0-9a-fA-F]{2}$/.test(hex)) {
          out += String.fromCharCode(parseInt(hex, 16));
          i += 3;
        } else out += raw[i];
      } else if (next === 'u' && i + 5 < raw.length) {
        const hex = raw.slice(i + 2, i + 6);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) {
          out += String.fromCharCode(parseInt(hex, 16));
          i += 5;
        } else out += raw[i];
      } else {
        out += '\\' + next;
        i++;
      }
    } else {
      out += raw[i];
    }
  }
  return out;
}

function parseFStringParts(inner, isRaw, line) {
  const parts = [];
  let buf = '';
  let i = 0;

  const pushBuf = () => {
    if (buf) {
      parts.push({ kind: 'str', value: isRaw ? buf : decodeEscapes(buf) });
      buf = '';
    }
  };

  while (i < inner.length) {
    const ch = inner[i];
    if (ch === '{') {
      if (inner[i + 1] === '{') {
        buf += '{';
        i += 2;
        continue;
      }
      pushBuf();
      const { end, formatColonIdx } = scanBalancedExprEnd(inner, i + 1);
      if (end >= inner.length) {
        throw new PyError('SyntaxError', 'f-string 缺少闭合花括号 }', line);
      }
      let exprText = '';
      let spec = '';
      if (formatColonIdx !== -1 && formatColonIdx < end) {
        exprText = inner.slice(i + 1, formatColonIdx);
        spec = inner.slice(formatColonIdx + 1, end);
      } else {
        exprText = inner.slice(i + 1, end);
      }
      let conv = null;
      let debugLabel = null;
      // Handle Python 3.8+ f"{x=}"
      const trimmedExpr = exprText.trimEnd();
      if (
        trimmedExpr.endsWith('=') &&
        !trimmedExpr.endsWith('==') &&
        !trimmedExpr.endsWith('!=') &&
        !trimmedExpr.endsWith('<=') &&
        !trimmedExpr.endsWith('>=') &&
        !trimmedExpr.endsWith(':=')
      ) {
        debugLabel = exprText.slice(0, exprText.lastIndexOf('=') + 1);
        exprText = trimmedExpr.slice(0, -1).trim();
      }
      // Handle !r / !s / !a conversion suffix
      const convMatch = exprText.match(/^([\s\S]+?)!([rsa])\s*$/);
      if (convMatch) {
        exprText = convMatch[1];
        conv = convMatch[2];
      }
      parts.push({ kind: 'expr', expr: exprText.trim(), conv, spec, debugLabel });
      i = end + 1;
      continue;
    }
    if (ch === '}' && inner[i + 1] === '}') {
      buf += '}';
      i += 2;
      continue;
    }
    buf += ch;
    i++;
  }
  pushBuf();
  return parts;
}

const PY_KW_LEX = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break',
  'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally',
  'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal',
  'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield',
]);

function lexPython(source) {
  const src = String(source).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const tokens = [];
  const indentStack = [0];
  let i = 0;
  let line = 1;
  let parenDepth = 0;
  let atLineStart = true;

  const n = src.length;

  while (i < n) {
    if (atLineStart && parenDepth === 0) {
      let col = 0;
      let j = i;
      while (j < n) {
        if (src[j] === ' ') { col += 1; j++; }
        else if (src[j] === '\t') { col += 4 - (col % 4); j++; }
        else break;
      }
      if (j < n && src[j] === '\n') {
        i = j + 1;
        line++;
        continue;
      }
      if (j < n && src[j] === '#') {
        while (j < n && src[j] !== '\n') j++;
        if (src[j] === '\n') { j++; line++; }
        i = j;
        continue;
      }
      if (j >= n) {
        i = j;
        break;
      }
      const prevIndent = indentStack[indentStack.length - 1];
      if (col > prevIndent) {
        indentStack.push(col);
        tokens.push({ type: 'INDENT', value: col, line });
      } else if (col < prevIndent) {
        while (indentStack.length > 1 && col < indentStack[indentStack.length - 1]) {
          indentStack.pop();
          tokens.push({ type: 'DEDENT', value: col, line });
        }
        if (col !== indentStack[indentStack.length - 1]) {
          throw new PyError('IndentationError', '缩进层级不匹配', line);
        }
      }
      i = j;
      atLineStart = false;
    }

    const ch = src[i];

    // Skip spaces inside lines
    if (ch === ' ' || ch === '\t') {
      i++;
      continue;
    }

    // Explicit line continuation
    if (ch === '\\' && src[i + 1] === '\n') {
      i += 2;
      line++;
      continue;
    }

    // Comment
    if (ch === '#') {
      while (i < n && src[i] !== '\n') i++;
      continue;
    }

    // Newline
    if (ch === '\n') {
      if (parenDepth === 0 && tokens.length > 0 && tokens[tokens.length - 1].type !== 'NEWLINE') {
        tokens.push({ type: 'NEWLINE', value: '\n', line });
      }
      line++;
      i++;
      atLineStart = true;
      continue;
    }

    // String / FString
    const strMeta = tryReadStringPrefix(src, i);
    if (strMeta) {
      const startLine = line;
      const qStart = i + strMeta.prefixLen;
      const qc = src[qStart];
      const isTriple = src.slice(qStart, qStart + 3) === qc.repeat(3);
      const quote = isTriple ? qc.repeat(3) : qc;
      let j = qStart + quote.length;
      let closed = false;
      while (j < n) {
        if (src[j] === '\\' && j + 1 < n) {
          if (src[j + 1] === '\n') line++;
          j += 2;
          continue;
        }
        if (src.slice(j, j + quote.length) === quote) {
          closed = true;
          break;
        }
        if (src[j] === '\n') {
          if (!isTriple) break;
          line++;
        }
        j++;
      }
      if (!closed) {
        throw new PyError('SyntaxError', '字符串字面量未闭合', startLine);
      }
      const inner = src.slice(qStart + quote.length, j);
      i = j + quote.length;
      if (strMeta.isF) {
        tokens.push({
          type: 'FSTRING',
          value: parseFStringParts(inner, strMeta.isRaw, startLine),
          line: startLine,
        });
      } else {
        tokens.push({
          type: 'STRING',
          value: strMeta.isRaw ? inner : decodeEscapes(inner),
          line: startLine,
        });
      }
      continue;
    }

    // Number
    if (isDigit(ch) || (ch === '.' && isDigit(src[i + 1]))) {
      let j = i;
      let numVal = 0;
      if (src[j] === '0' && j + 1 < n && 'xXbBoO'.includes(src[j + 1])) {
        const prefix = src[j + 1].toLowerCase();
        j += 2;
        while (j < n && (isHexDigit(src[j]) || src[j] === '_')) j++;
        const digits = src.slice(i + 2, j).replace(/_/g, '');
        numVal = parseInt(digits, prefix === 'x' ? 16 : prefix === 'b' ? 2 : 8);
      } else {
        let isFloat = false;
        while (j < n && (isDigit(src[j]) || src[j] === '_')) j++;
        if (src[j] === '.' && src[j + 1] !== '.') {
          isFloat = true;
          j++;
          while (j < n && (isDigit(src[j]) || src[j] === '_')) j++;
        }
        if ((src[j] === 'e' || src[j] === 'E') && j < n) {
          isFloat = true;
          j++;
          if (src[j] === '+' || src[j] === '-') j++;
          while (j < n && (isDigit(src[j]) || src[j] === '_')) j++;
        }
        const cleaned = src.slice(i, j).replace(/_/g, '');
        numVal = isFloat ? parseFloat(cleaned) : parseInt(cleaned, 10);
      }
      tokens.push({ type: 'NUMBER', value: numVal, line });
      i = j;
      continue;
    }

    // Identifier / Keyword
    if (isIdentStart(ch)) {
      let j = i + 1;
      while (j < n && isIdentPart(src[j])) j++;
      const word = src.slice(i, j);
      tokens.push({
        type: PY_KW_LEX.has(word) ? 'KW' : 'NAME',
        value: word,
        line,
      });
      i = j;
      continue;
    }

    // Multi-char operators
    const tri = src.slice(i, i + 3);
    if (tri === '**=' || tri === '//=' || tri === '<<=' || tri === '>>=' || tri === '...') {
      tokens.push({ type: 'OP', value: tri, line });
      i += 3;
      continue;
    }
    const duo = src.slice(i, i + 2);
    if (
      duo === '==' || duo === '!=' || duo === '<=' || duo === '>=' ||
      duo === '//' || duo === '**' || duo === '->' || duo === ':=' ||
      duo === '+=' || duo === '-=' || duo === '*=' || duo === '/=' ||
      duo === '%=' || duo === '&=' || duo === '|=' || duo === '^=' ||
      duo === '<<' || duo === '>>'
    ) {
      tokens.push({ type: 'OP', value: duo, line });
      i += 2;
      continue;
    }

    if ('([{'.includes(ch)) parenDepth++;
    else if (')]}'.includes(ch) && parenDepth > 0) parenDepth--;

    tokens.push({ type: 'OP', value: ch, line });
    i++;
  }

  if (tokens.length > 0 && tokens[tokens.length - 1].type !== 'NEWLINE') {
    tokens.push({ type: 'NEWLINE', value: '\n', line });
  }
  while (indentStack.length > 1) {
    indentStack.pop();
    tokens.push({ type: 'DEDENT', value: 0, line });
  }
  tokens.push({ type: 'EOF', value: null, line });
  return tokens;
}

// ── Stage 2: Recursive-Descent Parser ────────────────────────────

function parsePython(tokens) {
  let pos = 0;
  const peek = (offset = 0) => tokens[pos + offset] || tokens[tokens.length - 1];
  const advance = () => tokens[pos++];
  const match = (type, value = undefined) => {
    const t = peek();
    if (t.type === type && (value === undefined || t.value === value)) {
      pos++;
      return t;
    }
    return null;
  };
  const expect = (type, value = undefined, msg = null) => {
    const t = peek();
    if (t.type === type && (value === undefined || t.value === value)) {
      pos++;
      return t;
    }
    throw new PyError(
      'SyntaxError',
      msg || `预期 '${value ?? type}'，但遇到 '${t.value ?? t.type}'`,
      t.line
    );
  };
  const skipNewlines = () => {
    while (peek().type === 'NEWLINE') pos++;
  };

  function parseProgram() {
    const body = [];
    skipNewlines();
    while (peek().type !== 'EOF') {
      body.push(...parseStatement());
      skipNewlines();
    }
    return { type: 'Module', body };
  }

  function parseSuite() {
    const startLine = peek().line;
    if (match('NEWLINE')) {
      skipNewlines();
      expect('INDENT', undefined, '预期缩进代码块');
      const body = [];
      skipNewlines();
      while (peek().type !== 'DEDENT' && peek().type !== 'EOF') {
        body.push(...parseStatement());
        skipNewlines();
      }
      if (peek().type === 'DEDENT') pos++;
      return body;
    }
    // Single-line suite (e.g. `if x: return 1`)
    return parseSimpleStatements(startLine);
  }

  function parseStatement() {
    skipNewlines();
    const t = peek();
    if (t.type === 'OP' && t.value === '@') {
      const decorators = [];
      while (peek().type === 'OP' && peek().value === '@') {
        const dLine = advance().line;
        decorators.push(parseExpr());
        expect('NEWLINE', undefined, `第 ${dLine} 行装饰器后需要换行`);
        skipNewlines();
      }
      if (match('KW', 'async')) {
        return [parseFuncDef(decorators, t.line)];
      }
      if (peek().type === 'KW' && peek().value === 'def') {
        return [parseFuncDef(decorators, t.line)];
      }
      if (peek().type === 'KW' && peek().value === 'class') {
        return [parseClassDef(decorators, t.line)];
      }
      throw new PyError('SyntaxError', '装饰器只能用于函数或类定义之前', t.line);
    }
    if (t.type === 'KW') {
      if (t.value === 'async' && peek(1).type === 'KW' && peek(1).value === 'def') {
        advance();
        return [parseFuncDef([], t.line)];
      }
      if (t.value === 'def') return [parseFuncDef([], t.line)];
      if (t.value === 'class') return [parseClassDef([], t.line)];
      if (t.value === 'if') return [parseIf()];
      if (t.value === 'for') return [parseFor()];
      if (t.value === 'while') return [parseWhile()];
      if (t.value === 'try') return [parseTry()];
      if (t.value === 'with') return [parseWith()];
    }
    return parseSimpleStatements(t.line);
  }

  function parseSimpleStatements() {
    const stmts = [];
    while (true) {
      stmts.push(parseSmallStmt());
      if (match('OP', ';')) {
        if (peek().type === 'NEWLINE' || peek().type === 'EOF') break;
        continue;
      }
      break;
    }
    if (peek().type === 'NEWLINE') pos++;
    return stmts;
  }

  function parseSmallStmt() {
    const t = peek();
    if (t.type === 'KW') {
      if (t.value === 'pass') { advance(); return { type: 'Pass', line: t.line }; }
      if (t.value === 'break') { advance(); return { type: 'Break', line: t.line }; }
      if (t.value === 'continue') { advance(); return { type: 'Continue', line: t.line }; }
      if (t.value === 'return') {
        advance();
        if (peek().type === 'NEWLINE' || peek().type === 'OP' && peek().value === ';' || peek().type === 'EOF') {
          return { type: 'Return', value: null, line: t.line };
        }
        return { type: 'Return', value: parseExprOrTuple(), line: t.line };
      }
      if (t.value === 'raise') {
        advance();
        if (peek().type === 'NEWLINE' || (peek().type === 'OP' && peek().value === ';')) {
          return { type: 'Raise', exc: null, line: t.line };
        }
        const exc = parseExpr();
        return { type: 'Raise', exc, line: t.line };
      }
      if (t.value === 'assert') {
        advance();
        const test = parseExpr();
        const msg = match('OP', ',') ? parseExpr() : null;
        return { type: 'Assert', test, msg, line: t.line };
      }
      if (t.value === 'del') {
        advance();
        const targets = [parseExpr()];
        while (match('OP', ',')) {
          if (peek().type === 'NEWLINE' || peek().type === 'EOF') break;
          targets.push(parseExpr());
        }
        return { type: 'Del', targets, line: t.line };
      }
      if (t.value === 'global' || t.value === 'nonlocal') {
        const kind = advance().value;
        const names = [expect('NAME').value];
        while (match('OP', ',')) names.push(expect('NAME').value);
        return { type: kind === 'global' ? 'Global' : 'Nonlocal', names, line: t.line };
      }
      if (t.value === 'import') {
        advance();
        const items = [];
        do {
          let modName = expect('NAME').value;
          while (match('OP', '.')) modName += '.' + expect('NAME').value;
          const alias = match('KW', 'as') ? expect('NAME').value : null;
          items.push({ module: modName, alias });
        } while (match('OP', ','));
        return { type: 'Import', items, line: t.line };
      }
      if (t.value === 'from') {
        advance();
        while (match('OP', '.')) { /* ignore relative dots in sandbox */ }
        let modName = expect('NAME').value;
        while (match('OP', '.')) modName += '.' + expect('NAME').value;
        expect('KW', 'import');
        const hasParen = !!match('OP', '(');
        const items = [];
        if (match('OP', '*')) {
          items.push({ name: '*', alias: null });
        } else {
          do {
            if (hasParen && peek().type === 'OP' && peek().value === ')') break;
            const name = expect('NAME').value;
            const alias = match('KW', 'as') ? expect('NAME').value : null;
            items.push({ name, alias });
          } while (match('OP', ','));
        }
        if (hasParen) expect('OP', ')');
        return { type: 'ImportFrom', module: modName, items, line: t.line };
      }
    }

    // Expression / Assignment / Augmented Assignment / Annotated Assignment
    const lhs = parseExprOrTuple();
    const next = peek();

    if (next.type === 'OP' && next.value === '=') {
      const targets = [lhs];
      while (match('OP', '=')) {
        targets.push(parseExprOrTuple());
      }
      const value = targets.pop();
      return { type: 'Assign', targets, value, line: t.line };
    }

    if (
      next.type === 'OP' &&
      ['+=', '-=', '*=', '/=', '//=', '%=', '**=', '&=', '|=', '^=', '<<=', '>>='].includes(next.value)
    ) {
      const op = advance().value.slice(0, -1);
      const value = parseExprOrTuple();
      return { type: 'AugAssign', target: lhs, op, value, line: t.line };
    }

    // Annotated assignment: `x: int = 5` or `x: int`
    if (next.type === 'OP' && next.value === ':') {
      advance();
      parseExpr(); // skip annotation expression cleanly
      if (match('OP', '=')) {
        const value = parseExprOrTuple();
        return { type: 'Assign', targets: [lhs], value, line: t.line };
      }
      return { type: 'Pass', line: t.line };
    }

    return { type: 'ExprStmt', expr: lhs, line: t.line };
  }

  function skipTypeAnnotation() {
    let depth = 0;
    while (peek().type !== 'EOF') {
      const t = peek();
      if (t.type === 'OP' && '([{'.includes(t.value)) depth++;
      else if (t.type === 'OP' && ')]}'.includes(t.value)) {
        if (depth === 0) break;
        depth--;
      } else if (depth === 0 && t.type === 'OP' && (t.value === ',' || t.value === '=')) {
        break;
      }
      pos++;
    }
  }

  function parseParams() {
    const params = [];
    while (!(peek().type === 'OP' && peek().value === ')') && peek().type !== 'EOF') {
      let kind = 'normal';
      if (match('OP', '**')) kind = 'kwargs';
      else if (match('OP', '*')) {
        if (peek().type === 'OP' && (peek().value === ',' || peek().value === ')')) {
          match('OP', ',');
          continue;
        }
        kind = 'args';
      }
      if (peek().type === 'OP' && peek().value === '/') {
        advance();
        match('OP', ',');
        continue;
      }
      const name = expect('NAME').value;
      if (match('OP', ':')) skipTypeAnnotation();
      const defaultExpr = match('OP', '=') ? parseExpr() : null;
      params.push({ name, kind, defaultExpr });
      if (!match('OP', ',')) break;
    }
    return params;
  }

  function parseFuncDef(decorators, startLine) {
    expect('KW', 'def');
    const name = expect('NAME').value;
    expect('OP', '(');
    const params = parseParams();
    expect('OP', ')');
    if (match('OP', '->')) {
      while (!(peek().type === 'OP' && peek().value === ':') && peek().type !== 'EOF') {
        pos++;
      }
    }
    expect('OP', ':');
    const body = parseSuite();
    return { type: 'FunctionDef', name, params, body, decorators, line: startLine };
  }

  function parseClassDef(decorators, startLine) {
    expect('KW', 'class');
    const name = expect('NAME').value;
    const bases = [];
    if (match('OP', '(')) {
      while (!(peek().type === 'OP' && peek().value === ')') && peek().type !== 'EOF') {
        bases.push(parseExpr());
        if (!match('OP', ',')) break;
      }
      expect('OP', ')');
    }
    expect('OP', ':');
    const body = parseSuite();
    return { type: 'ClassDef', name, bases, body, decorators, line: startLine };
  }

  function parseIf() {
    const line = expect('KW', 'if').line;
    const test = parseExpr();
    expect('OP', ':');
    const body = parseSuite();
    const elifs = [];
    let elseBody = [];
    skipNewlines();
    while (match('KW', 'elif')) {
      const eTest = parseExpr();
      expect('OP', ':');
      elifs.push({ test: eTest, body: parseSuite() });
      skipNewlines();
    }
    if (match('KW', 'else')) {
      expect('OP', ':');
      elseBody = parseSuite();
    }
    return { type: 'If', test, body, elifs, elseBody, line };
  }

  function parseFor() {
    const line = expect('KW', 'for').line;
    const target = parseTargetList();
    expect('KW', 'in');
    const iter = parseExprOrTuple();
    expect('OP', ':');
    const body = parseSuite();
    let elseBody = [];
    skipNewlines();
    if (match('KW', 'else')) {
      expect('OP', ':');
      elseBody = parseSuite();
    }
    return { type: 'For', target, iter, body, elseBody, line };
  }

  function parseWhile() {
    const line = expect('KW', 'while').line;
    const test = parseExpr();
    expect('OP', ':');
    const body = parseSuite();
    let elseBody = [];
    skipNewlines();
    if (match('KW', 'else')) {
      expect('OP', ':');
      elseBody = parseSuite();
    }
    return { type: 'While', test, body, elseBody, line };
  }

  function parseTry() {
    const line = expect('KW', 'try').line;
    expect('OP', ':');
    const body = parseSuite();
    const handlers = [];
    let elseBody = [];
    let finallyBody = [];
    skipNewlines();
    while (match('KW', 'except')) {
      let excType = null;
      let excName = null;
      if (!(peek().type === 'OP' && peek().value === ':')) {
        excType = parseExpr();
        if (match('KW', 'as')) excName = expect('NAME').value;
      }
      expect('OP', ':');
      handlers.push({ excType, excName, body: parseSuite() });
      skipNewlines();
    }
    if (match('KW', 'else')) {
      expect('OP', ':');
      elseBody = parseSuite();
      skipNewlines();
    }
    if (match('KW', 'finally')) {
      expect('OP', ':');
      finallyBody = parseSuite();
    }
    return { type: 'Try', body, handlers, elseBody, finallyBody, line };
  }

  function parseWith() {
    const line = expect('KW', 'with').line;
    const items = [];
    do {
      const ctx = parseExpr();
      const alias = match('KW', 'as') ? parseTargetList() : null;
      items.push({ ctx, alias });
    } while (match('OP', ','));
    expect('OP', ':');
    const body = parseSuite();
    return { type: 'With', items, body, line };
  }

  function parseTargetList() {
    const line = peek().line;
    const first = parsePrimaryExpr();
    if (peek().type === 'OP' && peek().value === ',') {
      const items = [first];
      while (match('OP', ',')) {
        if (peek().type === 'KW' && peek().value === 'in') break;
        if (peek().type === 'OP' && peek().value === ':') break;
        items.push(parsePrimaryExpr());
      }
      return { type: 'Tuple', items, line };
    }
    return first;
  }

  function parseExprOrTuple() {
    const line = peek().line;
    const first = parseExpr();
    if (peek().type === 'OP' && peek().value === ',') {
      const items = [first];
      while (match('OP', ',')) {
        const nxt = peek();
        if (
          nxt.type === 'NEWLINE' || nxt.type === 'EOF' ||
          (nxt.type === 'OP' && (nxt.value === '=' || nxt.value === ';' || nxt.value === ':' || nxt.value === ')' || nxt.value === ']' || nxt.value === '}'))
        ) {
          break;
        }
        items.push(parseExpr());
      }
      return { type: 'Tuple', items, line };
    }
    return first;
  }

  function parseExpr() {
    if (peek().type === 'KW' && peek().value === 'lambda') {
      return parseLambda();
    }
    const line = peek().line;
    const body = parseOr();
    if (match('KW', 'if')) {
      const test = parseOr();
      expect('KW', 'else');
      const orelse = parseExpr();
      return { type: 'IfExp', body, test, orelse, line };
    }
    return body;
  }

  function parseLambda() {
    const line = expect('KW', 'lambda').line;
    const params = [];
    while (!(peek().type === 'OP' && peek().value === ':') && peek().type !== 'EOF') {
      let kind = 'normal';
      if (match('OP', '**')) kind = 'kwargs';
      else if (match('OP', '*')) kind = 'args';
      const name = expect('NAME').value;
      const defaultExpr = match('OP', '=') ? parseExpr() : null;
      params.push({ name, kind, defaultExpr });
      if (!match('OP', ',')) break;
    }
    expect('OP', ':');
    const bodyExpr = parseExpr();
    return { type: 'Lambda', params, bodyExpr, line };
  }

  function parseOr() {
    let left = parseAnd();
    while (peek().type === 'KW' && peek().value === 'or') {
      const line = advance().line;
      left = { type: 'BoolOp', op: 'or', left, right: parseAnd(), line };
    }
    return left;
  }

  function parseAnd() {
    let left = parseNot();
    while (peek().type === 'KW' && peek().value === 'and') {
      const line = advance().line;
      left = { type: 'BoolOp', op: 'and', left, right: parseNot(), line };
    }
    return left;
  }

  function parseNot() {
    if (peek().type === 'KW' && peek().value === 'not') {
      const line = advance().line;
      return { type: 'UnaryOp', op: 'not', operand: parseNot(), line };
    }
    return parseComparison();
  }

  function parseComparison() {
    let left = parseBitOr();
    const ops = [];
    const comparators = [];
    const line = peek().line;

    while (true) {
      const t = peek();
      if (t.type === 'OP' && ['==', '!=', '<', '<=', '>', '>='].includes(t.value)) {
        ops.push(advance().value);
        comparators.push(parseBitOr());
      } else if (t.type === 'KW' && t.value === 'in') {
        advance();
        ops.push('in');
        comparators.push(parseBitOr());
      } else if (t.type === 'KW' && t.value === 'not' && peek(1).type === 'KW' && peek(1).value === 'in') {
        advance(); advance();
        ops.push('not in');
        comparators.push(parseBitOr());
      } else if (t.type === 'KW' && t.value === 'is') {
        advance();
        if (match('KW', 'not')) ops.push('is not');
        else ops.push('is');
        comparators.push(parseBitOr());
      } else {
        break;
      }
    }

    if (ops.length === 0) return left;
    return { type: 'Compare', left, ops, comparators, line };
  }

  function parseBitOr() {
    let left = parseBitXor();
    while (peek().type === 'OP' && peek().value === '|') {
      const op = advance().value;
      left = { type: 'BinOp', op, left, right: parseBitXor(), line: peek().line };
    }
    return left;
  }

  function parseBitXor() {
    let left = parseBitAnd();
    while (peek().type === 'OP' && peek().value === '^') {
      const op = advance().value;
      left = { type: 'BinOp', op, left, right: parseBitAnd(), line: peek().line };
    }
    return left;
  }

  function parseBitAnd() {
    let left = parseShift();
    while (peek().type === 'OP' && peek().value === '&') {
      const op = advance().value;
      left = { type: 'BinOp', op, left, right: parseShift(), line: peek().line };
    }
    return left;
  }

  function parseShift() {
    let left = parseAdd();
    while (peek().type === 'OP' && (peek().value === '<<' || peek().value === '>>')) {
      const op = advance().value;
      left = { type: 'BinOp', op, left, right: parseAdd(), line: peek().line };
    }
    return left;
  }

  function parseAdd() {
    let left = parseMul();
    while (peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
      const t = advance();
      left = { type: 'BinOp', op: t.value, left, right: parseMul(), line: t.line };
    }
    return left;
  }

  function parseMul() {
    let left = parseUnary();
    while (peek().type === 'OP' && ['*', '/', '//', '%', '@'].includes(peek().value)) {
      const t = advance();
      left = { type: 'BinOp', op: t.value, left, right: parseUnary(), line: t.line };
    }
    return left;
  }

  function parseUnary() {
    const t = peek();
    if (t.type === 'OP' && (t.value === '+' || t.value === '-' || t.value === '~')) {
      advance();
      return { type: 'UnaryOp', op: t.value, operand: parseUnary(), line: t.line };
    }
    if (t.type === 'OP' && t.value === '*') {
      advance();
      return { type: 'Starred', value: parseUnary(), line: t.line };
    }
    return parsePower();
  }

  function parsePower() {
    const left = parsePrimaryExpr();
    if (peek().type === 'OP' && peek().value === '**') {
      const line = advance().line;
      return { type: 'BinOp', op: '**', left, right: parseUnary(), line };
    }
    return left;
  }

  function parsePrimaryExpr() {
    let node = parseAtom();
    while (true) {
      const t = peek();
      if (t.type === 'OP' && t.value === '.') {
        advance();
        const attrTok = peek();
        if (attrTok.type !== 'NAME' && attrTok.type !== 'KW') {
          throw new PyError('SyntaxError', '预期属性名称', attrTok.line);
        }
        advance();
        node = { type: 'Attribute', value: node, attr: attrTok.value, line: t.line };
      } else if (t.type === 'OP' && t.value === '(') {
        node = parseCall(node);
      } else if (t.type === 'OP' && t.value === '[') {
        node = parseSubscript(node);
      } else {
        break;
      }
    }
    return node;
  }

  function parseCall(callee) {
    const line = expect('OP', '(').line;
    const args = [];
    const kwargs = [];
    const starArgs = [];
    const kwStarArgs = [];

    while (!(peek().type === 'OP' && peek().value === ')') && peek().type !== 'EOF') {
      if (match('OP', '**')) {
        kwStarArgs.push(parseExpr());
      } else if (match('OP', '*')) {
        starArgs.push(parseExpr());
      } else if (peek().type === 'NAME' && peek(1).type === 'OP' && peek(1).value === '=') {
        const kwName = advance().value;
        advance();
        kwargs.push({ name: kwName, value: parseExpr() });
      } else {
        const expr = parseExpr();
        if (peek().type === 'KW' && peek().value === 'for') {
          const clauses = parseCompClauses();
          args.push({ type: 'ListComp', elt: expr, clauses, line });
        } else {
          args.push(expr);
        }
      }
      if (!match('OP', ',')) break;
    }
    expect('OP', ')');
    return { type: 'Call', callee, args, kwargs, starArgs, kwStarArgs, line };
  }

  function parseSubscript(value) {
    const line = expect('OP', '[').line;
    let slice;
    if (peek().type === 'OP' && peek().value === ':') {
      advance();
      const upper = (peek().type === 'OP' && (peek().value === ':' || peek().value === ']')) ? null : parseExpr();
      const step = match('OP', ':')
        ? (peek().type === 'OP' && peek().value === ']' ? null : parseExpr())
        : null;
      slice = { type: 'Slice', lower: null, upper, step };
    } else {
      const first = parseExpr();
      if (match('OP', ':')) {
        const upper = (peek().type === 'OP' && (peek().value === ':' || peek().value === ']')) ? null : parseExpr();
        const step = match('OP', ':')
          ? (peek().type === 'OP' && peek().value === ']' ? null : parseExpr())
          : null;
        slice = { type: 'Slice', lower: first, upper, step };
      } else if (peek().type === 'OP' && peek().value === ',') {
        const items = [first];
        while (match('OP', ',')) {
          if (peek().type === 'OP' && peek().value === ']') break;
          items.push(parseExpr());
        }
        slice = { type: 'Tuple', items, line };
      } else {
        slice = first;
      }
    }
    expect('OP', ']');
    return { type: 'Subscript', value, slice, line };
  }

  function parseCompClauses() {
    const clauses = [];
    while (match('KW', 'for')) {
      const target = parseTargetList();
      expect('KW', 'in');
      const iter = parseOr();
      const ifs = [];
      while (match('KW', 'if')) {
        ifs.push(parseOr());
      }
      clauses.push({ target, iter, ifs });
    }
    return clauses;
  }

  function parseAtom() {
    const t = peek();
    if (t.type === 'NUMBER') { advance(); return { type: 'Literal', value: t.value, line: t.line }; }
    if (t.type === 'STRING') {
      advance();
      let val = t.value;
      // Adjacent string literal concatenation
      while (peek().type === 'STRING') val += advance().value;
      return { type: 'Literal', value: val, line: t.line };
    }
    if (t.type === 'FSTRING') {
      advance();
      return { type: 'FString', parts: t.value, line: t.line };
    }
    if (t.type === 'KW') {
      if (t.value === 'True') { advance(); return { type: 'Literal', value: true, line: t.line }; }
      if (t.value === 'False') { advance(); return { type: 'Literal', value: false, line: t.line }; }
      if (t.value === 'None') { advance(); return { type: 'Literal', value: null, line: t.line }; }
    }
    if (t.type === 'NAME') {
      advance();
      return { type: 'Name', name: t.value, line: t.line };
    }
    if (t.type === 'OP' && t.value === '(') {
      advance();
      if (match('OP', ')')) return { type: 'Tuple', items: [], line: t.line };
      const first = parseExpr();
      if (peek().type === 'KW' && peek().value === 'for') {
        const clauses = parseCompClauses();
        expect('OP', ')');
        return { type: 'ListComp', elt: first, clauses, line: t.line };
      }
      if (match('OP', ',')) {
        const items = [first];
        while (!(peek().type === 'OP' && peek().value === ')') && peek().type !== 'EOF') {
          items.push(parseExpr());
          if (!match('OP', ',')) break;
        }
        expect('OP', ')');
        return { type: 'Tuple', items, line: t.line };
      }
      expect('OP', ')');
      return first;
    }
    if (t.type === 'OP' && t.value === '[') {
      advance();
      if (match('OP', ']')) return { type: 'List', items: [], line: t.line };
      const first = parseExpr();
      if (peek().type === 'KW' && peek().value === 'for') {
        const clauses = parseCompClauses();
        expect('OP', ']');
        return { type: 'ListComp', elt: first, clauses, line: t.line };
      }
      const items = [first];
      while (match('OP', ',')) {
        if (peek().type === 'OP' && peek().value === ']') break;
        items.push(parseExpr());
      }
      expect('OP', ']');
      return { type: 'List', items, line: t.line };
    }
    if (t.type === 'OP' && t.value === '{') {
      advance();
      if (match('OP', '}')) return { type: 'Dict', entries: [], line: t.line };
      const firstKey = parseExpr();
      if (match('OP', ':')) {
        const firstVal = parseExpr();
        if (peek().type === 'KW' && peek().value === 'for') {
          const clauses = parseCompClauses();
          expect('OP', '}');
          return { type: 'DictComp', key: firstKey, value: firstVal, clauses, line: t.line };
        }
        const entries = [{ key: firstKey, value: firstVal }];
        while (match('OP', ',')) {
          if (peek().type === 'OP' && peek().value === '}') break;
          const k = parseExpr();
          expect('OP', ':');
          const v = parseExpr();
          entries.push({ key: k, value: v });
        }
        expect('OP', '}');
        return { type: 'Dict', entries, line: t.line };
      }
      if (peek().type === 'KW' && peek().value === 'for') {
        const clauses = parseCompClauses();
        expect('OP', '}');
        return { type: 'SetComp', elt: firstKey, clauses, line: t.line };
      }
      const items = [firstKey];
      while (match('OP', ',')) {
        if (peek().type === 'OP' && peek().value === '}') break;
        items.push(parseExpr());
      }
      expect('OP', '}');
      return { type: 'Set', items, line: t.line };
    }
    throw new PyError('SyntaxError', `意外的符号 '${t.value ?? t.type}'`, t.line);
  }

  return parseProgram();
}

// ── Stage 3: Safe AST Evaluator ──────────────────────────────────

function collectAssignedLocals(stmts, locals, globals, nonlocals) {
  function markTarget(node) {
    if (!node) return;
    if (node.type === 'Name') {
      if (!globals.has(node.name) && !nonlocals.has(node.name)) {
        locals.add(node.name);
      }
    } else if (node.type === 'Tuple' || node.type === 'List') {
      node.items.forEach(markTarget);
    } else if (node.type === 'Starred') {
      markTarget(node.value);
    }
  }
  function walk(list) {
    for (const st of list) {
      if (st.type === 'Global') st.names.forEach((n) => globals.add(n));
      else if (st.type === 'Nonlocal') st.names.forEach((n) => nonlocals.add(n));
      else if (st.type === 'Assign') st.targets.forEach(markTarget);
      else if (st.type === 'AugAssign') markTarget(st.target);
      else if (st.type === 'FunctionDef' || st.type === 'ClassDef') {
        if (!globals.has(st.name) && !nonlocals.has(st.name)) locals.add(st.name);
      } else if (st.type === 'Import') {
        for (const it of st.items) locals.add(it.alias || it.module.split('.')[0]);
      } else if (st.type === 'ImportFrom') {
        for (const it of st.items) if (it.name !== '*') locals.add(it.alias || it.name);
      } else if (st.type === 'For') {
        markTarget(st.target);
        walk(st.body);
        walk(st.elseBody);
      } else if (st.type === 'While') {
        walk(st.body);
        walk(st.elseBody);
      } else if (st.type === 'If') {
        walk(st.body);
        st.elifs.forEach((e) => walk(e.body));
        walk(st.elseBody);
      } else if (st.type === 'Try') {
        walk(st.body);
        st.handlers.forEach((h) => {
          if (h.excName) locals.add(h.excName);
          walk(h.body);
        });
        walk(st.elseBody);
        walk(st.finallyBody);
      } else if (st.type === 'With') {
        st.items.forEach((it) => markTarget(it.alias));
        walk(st.body);
      }
    }
  }
  walk(stmts);
}

function makeEnv(parent = null, isGlobal = false) {
  return {
    vars: new Map(),
    parent,
    isGlobal,
    globals: new Set(),
    nonlocals: new Set(),
    locals: new Set(),
  };
}

function createStagedVfsOverlay(realVfs) {
  const overlay = new Map();
  const cloneNode = (node) => (node ? { ...node } : null);

  return {
    getNode(p) {
      if (overlay.has(p)) {
        const entry = overlay.get(p);
        return entry.deleted ? null : cloneNode(entry.node);
      }
      return realVfs ? cloneNode(realVfs.getNode(p)) : null;
    },
    readFile(p) {
      const node = this.getNode(p);
      return node && node.type === 'file' ? (node.content ?? '') : null;
    },
    writeFile(p, content) {
      const clean = String(p);
      const name = basename(clean);
      const dot = name.lastIndexOf('.');
      const node = {
        id: `staged:${clean}`,
        name,
        path: clean,
        type: 'file',
        ext: dot >= 0 ? name.slice(dot).toLowerCase() : '',
        size: String(content ?? '').length,
        modified: Date.now(),
        content: String(content ?? ''),
      };
      overlay.set(clean, { deleted: false, node });
      return cloneNode(node);
    },
    listDir(dir) {
      const normDir = String(dir || '/').replace(/\/+$/, '') || '/';
      const baseEntries = realVfs ? (realVfs.listDir(normDir) || []) : [];
      const map = new Map();
      for (const n of baseEntries) {
        if (overlay.has(n.path)) {
          const ov = overlay.get(n.path);
          if (!ov.deleted && ov.node) map.set(n.path, cloneNode(ov.node));
        } else {
          map.set(n.path, cloneNode(n));
        }
      }
      for (const [p, ov] of overlay.entries()) {
        if (!ov.deleted && ov.node && dirname(p) === normDir) {
          map.set(p, cloneNode(ov.node));
        }
      }
      return Array.from(map.values());
    },
    deleteNode(p) {
      const clean = String(p);
      overlay.set(clean, { deleted: true, node: null });
      return true;
    },
  };
}

function runPythonCode(source, ioContext = null, options = null) {
  const startMs = performance.now();
  const MAX_STEPS = 250000;
  const MAX_DEPTH = 120;
  const MAX_OUTPUT = 65536;
  const MAX_MS = 1800;
  const MAX_FILE_BYTES = 262144;
  const MAX_TRACE_STEPS = 350;

  let steps = 0;
  let callDepth = 0;
  let stdout = '';
  let truncated = false;
  let objIdSeq = 1;
  const modifiedFiles = [];
  const cwd = (ioContext && typeof ioContext.cwd === 'string' && ioContext.cwd.startsWith('/'))
    ? ioContext.cwd
    : '/文档/Python项目';
  const vfsApi = ioContext?.vfs || null;
  const openFiles = [];

  // Optional trace recorder for line-by-line animated execution
  const recordTrace = Boolean(options && options.recordTrace);
  const trace = recordTrace ? [] : null;
  let truncatedTrace = false;
  const callStack = ['<module>'];
  let pendingStdout = '';
  let pendingFileEvent = null;

  const formatTraceVal = (val, depth = 0) => {
    if (val === null) return 'None';
    if (val === true) return 'True';
    if (val === false) return 'False';
    if (typeof val === 'number') {
      if (Number.isNaN(val)) return 'nan';
      if (!Number.isFinite(val)) return val > 0 ? 'inf' : '-inf';
      return Number.isInteger(val) ? String(val) : String(Number(val.toPrecision(10)));
    }
    if (typeof val === 'string') {
      const esc = val.replace(/\r/g, '').replace(/\n/g, '\\n').replace(/\t/g, '\\t');
      const clipped = esc.length > 42 ? `${esc.slice(0, 42)}…` : esc;
      return `'${clipped}'`;
    }
    if (depth >= 2) {
      if (Array.isArray(val)) return `[…(${val.length})]`;
      if (isTuple(val)) return `(…(${val.items.length}))`;
      if (isDict(val)) return `{…(${val.map.size})}`;
      if (isSet(val)) return `{…(${val.map.size})}`;
    }
    if (Array.isArray(val)) {
      const slice = val.slice(0, 6).map((x) => formatTraceVal(x, depth + 1));
      if (val.length > 6) slice.push('...');
      return `[${slice.join(', ')}]`;
    }
    if (isTuple(val)) {
      const slice = val.items.slice(0, 6).map((x) => formatTraceVal(x, depth + 1));
      if (val.items.length > 6) slice.push('...');
      if (val.items.length === 1) return `(${slice[0]},)`;
      return `(${slice.join(', ')})`;
    }
    if (isDict(val)) {
      const entries = Array.from(val.map.values());
      const slice = entries.slice(0, 5).map((e) => `${formatTraceVal(e.key, depth + 1)}: ${formatTraceVal(e.value, depth + 1)}`);
      if (entries.length > 5) slice.push('...');
      return `{${slice.join(', ')}}`;
    }
    if (isSet(val)) {
      if (val.map.size === 0) return 'set()';
      const items = Array.from(val.map.values());
      const slice = items.slice(0, 5).map((x) => formatTraceVal(x, depth + 1));
      if (items.length > 5) slice.push('...');
      return `{${slice.join(', ')}}`;
    }
    if (isRange(val)) {
      return val.step === 1 ? `range(${val.start}, ${val.stop})` : `range(${val.start}, ${val.stop}, ${val.step})`;
    }
    if (isFunc(val)) return `<function ${val.__name__ || val.name}>`;
    if (isClass(val)) return `<class '${val.name}'>`;
    if (isModule(val)) return `<module '${val.name}'>`;
    if (isPyFile(val)) return `<file '${basename(val.targetPath)}' mode='${val.mode}'>`;
    if (isInstance(val)) return `<${val.cls.name} 对象>`;
    return String(val);
  };

  const traceTypeName = (val) => {
    if (isPyFile(val)) return 'file';
    return pyTypeName(val);
  };

  const snapshotVars = (env) => {
    if (!recordTrace) return [];
    const out = [];
    const seen = new Set();
    const pushFromEnv = (frame, scopeLabel) => {
      for (const [k, v] of frame.vars.entries()) {
        if (seen.has(k) || k === '__name__') continue;
        if ((isFunc(v) && v.isNative) || isModule(v)) continue;
        seen.add(k);
        out.push({
          name: k,
          value: formatTraceVal(v),
          type: traceTypeName(v),
          scope: scopeLabel,
        });
        if (out.length >= 24) return;
      }
    };
    let cur = env;
    while (cur && !cur.isGlobal && out.length < 24) {
      pushFromEnv(cur, 'local');
      cur = cur.parent;
    }
    if (out.length < 24) pushFromEnv(globalEnv, 'global');
    return out;
  };

  const collectTargetNames = (target, acc = []) => {
    if (!target) return acc;
    if (target.type === 'Name') acc.push(target.name);
    else if (target.type === 'Tuple' || target.type === 'List') {
      target.items.forEach((it) => collectTargetNames(it, acc));
    } else if (target.type === 'Starred') {
      collectTargetNames(target.value, acc);
    } else if (target.type === 'Subscript' && target.value.type === 'Name') {
      acc.push(target.value.name);
    }
    return acc;
  };

  const readEnvVarRaw = (env, name) => {
    if (env.globals.has(name)) {
      return globalEnv.vars.has(name) ? { found: true, value: globalEnv.vars.get(name) } : { found: false };
    }
    let cur = env;
    while (cur) {
      if (cur.vars.has(name)) return { found: true, value: cur.vars.get(name) };
      cur = cur.parent;
    }
    return { found: false };
  };

  const pushTrace = ({ line, event, label, env, changedVars = [], stdoutDelta = undefined, fileEvent = undefined }) => {
    if (!recordTrace) return;
    if (trace.length >= MAX_TRACE_STEPS) {
      truncatedTrace = true;
      pendingStdout = '';
      pendingFileEvent = null;
      return;
    }
    const effOut = stdoutDelta !== undefined ? stdoutDelta : pendingStdout;
    const effFile = fileEvent !== undefined ? fileEvent : pendingFileEvent;
    pendingStdout = '';
    pendingFileEvent = null;

    let effEvent = event;
    let effLabel = label;
    if (effEvent === 'exec' && effOut) {
      effEvent = 'print';
      const firstLine = effOut.trim().split('\n')[0] || '';
      effLabel = firstLine ? `输出: ${firstLine.slice(0, 48)}` : '输出换行';
    } else if (effEvent === 'exec' && effFile) {
      if (effFile.op === 'read') {
        effEvent = 'file_read';
        effLabel = `读取文件 ${effFile.name}`;
      } else if (effFile.op === 'remove') {
        effEvent = 'file_write';
        effLabel = `删除文件 ${effFile.name}`;
      } else {
        effEvent = 'file_write';
        effLabel = `${effFile.op === 'create' ? '创建文件' : effFile.op === 'append' ? '追加写入' : '写入文件'} ${effFile.name}`;
      }
    }

    trace.push({
      index: trace.length,
      line: Math.max(1, Number(line) || 1),
      event: effEvent,
      label: effLabel || '',
      callStack: callStack.slice(),
      changedVars,
      vars: snapshotVars(env || globalEnv),
      stdoutDelta: effOut || '',
      fileEvent: effFile || null,
    });
  };

  const recordFileEvent = (ev, line, env) => {
    if (!recordTrace) return;
    if (pendingFileEvent) {
      pushTrace({ line, event: 'exec', label: '', env });
    }
    pendingFileEvent = ev;
  };

  const recordModified = (p) => {
    if (p && !modifiedFiles.includes(p)) modifiedFiles.push(p);
  };

  const utf8ByteLen = (text) => {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text).length;
    return unescape(encodeURIComponent(text)).length;
  };

  const resolveVfsPath = (rawPath, line = 0) => {
    if (typeof rawPath !== 'string' || !rawPath.trim()) {
      throw new PyError('ValueError', '文件路径不能为空', line);
    }
    let cleaned = rawPath.trim().replace(/\\/g, '/');
    if (cleaned.includes('\0')) {
      throw new PyError('ValueError', '文件路径包含非法空字符', line);
    }
    // Strip Windows drive prefix such as C:/ or c:\
    cleaned = cleaned.replace(/^[a-zA-Z]:(?=\/)/, '');
    if (/[*?"<>|:]/.test(cleaned)) {
      throw new PyError('OSError', `文件路径包含非法字符: '${rawPath}'`, line);
    }
    const base = cleaned.startsWith('/') ? '' : cwd;
    const rawParts = `${base}/${cleaned}`.split('/');
    const stack = [];
    for (const part of rawParts) {
      if (!part || part === '.') continue;
      if (part === '..') {
        if (stack.length > 0) stack.pop();
        continue;
      }
      stack.push(part);
    }
    if (stack.length === 0) {
      throw new PyError('IsADirectoryError', `目标是一个目录: '${rawPath}'`, line);
    }
    return '/' + stack.join('/');
  };

  const assertAllowedFileExt = (resolvedPath, line = 0) => {
    const lower = resolvedPath.toLowerCase();
    if (!lower.endsWith('.txt') && !lower.endsWith('.py')) {
      throw new PyError('OSError', `演示环境仅支持读写 .txt 与 .py 文件：'${resolvedPath}'`, line);
    }
  };

  const flushPyFile = (f, line = 0, explicitOp = null) => {
    if (!vfsApi) throw new PyError('OSError', '当前运行环境未连接虚拟文件系统', line);
    if (utf8ByteLen(f.content) > MAX_FILE_BYTES) {
      throw new PyError('OSError', `写入内容超过演示沙箱单文件上限 (${MAX_FILE_BYTES / 1024} KB)`, line);
    }
    try {
      const existed = Boolean(vfsApi.getNode(f.targetPath));
      vfsApi.writeFile(f.targetPath, f.content);
      recordModified(f.targetPath);
      if (recordTrace && f.lastFlushedContent !== f.content) {
        f.lastFlushedContent = f.content;
        const op = explicitOp || (!existed ? 'create' : (f.isAppend ? 'append' : 'write'));
        recordFileEvent(
          { op, path: f.targetPath, name: basename(f.targetPath), contentSnapshot: f.content },
          line || f.openLine || 1,
          globalEnv
        );
      }
    } catch (err) {
      throw new PyError('OSError', err?.message || `写入文件失败: ${f.targetPath}`, line);
    }
  };

  const tick = (line = 0) => {
    steps++;
    if (steps > MAX_STEPS) {
      throw new PyError('RuntimeError', '执行步数超过演示沙箱上限（可能存在无限循环）', line);
    }
    if ((steps & 2047) === 0 && performance.now() - startMs > MAX_MS) {
      throw new PyError('RuntimeError', '执行时间超过演示沙箱上限（1.8 秒）', line);
    }
  };

  const appendOut = (text) => {
    if (truncated) return;
    let delta = text;
    if (stdout.length + text.length > MAX_OUTPUT) {
      delta = text.slice(0, MAX_OUTPUT - stdout.length) + '\n...（输出过长，已截断）';
      stdout += delta;
      truncated = true;
    } else {
      stdout += text;
    }
    if (recordTrace) {
      pendingStdout += delta;
    }
  };

  const globalEnv = makeEnv(null, true);

  function envGet(env, name, line) {
    if (env.globals.has(name)) {
      if (globalEnv.vars.has(name)) return globalEnv.vars.get(name);
      throw new PyError('NameError', `名称 '${name}' 未定义`, line);
    }
    let cur = env;
    while (cur) {
      if (cur.vars.has(name)) return cur.vars.get(name);
      cur = cur.parent;
    }
    throw new PyError('NameError', `名称 '${name}' 未定义`, line);
  }

  function envSet(env, name, value) {
    if (env.globals.has(name)) {
      globalEnv.vars.set(name, value);
      return;
    }
    if (env.nonlocals.has(name)) {
      let cur = env.parent;
      while (cur && !cur.isGlobal) {
        if (cur.vars.has(name) || cur.locals.has(name)) {
          cur.vars.set(name, value);
          return;
        }
        cur = cur.parent;
      }
    }
    env.vars.set(name, value);
  }

  function nativeFunc(name, fn) {
    return { __pyType: 'func', __id: objIdSeq++, name, isNative: true, fn };
  }

  // Deterministic PRNG helper or Math.random
  const builtinModules = {
    math: {
      __pyType: 'module',
      name: 'math',
      attrs: {
        pi: Math.PI,
        e: Math.E,
        tau: Math.PI * 2,
        inf: Infinity,
        nan: NaN,
        sqrt: nativeFunc('sqrt', (a) => Math.sqrt(Number(a[0]))),
        isqrt: nativeFunc('isqrt', (a) => Math.floor(Math.sqrt(Number(a[0])))),
        ceil: nativeFunc('ceil', (a) => Math.ceil(Number(a[0]))),
        floor: nativeFunc('floor', (a) => Math.floor(Number(a[0]))),
        fabs: nativeFunc('fabs', (a) => Math.abs(Number(a[0]))),
        pow: nativeFunc('pow', (a) => Math.pow(Number(a[0]), Number(a[1]))),
        exp: nativeFunc('exp', (a) => Math.exp(Number(a[0]))),
        log: nativeFunc('log', (a) => (a.length > 1 ? Math.log(Number(a[0])) / Math.log(Number(a[1])) : Math.log(Number(a[0])))),
        log2: nativeFunc('log2', (a) => Math.log2(Number(a[0]))),
        log10: nativeFunc('log10', (a) => Math.log10(Number(a[0]))),
        sin: nativeFunc('sin', (a) => Math.sin(Number(a[0]))),
        cos: nativeFunc('cos', (a) => Math.cos(Number(a[0]))),
        tan: nativeFunc('tan', (a) => Math.tan(Number(a[0]))),
        degrees: nativeFunc('degrees', (a) => (Number(a[0]) * 180) / Math.PI),
        radians: nativeFunc('radians', (a) => (Number(a[0]) * Math.PI) / 180),
        gcd: nativeFunc('gcd', (a) => {
          let x = Math.abs(Math.trunc(Number(a[0])));
          let y = Math.abs(Math.trunc(Number(a[1])));
          while (y) { const t = y; y = x % y; x = t; }
          return x;
        }),
        factorial: nativeFunc('factorial', (a) => {
          const n = Math.trunc(Number(a[0]));
          let r = 1;
          for (let i = 2; i <= n; i++) r *= i;
          return r;
        }),
      },
    },
    time: {
      __pyType: 'module',
      name: 'time',
      attrs: {
        time: nativeFunc('time', () => Date.now() / 1000),
        perf_counter: nativeFunc('perf_counter', () => performance.now() / 1000),
        monotonic: nativeFunc('monotonic', () => performance.now() / 1000),
        sleep: nativeFunc('sleep', () => null),
      },
    },
    random: {
      __pyType: 'module',
      name: 'random',
      attrs: {
        random: nativeFunc('random', () => Math.random()),
        randint: nativeFunc('randint', (a) => {
          const lo = Math.trunc(Number(a[0]));
          const hi = Math.trunc(Number(a[1]));
          return lo + Math.floor(Math.random() * (hi - lo + 1));
        }),
        uniform: nativeFunc('uniform', (a) => Number(a[0]) + Math.random() * (Number(a[1]) - Number(a[0]))),
        choice: nativeFunc('choice', (a) => {
          const items = toIterable(a[0]);
          return items[Math.floor(Math.random() * items.length)];
        }),
        shuffle: nativeFunc('shuffle', (a) => {
          const arr = a[0];
          if (Array.isArray(arr)) {
            for (let i = arr.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [arr[i], arr[j]] = [arr[j], arr[i]];
            }
          }
          return null;
        }),
        sample: nativeFunc('sample', (a) => {
          const copy = toIterable(a[0]).slice();
          const k = Math.trunc(Number(a[1]));
          for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
          }
          return copy.slice(0, k);
        }),
        seed: nativeFunc('seed', () => null),
      },
    },
    collections: {
      __pyType: 'module',
      name: 'collections',
      attrs: {
        Counter: nativeFunc('Counter', (a) => {
          const d = makeDict();
          if (a.length > 0) {
            if (isDict(a[0])) {
              for (const [k, e] of a[0].map.entries()) d.map.set(k, { key: e.key, value: e.value });
            } else {
              for (const x of toIterable(a[0])) {
                const k = dictKeyOf(x);
                const prev = d.map.get(k);
                d.map.set(k, { key: x, value: prev ? prev.value + 1 : 1 });
              }
            }
          }
          d.__isCounter = true;
          return d;
        }),
        defaultdict: nativeFunc('defaultdict', (a) => {
          const d = makeDict();
          d.__defaultFactory = a[0] || null;
          return d;
        }),
      },
    },
    functools: {
      __pyType: 'module',
      name: 'functools',
      attrs: {
        wraps: nativeFunc('wraps', (a) => {
          const orig = a[0];
          return nativeFunc('wrapper_decorator', (b) => {
            const wrapped = b[0];
            if (isFunc(wrapped) && isFunc(orig)) {
              wrapped.__name__ = orig.__name__ || orig.name;
            }
            return wrapped;
          });
        }),
        reduce: nativeFunc('reduce', (a) => {
          const fn = a[0];
          const items = toIterable(a[1]);
          let idx = 0;
          let acc;
          if (a.length >= 3) acc = a[2];
          else { acc = items[0]; idx = 1; }
          for (; idx < items.length; idx++) acc = callValue(fn, [acc, items[idx]], {}, 0);
          return acc;
        }),
      },
    },
    statistics: {
      __pyType: 'module',
      name: 'statistics',
      attrs: {
        mean: nativeFunc('mean', (a) => {
          const items = toIterable(a[0]);
          return items.reduce((s, x) => s + Number(x), 0) / items.length;
        }),
        median: nativeFunc('median', (a) => {
          const items = toIterable(a[0]).slice().sort((x, y) => Number(x) - Number(y));
          const mid = Math.floor(items.length / 2);
          return items.length % 2 ? items[mid] : (items[mid - 1] + items[mid]) / 2;
        }),
      },
    },
    string: {
      __pyType: 'module',
      name: 'string',
      attrs: {
        ascii_lowercase: 'abcdefghijklmnopqrstuvwxyz',
        ascii_uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
        digits: '0123456789',
        punctuation: '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~',
      },
    },
    sys: {
      __pyType: 'module',
      name: 'sys',
      attrs: {
        version: '3.12.0 (演示沙箱模拟环境)',
        platform: 'win32',
      },
    },
    itertools: {
      __pyType: 'module',
      name: 'itertools',
      attrs: {
        chain: nativeFunc('chain', (a) => a.flatMap((it) => toIterable(it))),
        product: nativeFunc('product', (a) => {
          const pools = a.map((x) => toIterable(x));
          let res = [[]];
          for (const pool of pools) {
            const next = [];
            for (const p of res) for (const item of pool) next.push([...p, item]);
            res = next;
          }
          return res.map((x) => makeTuple(x));
        }),
      },
    },
    'os.path': {
      __pyType: 'module',
      name: 'os.path',
      attrs: {
        exists: nativeFunc('exists', (a, _kw, line) => {
          if (!vfsApi) return false;
          try { return Boolean(vfsApi.getNode(resolveVfsPath(String(a[0] ?? ''), line))); }
          catch { return false; }
        }),
        isfile: nativeFunc('isfile', (a, _kw, line) => {
          if (!vfsApi) return false;
          try {
            const n = vfsApi.getNode(resolveVfsPath(String(a[0] ?? ''), line));
            return Boolean(n && n.type === 'file');
          } catch { return false; }
        }),
        isdir: nativeFunc('isdir', (a, _kw, line) => {
          if (!vfsApi) return false;
          try {
            const n = vfsApi.getNode(resolveVfsPath(String(a[0] ?? ''), line));
            return Boolean(n && n.type === 'folder');
          } catch { return false; }
        }),
        join: nativeFunc('join', (a) => a.map((p) => String(p ?? '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')).filter(Boolean).join('/')),
        basename: nativeFunc('basename', (a) => {
          const s = String(a[0] ?? '').replace(/\\/g, '/').replace(/\/+$/, '');
          const idx = s.lastIndexOf('/');
          return idx >= 0 ? s.slice(idx + 1) : s;
        }),
        dirname: nativeFunc('dirname', (a) => {
          const s = String(a[0] ?? '').replace(/\\/g, '/').replace(/\/+$/, '');
          const idx = s.lastIndexOf('/');
          return idx > 0 ? s.slice(0, idx) : (idx === 0 ? '/' : '');
        }),
      },
    },
    os: {
      __pyType: 'module',
      name: 'os',
      attrs: {
        getcwd: nativeFunc('getcwd', () => cwd),
        listdir: nativeFunc('listdir', (a, _kw, line) => {
          if (!vfsApi) throw new PyError('OSError', '当前运行环境未连接虚拟文件系统', line);
          const dir = a.length > 0 && a[0] ? resolveVfsPath(String(a[0]), line) : cwd;
          const node = vfsApi.getNode(dir);
          if (!node || node.type !== 'folder') {
            throw new PyError('FileNotFoundError', `找不到目录: '${a[0] ?? cwd}'`, line);
          }
          return vfsApi.listDir(dir).map((n) => n.name);
        }),
        remove: nativeFunc('remove', (a, _kw, line) => {
          if (!vfsApi) throw new PyError('OSError', '当前运行环境未连接虚拟文件系统', line);
          const target = resolveVfsPath(String(a[0] ?? ''), line);
          const node = vfsApi.getNode(target);
          if (!node) throw new PyError('FileNotFoundError', `找不到文件: '${a[0]}'`, line);
          if (node.type === 'folder') throw new PyError('IsADirectoryError', `目标是一个目录: '${a[0]}'`, line);
          vfsApi.deleteNode(target);
          recordModified(target);
          if (recordTrace) {
            recordFileEvent(
              { op: 'remove', path: target, name: basename(target), contentSnapshot: '' },
              line,
              globalEnv
            );
          }
          return null;
        }),
      },
    },
  };
  builtinModules.os.attrs.path = builtinModules['os.path'];

  function callValue(fn, args = [], kwargs = {}, line = 0) {
    tick(line);
    if (callDepth >= MAX_DEPTH) {
      throw new PyError('RecursionError', '超出最大递归深度限制', line);
    }
    if (isBoundMethod(fn)) {
      return callValue(fn.func, [fn.self, ...args], kwargs, line);
    }
    if (isFunc(fn)) {
      if (fn.isNative) {
        return fn.fn(args, kwargs, line);
      }
      callDepth++;
      const frameName = fn.__name__ || fn.name || '<lambda>';
      const pushedFrame = recordTrace && frameName !== '<lambda>';
      if (pushedFrame) callStack.push(frameName);
      try {
        const localEnv = makeEnv(fn.closure, false);
        collectAssignedLocals(fn.body, localEnv.locals, localEnv.globals, localEnv.nonlocals);
        const usedKw = new Set();
        let varArgs = [];
        let kwArgsDict = makeDict();
        let argIdx = 0;
        const paramChanges = [];

        for (const p of fn.params) {
          let boundVal;
          if (p.kind === 'args') {
            varArgs = args.slice(argIdx);
            argIdx = args.length;
            boundVal = makeTuple(varArgs);
            localEnv.vars.set(p.name, boundVal);
          } else if (p.kind === 'kwargs') {
            for (const [k, v] of Object.entries(kwargs)) {
              if (!usedKw.has(k)) kwArgsDict.map.set(dictKeyOf(k), { key: k, value: v });
            }
            boundVal = kwArgsDict;
            localEnv.vars.set(p.name, boundVal);
          } else if (argIdx < args.length) {
            boundVal = args[argIdx++];
            localEnv.vars.set(p.name, boundVal);
          } else if (Object.prototype.hasOwnProperty.call(kwargs, p.name)) {
            boundVal = kwargs[p.name];
            localEnv.vars.set(p.name, boundVal);
            usedKw.add(p.name);
          } else if (p.defaultValue !== undefined) {
            boundVal = p.defaultValue;
            localEnv.vars.set(p.name, boundVal);
          } else {
            throw new PyError('TypeError', `函数 '${fn.name}' 缺少必需参数 '${p.name}'`, line);
          }
          if (recordTrace && pushedFrame) {
            paramChanges.push({
              name: p.name,
              value: formatTraceVal(boundVal),
              prevValue: null,
              type: traceTypeName(boundVal),
              isNew: true,
            });
          }
        }
        if (pushedFrame) {
          const argPreview = paramChanges.map((c) => `${c.name}=${c.value}`).join(', ');
          pushTrace({
            line: fn.defLine || line,
            event: 'call',
            label: `调用 ${frameName}(${argPreview.slice(0, 48)})`,
            env: localEnv,
            changedVars: paramChanges,
          });
        }
        try {
          execBlock(fn.body, localEnv);
        } catch (sig) {
          if (sig instanceof ReturnSignal) return sig.value;
          throw sig;
        }
        return null;
      } finally {
        if (pushedFrame) callStack.pop();
        callDepth--;
      }
    }
    if (isClass(fn)) {
      const inst = { __pyType: 'instance', cls: fn, attrs: new Map() };
      const initFn = findClassMethod(fn, '__init__');
      if (initFn) {
        callValue(initFn, [inst, ...args], kwargs, line);
      }
      return inst;
    }
    throw new PyError('TypeError', `'${pyTypeName(fn)}' 对象不可调用`, line);
  }

  function findClassMethod(cls, name) {
    if (cls.methods.has(name)) return cls.methods.get(name);
    for (const base of cls.bases) {
      if (isClass(base)) {
        const found = findClassMethod(base, name);
        if (found) return found;
      }
    }
    return null;
  }

  // Register Built-in Functions
  const builtins = {
    print: (args, kwargs) => {
      const sep = kwargs.sep !== undefined ? pyStr(kwargs.sep, callValue) : ' ';
      const end = kwargs.end !== undefined ? pyStr(kwargs.end, callValue) : '\n';
      appendOut(args.map((a) => pyStr(a, callValue)).join(sep) + end);
      return null;
    },
    len: (args, _kw, line) => {
      const v = args[0];
      if (typeof v === 'string' || Array.isArray(v)) return v.length;
      if (isTuple(v)) return v.items.length;
      if (isDict(v) || isSet(v)) return v.map.size;
      if (isRange(v)) return rangeLen(v);
      throw new PyError('TypeError', `'${pyTypeName(v)}' 对象没有 len()`, line);
    },
    range: (args, _kw, line) => {
      if (args.length === 1) return { __pyType: 'range', start: 0, stop: Math.trunc(Number(args[0])), step: 1 };
      if (args.length === 2) return { __pyType: 'range', start: Math.trunc(Number(args[0])), stop: Math.trunc(Number(args[1])), step: 1 };
      if (args.length === 3) {
        const step = Math.trunc(Number(args[2]));
        if (step === 0) throw new PyError('ValueError', 'range() 步长参数不能为零', line);
        return { __pyType: 'range', start: Math.trunc(Number(args[0])), stop: Math.trunc(Number(args[1])), step };
      }
      throw new PyError('TypeError', 'range() 需要 1 到 3 个参数', line);
    },
    int: (args, _kw, line) => {
      if (args.length === 0) return 0;
      const base = args.length > 1 ? Math.trunc(Number(args[1])) : 10;
      if (typeof args[0] === 'string') {
        const parsed = parseInt(args[0].trim(), base);
        if (Number.isNaN(parsed)) throw new PyError('ValueError', `无法将 '${args[0]}' 转换为整数`, line);
        return parsed;
      }
      return Math.trunc(Number(args[0]));
    },
    float: (args, _kw, line) => {
      if (args.length === 0) return 0.0;
      const parsed = Number(args[0]);
      if (Number.isNaN(parsed)) throw new PyError('ValueError', `无法将 '${args[0]}' 转换为浮点数`, line);
      return parsed;
    },
    str: (args) => (args.length === 0 ? '' : pyStr(args[0], callValue)),
    bool: (args) => (args.length === 0 ? false : pyBool(args[0])),
    list: (args, _kw, line) => (args.length === 0 ? [] : toIterable(args[0], line).slice()),
    tuple: (args, _kw, line) => (args.length === 0 ? makeTuple([]) : makeTuple(toIterable(args[0], line))),
    set: (args, _kw, line) => (args.length === 0 ? makeSet([]) : makeSet(toIterable(args[0], line))),
    frozenset: (args, _kw, line) => (args.length === 0 ? makeSet([]) : makeSet(toIterable(args[0], line))),
    dict: (args, kwargs, line) => {
      const d = makeDict();
      if (args.length > 0) {
        if (isDict(args[0])) {
          for (const [k, e] of args[0].map.entries()) d.map.set(k, { key: e.key, value: e.value });
        } else {
          for (const pair of toIterable(args[0], line)) {
            const p = toIterable(pair, line);
            d.map.set(dictKeyOf(p[0], line), { key: p[0], value: p[1] });
          }
        }
      }
      for (const [k, v] of Object.entries(kwargs)) {
        d.map.set(dictKeyOf(k, line), { key: k, value: v });
      }
      return d;
    },
    enumerate: (args, _kw, line) => {
      const items = toIterable(args[0], line);
      let start = args.length > 1 ? Math.trunc(Number(args[1])) : 0;
      return items.map((x) => makeTuple([start++, x]));
    },
    zip: (args, _kw, line) => {
      if (args.length === 0) return [];
      const lists = args.map((a) => toIterable(a, line));
      const minLen = Math.min(...lists.map((l) => l.length));
      const res = [];
      for (let i = 0; i < minLen; i++) res.push(makeTuple(lists.map((l) => l[i])));
      return res;
    },
    map: (args, _kw, line) => {
      const fn = args[0];
      const lists = args.slice(1).map((a) => toIterable(a, line));
      const minLen = Math.min(...lists.map((l) => l.length));
      const res = [];
      for (let i = 0; i < minLen; i++) res.push(callValue(fn, lists.map((l) => l[i]), {}, line));
      return res;
    },
    filter: (args, _kw, line) => {
      const fn = args[0];
      const items = toIterable(args[1], line);
      return items.filter((x) => (fn === null ? pyBool(x) : pyBool(callValue(fn, [x], {}, line))));
    },
    sum: (args, _kw, line) => {
      const items = toIterable(args[0], line);
      let total = args.length > 1 ? args[1] : 0;
      for (const x of items) total += x;
      return total;
    },
    max: (args, kwargs, line) => {
      const items = args.length === 1 ? toIterable(args[0], line) : args;
      if (items.length === 0) {
        if (kwargs.default !== undefined) return kwargs.default;
        throw new PyError('ValueError', 'max() 参数为空序列', line);
      }
      const keyFn = kwargs.key || null;
      let best = items[0];
      let bestK = keyFn ? callValue(keyFn, [best], {}, line) : best;
      for (let i = 1; i < items.length; i++) {
        const k = keyFn ? callValue(keyFn, [items[i]], {}, line) : items[i];
        if (pyCompare(k, bestK, line) > 0) { best = items[i]; bestK = k; }
      }
      return best;
    },
    min: (args, kwargs, line) => {
      const items = args.length === 1 ? toIterable(args[0], line) : args;
      if (items.length === 0) {
        if (kwargs.default !== undefined) return kwargs.default;
        throw new PyError('ValueError', 'min() 参数为空序列', line);
      }
      const keyFn = kwargs.key || null;
      let best = items[0];
      let bestK = keyFn ? callValue(keyFn, [best], {}, line) : best;
      for (let i = 1; i < items.length; i++) {
        const k = keyFn ? callValue(keyFn, [items[i]], {}, line) : items[i];
        if (pyCompare(k, bestK, line) < 0) { best = items[i]; bestK = k; }
      }
      return best;
    },
    abs: (args) => Math.abs(Number(args[0])),
    round: (args) => {
      const num = Number(args[0]);
      if (args.length < 2) return Math.round(num);
      const factor = Math.pow(10, Math.trunc(Number(args[1])));
      return Math.round(num * factor) / factor;
    },
    pow: (args) => {
      const base = Number(args[0]);
      const exp = Number(args[1]);
      if (args.length >= 3) {
        const mod = Number(args[2]);
        return ((Math.pow(base, exp) % mod) + mod) % mod;
      }
      return Math.pow(base, exp);
    },
    divmod: (args, _kw, line) => {
      const a = Number(args[0]);
      const b = Number(args[1]);
      if (b === 0) throw new PyError('ZeroDivisionError', '除数不能为零', line);
      const q = Math.floor(a / b);
      return makeTuple([q, a - q * b]);
    },
    sorted: (args, kwargs, line) => {
      const items = toIterable(args[0], line).slice();
      const keyFn = kwargs.key || null;
      const rev = Boolean(kwargs.reverse);
      const decorated = items.map((item) => ({
        item,
        key: keyFn ? callValue(keyFn, [item], {}, line) : item,
      }));
      decorated.sort((a, b) => {
        const c = pyCompare(a.key, b.key, line);
        return rev ? -c : c;
      });
      return decorated.map((d) => d.item);
    },
    reversed: (args, _kw, line) => toIterable(args[0], line).slice().reverse(),
    any: (args, _kw, line) => toIterable(args[0], line).some(pyBool),
    all: (args, _kw, line) => toIterable(args[0], line).every(pyBool),
    chr: (args) => String.fromCodePoint(Math.trunc(Number(args[0]))),
    ord: (args) => String(args[0]).codePointAt(0),
    hex: (args) => {
      const n = Math.trunc(Number(args[0]));
      return n < 0 ? '-0x' + (-n).toString(16) : '0x' + n.toString(16);
    },
    bin: (args) => {
      const n = Math.trunc(Number(args[0]));
      return n < 0 ? '-0b' + (-n).toString(2) : '0b' + n.toString(2);
    },
    oct: (args) => {
      const n = Math.trunc(Number(args[0]));
      return n < 0 ? '-0o' + (-n).toString(8) : '0o' + n.toString(8);
    },
    format: (args) => pyFormatValue(args[0], args[1] || '', callValue),
    repr: (args) => pyRepr(args[0]),
    type: (args) => `<class '${pyTypeName(args[0])}'>`,
    isinstance: (args) => {
      const obj = args[0];
      const target = args[1];
      const checks = isTuple(target) ? target.items : [target];
      return checks.some((c) => {
        if (isClass(c) && isInstance(obj)) {
          let cur = obj.cls;
          while (cur) {
            if (cur === c) return true;
            cur = cur.bases[0] || null;
          }
          return false;
        }
        const tn = pyTypeName(obj);
        if (isFunc(c) && c.name === 'int') return tn === 'int' || tn === 'bool';
        if (isFunc(c)) return tn === c.name;
        return false;
      });
    },
    callable: (args) => isFunc(args[0]) || isClass(args[0]) || isBoundMethod(args[0]),
    input: (args) => {
      if (args.length > 0) appendOut(pyStr(args[0], callValue) + ' [演示输入: ""]\n');
      return '';
    },
    open: (args, kwargs, line) => {
      if (!vfsApi) {
        throw new PyError('OSError', '当前运行环境未连接虚拟文件系统', line);
      }
      const rawName = args.length > 0 ? args[0] : kwargs.file;
      if (typeof rawName !== 'string' || !rawName.trim()) {
        throw new PyError('TypeError', 'open() 的文件路径必须是字符串', line);
      }
      const rawMode = String(args.length > 1 ? args[1] : (kwargs.mode !== undefined ? kwargs.mode : 'r'));
      if (rawMode.includes('b')) {
        throw new PyError('UnsupportedFeature', '演示沙箱暂不支持二进制模式 (b)，请使用文本模式 ("r", "w", "a")', line);
      }
      const modeClean = rawMode.replace(/t/g, '');
      const validModes = new Set(['r', 'w', 'a', 'x', 'r+', 'w+', 'a+']);
      if (!validModes.has(modeClean)) {
        throw new PyError('ValueError', `不支持的文件打开模式: '${rawMode}'（支持 r, w, a, x, r+, w+, a+）`, line);
      }
      const encoding = String(kwargs.encoding !== undefined ? kwargs.encoding : (args[3] !== undefined ? args[3] : 'utf-8'));
      const resolved = resolveVfsPath(rawName, line);
      assertAllowedFileExt(resolved, line);

      const isReadable = modeClean.includes('r') || modeClean.includes('+');
      const isWritable = modeClean.includes('w') || modeClean.includes('a') || modeClean.includes('x') || modeClean.includes('+');
      const isAppend = modeClean.startsWith('a');
      const existing = vfsApi.getNode(resolved);

      if (existing && existing.type === 'folder') {
        throw new PyError('IsADirectoryError', `目标是一个目录: '${rawName}'`, line);
      }

      let content = '';
      let pos = 0;
      if (modeClean === 'r' || modeClean === 'r+') {
        if (!existing) {
          throw new PyError('FileNotFoundError', `找不到文件: '${rawName}'（解析路径：${resolved}）`, line);
        }
        content = typeof existing.content === 'string' ? existing.content : '';
        pos = 0;
      } else if (modeClean === 'x') {
        if (existing) {
          throw new PyError('FileExistsError', `文件已存在: '${rawName}'`, line);
        }
        content = '';
        pos = 0;
      } else if (modeClean === 'w' || modeClean === 'w+') {
        content = '';
        pos = 0;
      } else if (modeClean === 'a' || modeClean === 'a+') {
        content = existing && typeof existing.content === 'string' ? existing.content : '';
        pos = content.length;
      }

      const fileObj = {
        __pyType: 'file',
        __id: objIdSeq++,
        name: rawName,
        targetPath: resolved,
        mode: rawMode,
        encoding,
        closed: false,
        content,
        pos,
        readable: isReadable,
        writable: isWritable,
        isAppend,
        openLine: line,
        lastFlushedContent: (existing && typeof existing.content === 'string') ? existing.content : null,
      };
      // Create/truncate file immediately on open for w/x/a (missing) matching Python semantics
      if (modeClean === 'w' || modeClean === 'w+' || modeClean === 'x' || (isAppend && !existing)) {
        flushPyFile(fileObj, line, existing ? 'write' : 'create');
      }
      openFiles.push(fileObj);
      return fileObj;
    },
  };

  for (const [k, fn] of Object.entries(builtins)) {
    globalEnv.vars.set(k, nativeFunc(k, fn));
  }
  globalEnv.vars.set('__name__', '__main__');

  function getAttr(obj, attr, line) {
    if (isPyFile(obj)) {
      const assertOpen = (l) => {
        if (obj.closed) throw new PyError('ValueError', 'I/O operation on closed file.', l);
      };
      const fileProps = {
        closed: obj.closed,
        name: obj.name,
        mode: obj.mode,
        encoding: obj.encoding,
      };
      if (Object.prototype.hasOwnProperty.call(fileProps, attr)) return fileProps[attr];
      const fileMethods = {
        read: (a, _kw, l) => {
          assertOpen(l);
          if (!obj.readable) throw new PyError('UnsupportedOperation', `文件模式 '${obj.mode}' 不支持读取`, l);
          const size = a.length > 0 && a[0] !== null ? Math.trunc(Number(a[0])) : -1;
          let out;
          if (size < 0) {
            out = obj.content.slice(obj.pos);
            obj.pos = obj.content.length;
          } else {
            out = obj.content.slice(obj.pos, obj.pos + size);
            obj.pos += out.length;
          }
          if (recordTrace) {
            recordFileEvent({ op: 'read', path: obj.targetPath, name: basename(obj.targetPath), contentSnapshot: out }, l, globalEnv);
          }
          return out;
        },
        readline: (a, _kw, l) => {
          assertOpen(l);
          if (!obj.readable) throw new PyError('UnsupportedOperation', `文件模式 '${obj.mode}' 不支持读取`, l);
          if (obj.pos >= obj.content.length) return '';
          const size = a.length > 0 && a[0] !== null ? Math.trunc(Number(a[0])) : -1;
          const nlIdx = obj.content.indexOf('\n', obj.pos);
          let endIdx = nlIdx === -1 ? obj.content.length : nlIdx + 1;
          if (size >= 0 && endIdx - obj.pos > size) endIdx = obj.pos + size;
          const out = obj.content.slice(obj.pos, endIdx);
          obj.pos = endIdx;
          if (recordTrace) {
            recordFileEvent({ op: 'read', path: obj.targetPath, name: basename(obj.targetPath), contentSnapshot: out }, l, globalEnv);
          }
          return out;
        },
        readlines: (_a, _kw, l) => {
          assertOpen(l);
          if (!obj.readable) throw new PyError('UnsupportedOperation', `文件模式 '${obj.mode}' 不支持读取`, l);
          const lines = toIterable(obj, l);
          if (recordTrace) {
            recordFileEvent({ op: 'read', path: obj.targetPath, name: basename(obj.targetPath), contentSnapshot: obj.content }, l, globalEnv);
          }
          return lines;
        },
        write: (a, _kw, l) => {
          assertOpen(l);
          if (!obj.writable) throw new PyError('UnsupportedOperation', `文件模式 '${obj.mode}' 不支持写入`, l);
          if (typeof a[0] !== 'string') {
            throw new PyError('TypeError', `write() 参数必须是 str，而不是 '${pyTypeName(a[0])}'`, l);
          }
          const text = a[0];
          if (obj.isAppend) {
            obj.content += text;
            obj.pos = obj.content.length;
          } else {
            obj.content = obj.content.slice(0, obj.pos) + text + obj.content.slice(obj.pos + text.length);
            obj.pos += text.length;
          }
          flushPyFile(obj, l);
          return text.length;
        },
        writelines: (a, _kw, l) => {
          assertOpen(l);
          if (!obj.writable) throw new PyError('UnsupportedOperation', `文件模式 '${obj.mode}' 不支持写入`, l);
          const items = toIterable(a[0], l);
          let combined = '';
          for (const it of items) {
            if (typeof it !== 'string') {
              throw new PyError('TypeError', `writelines() 元素必须是 str，而不是 '${pyTypeName(it)}'`, l);
            }
            combined += it;
          }
          if (obj.isAppend) {
            obj.content += combined;
            obj.pos = obj.content.length;
          } else {
            obj.content = obj.content.slice(0, obj.pos) + combined + obj.content.slice(obj.pos + combined.length);
            obj.pos += combined.length;
          }
          flushPyFile(obj, l);
          return null;
        },
        flush: (_a, _kw, l) => {
          assertOpen(l);
          if (obj.writable) flushPyFile(obj, l);
          return null;
        },
        close: (_a, _kw, l) => {
          if (!obj.closed) {
            if (obj.writable) flushPyFile(obj, l);
            obj.closed = true;
          }
          return null;
        },
        seek: (a, _kw, l) => {
          assertOpen(l);
          const offset = Math.trunc(Number(a[0] ?? 0));
          const whence = Math.trunc(Number(a[1] ?? 0));
          if (whence === 0) obj.pos = Math.max(0, offset);
          else if (whence === 1) obj.pos = Math.max(0, obj.pos + offset);
          else if (whence === 2) obj.pos = Math.max(0, obj.content.length + offset);
          else throw new PyError('ValueError', `无效的 whence 值: ${whence}`, l);
          return obj.pos;
        },
        tell: (_a, _kw, l) => {
          assertOpen(l);
          return obj.pos;
        },
        readable: () => !obj.closed && obj.readable,
        writable: () => !obj.closed && obj.writable,
        __enter__: (_a, _kw, l) => {
          assertOpen(l);
          return obj;
        },
        __exit__: () => {
          if (!obj.closed) {
            if (obj.writable) flushPyFile(obj, line);
            obj.closed = true;
          }
          return false;
        },
      };
      if (Object.prototype.hasOwnProperty.call(fileMethods, attr)) {
        return nativeFunc(attr, fileMethods[attr]);
      }
      throw new PyError('AttributeError', `'TextIOWrapper' 对象没有属性 '${attr}'`, line);
    }
    if (isModule(obj)) {
      if (Object.prototype.hasOwnProperty.call(obj.attrs, attr)) return obj.attrs[attr];
      throw new PyError('AttributeError', `模块 '${obj.name}' 没有属性 '${attr}'`, line);
    }
    if (isFunc(obj)) {
      if (attr === '__name__') return obj.__name__ || obj.name;
      if (attr === '__doc__') return obj.__doc__ || null;
    }
    if (isInstance(obj)) {
      if (obj.attrs.has(attr)) return obj.attrs.get(attr);
      const m = findClassMethod(obj.cls, attr);
      if (m) return { __pyType: 'bound', func: m, self: obj };
      throw new PyError('AttributeError', `'${obj.cls.name}' 对象没有属性 '${attr}'`, line);
    }
    if (isClass(obj)) {
      if (obj.methods.has(attr)) return obj.methods.get(attr);
      throw new PyError('AttributeError', `类 '${obj.name}' 没有属性 '${attr}'`, line);
    }
    if (typeof obj === 'string') {
      const strMethods = {
        upper: () => obj.toUpperCase(),
        lower: () => obj.toLowerCase(),
        title: () => obj.replace(/\b\w/g, (c) => c.toUpperCase()),
        capitalize: () => (obj ? obj[0].toUpperCase() + obj.slice(1).toLowerCase() : ''),
        strip: (a) => (a.length ? trimChars(obj, a[0], true, true) : obj.trim()),
        lstrip: (a) => (a.length ? trimChars(obj, a[0], true, false) : obj.trimStart()),
        rstrip: (a) => (a.length ? trimChars(obj, a[0], false, true) : obj.trimEnd()),
        split: (a) => {
          if (a.length === 0 || a[0] === null) return obj.trim() ? obj.trim().split(/\s+/) : [];
          const sep = String(a[0]);
          if (a.length > 1) {
            const max = Math.trunc(Number(a[1]));
            const parts = obj.split(sep);
            return max >= 0 && parts.length > max + 1
              ? [...parts.slice(0, max), parts.slice(max).join(sep)]
              : parts;
          }
          return obj.split(sep);
        },
        splitlines: () => obj.split(/\r\n|\n|\r/),
        join: (a) => toIterable(a[0], line).map((x) => pyStr(x, callValue)).join(obj),
        replace: (a) => obj.split(String(a[0])).join(String(a[1])),
        find: (a) => obj.indexOf(String(a[0]), a[1] || 0),
        rfind: (a) => obj.lastIndexOf(String(a[0])),
        count: (a) => (String(a[0]) ? obj.split(String(a[0])).length - 1 : obj.length + 1),
        startswith: (a) => (isTuple(a[0]) ? a[0].items.some((p) => obj.startsWith(p)) : obj.startsWith(String(a[0]))),
        endswith: (a) => (isTuple(a[0]) ? a[0].items.some((p) => obj.endsWith(p)) : obj.endsWith(String(a[0]))),
        isdigit: () => /^\d+$/.test(obj),
        isalpha: () => /^[A-Za-z]+$/.test(obj),
        isalnum: () => /^[A-Za-z0-9]+$/.test(obj),
        isspace: () => /^\s+$/.test(obj),
        isupper: () => obj === obj.toUpperCase() && /[A-Z]/.test(obj),
        islower: () => obj === obj.toLowerCase() && /[a-z]/.test(obj),
        center: (a) => padStr(obj, Math.trunc(Number(a[0])), a[1] || ' ', 'center'),
        ljust: (a) => padStr(obj, Math.trunc(Number(a[0])), a[1] || ' ', 'left'),
        rjust: (a) => padStr(obj, Math.trunc(Number(a[0])), a[1] || ' ', 'right'),
        zfill: (a) => {
          const w = Math.trunc(Number(a[0]));
          if (obj.startsWith('-') || obj.startsWith('+')) {
            return obj[0] + obj.slice(1).padStart(Math.max(0, w - 1), '0');
          }
          return obj.padStart(w, '0');
        },
        format: (a, kw) => {
          let autoIdx = 0;
          return obj.replace(/\{\{|\}\}|\{([^}:]*)(?::([^}]*))?\}/g, (match, field, spec) => {
            if (match === '{{') return '{';
            if (match === '}}') return '}';
            let val;
            if (field === '') val = a[autoIdx++];
            else if (/^\d+$/.test(field)) val = a[parseInt(field, 10)];
            else val = kw[field];
            return pyFormatValue(val, spec || '', callValue);
          });
        },
      };
      if (Object.prototype.hasOwnProperty.call(strMethods, attr)) {
        return nativeFunc(`str.${attr}`, strMethods[attr]);
      }
    }
    if (Array.isArray(obj)) {
      const listMethods = {
        append: (a) => { obj.push(a[0]); return null; },
        extend: (a) => { obj.push(...toIterable(a[0], line)); return null; },
        insert: (a) => {
          let idx = Math.trunc(Number(a[0]));
          if (idx < 0) idx = Math.max(0, obj.length + idx);
          obj.splice(idx, 0, a[1]);
          return null;
        },
        pop: (a) => {
          if (obj.length === 0) throw new PyError('IndexError', 'pop from empty list', line);
          let idx = a.length > 0 ? Math.trunc(Number(a[0])) : obj.length - 1;
          if (idx < 0) idx += obj.length;
          return obj.splice(idx, 1)[0];
        },
        remove: (a) => {
          const idx = obj.findIndex((x) => pyEq(x, a[0]));
          if (idx === -1) throw new PyError('ValueError', 'list.remove(x): 元素不在列表中', line);
          obj.splice(idx, 1);
          return null;
        },
        clear: () => { obj.length = 0; return null; },
        copy: () => obj.slice(),
        reverse: () => { obj.reverse(); return null; },
        count: (a) => obj.filter((x) => pyEq(x, a[0])).length,
        index: (a) => {
          const idx = obj.findIndex((x) => pyEq(x, a[0]));
          if (idx === -1) throw new PyError('ValueError', '元素不在列表中', line);
          return idx;
        },
        sort: (_a, kw) => {
          const keyFn = kw.key || null;
          const rev = Boolean(kw.reverse);
          const dec = obj.map((item) => ({ item, key: keyFn ? callValue(keyFn, [item], {}, line) : item }));
          dec.sort((x, y) => (rev ? -pyCompare(x.key, y.key, line) : pyCompare(x.key, y.key, line)));
          for (let i = 0; i < dec.length; i++) obj[i] = dec[i].item;
          return null;
        },
      };
      if (Object.prototype.hasOwnProperty.call(listMethods, attr)) {
        return nativeFunc(`list.${attr}`, listMethods[attr]);
      }
    }
    if (isTuple(obj)) {
      if (attr === 'count') return nativeFunc('tuple.count', (a) => obj.items.filter((x) => pyEq(x, a[0])).length);
      if (attr === 'index') return nativeFunc('tuple.index', (a) => obj.items.findIndex((x) => pyEq(x, a[0])));
    }
    if (isDict(obj)) {
      const dictMethods = {
        get: (a) => {
          const k = dictKeyOf(a[0], line);
          return obj.map.has(k) ? obj.map.get(k).value : (a.length > 1 ? a[1] : null);
        },
        keys: () => Array.from(obj.map.values(), (e) => e.key),
        values: () => Array.from(obj.map.values(), (e) => e.value),
        items: () => Array.from(obj.map.values(), (e) => makeTuple([e.key, e.value])),
        pop: (a) => {
          const k = dictKeyOf(a[0], line);
          if (obj.map.has(k)) {
            const val = obj.map.get(k).value;
            obj.map.delete(k);
            return val;
          }
          if (a.length > 1) return a[1];
          throw new PyError('KeyError', pyRepr(a[0]), line);
        },
        setdefault: (a) => {
          const k = dictKeyOf(a[0], line);
          if (!obj.map.has(k)) obj.map.set(k, { key: a[0], value: a.length > 1 ? a[1] : null });
          return obj.map.get(k).value;
        },
        update: (a, kw) => {
          if (a.length > 0 && isDict(a[0])) {
            for (const [k, e] of a[0].map.entries()) obj.map.set(k, { key: e.key, value: e.value });
          }
          for (const [k, v] of Object.entries(kw)) obj.map.set(dictKeyOf(k, line), { key: k, value: v });
          return null;
        },
        clear: () => { obj.map.clear(); return null; },
        copy: () => {
          const c = makeDict();
          for (const [k, e] of obj.map.entries()) c.map.set(k, { key: e.key, value: e.value });
          return c;
        },
        most_common: (a) => {
          const entries = Array.from(obj.map.values(), (e) => makeTuple([e.key, e.value]));
          entries.sort((x, y) => Number(y.items[1]) - Number(x.items[1]));
          return a.length > 0 ? entries.slice(0, Math.trunc(Number(a[0]))) : entries;
        },
      };
      if (Object.prototype.hasOwnProperty.call(dictMethods, attr)) {
        return nativeFunc(`dict.${attr}`, dictMethods[attr]);
      }
    }
    if (isSet(obj)) {
      const setMethods = {
        add: (a) => { obj.map.set(dictKeyOf(a[0], line), a[0]); return null; },
        remove: (a) => {
          const k = dictKeyOf(a[0], line);
          if (!obj.map.has(k)) throw new PyError('KeyError', pyRepr(a[0]), line);
          obj.map.delete(k);
          return null;
        },
        discard: (a) => { obj.map.delete(dictKeyOf(a[0], line)); return null; },
        clear: () => { obj.map.clear(); return null; },
        copy: () => makeSet(obj.map.values()),
        union: (a) => makeSet([...obj.map.values(), ...toIterable(a[0], line)]),
        intersection: (a) => {
          const other = makeSet(toIterable(a[0], line));
          return makeSet(Array.from(obj.map.entries()).filter(([k]) => other.map.has(k)).map(([, v]) => v));
        },
        difference: (a) => {
          const other = makeSet(toIterable(a[0], line));
          return makeSet(Array.from(obj.map.entries()).filter(([k]) => !other.map.has(k)).map(([, v]) => v));
        },
      };
      if (Object.prototype.hasOwnProperty.call(setMethods, attr)) {
        return nativeFunc(`set.${attr}`, setMethods[attr]);
      }
    }
    throw new PyError('AttributeError', `'${pyTypeName(obj)}' 对象没有属性 '${attr}'`, line);
  }

  function trimChars(s, chars, start, end) {
    let a = 0;
    let b = s.length;
    if (start) while (a < b && chars.includes(s[a])) a++;
    if (end) while (b > a && chars.includes(s[b - 1])) b--;
    return s.slice(a, b);
  }

  function padStr(s, width, fill, mode) {
    const ch = String(fill || ' ')[0] || ' ';
    if (s.length >= width) return s;
    const pad = width - s.length;
    if (mode === 'left') return s + ch.repeat(pad);
    if (mode === 'right') return ch.repeat(pad) + s;
    const left = Math.floor(pad / 2);
    return ch.repeat(left) + s + ch.repeat(pad - left);
  }

  function sliceSeq(seq, sliceObj) {
    const len = seq.length;
    const step = sliceObj.step === null ? 1 : Math.trunc(Number(sliceObj.step));
    if (step === 0) throw new PyError('ValueError', '切片步长不能为零');
    let start;
    let stop;
    if (step > 0) {
      start = sliceObj.lower === null ? 0 : Math.trunc(Number(sliceObj.lower));
      stop = sliceObj.upper === null ? len : Math.trunc(Number(sliceObj.upper));
      if (start < 0) start = Math.max(0, start + len);
      if (stop < 0) stop = Math.max(0, stop + len);
      start = Math.min(len, start);
      stop = Math.min(len, stop);
      const out = [];
      for (let i = start; i < stop; i += step) out.push(seq[i]);
      return out;
    } else {
      start = sliceObj.lower === null ? len - 1 : Math.trunc(Number(sliceObj.lower));
      stop = sliceObj.upper === null ? -1 : Math.trunc(Number(sliceObj.upper));
      if (start < 0) start = Math.max(-1, start + len);
      if (sliceObj.upper !== null && stop < 0) stop = Math.max(-1, stop + len);
      start = Math.min(len - 1, start);
      stop = Math.max(-1, stop);
      const out = [];
      for (let i = start; i > stop; i += step) out.push(seq[i]);
      return out;
    }
  }

  function assignTarget(target, value, env, line) {
    if (target.type === 'Name') {
      envSet(env, target.name, value);
      return;
    }
    if (target.type === 'Attribute') {
      const obj = evalExpr(target.value, env);
      if (isInstance(obj)) {
        obj.attrs.set(target.attr, value);
        return;
      }
      throw new PyError('AttributeError', `无法给 '${pyTypeName(obj)}' 设置属性 '${target.attr}'`, line);
    }
    if (target.type === 'Subscript') {
      const obj = evalExpr(target.value, env);
      const key = evalExpr(target.slice, env);
      if (Array.isArray(obj)) {
        let idx = Math.trunc(Number(key));
        if (idx < 0) idx += obj.length;
        if (idx < 0 || idx >= obj.length) throw new PyError('IndexError', '列表索引越界', line);
        obj[idx] = value;
        return;
      }
      if (isDict(obj)) {
        obj.map.set(dictKeyOf(key, line), { key, value });
        return;
      }
      throw new PyError('TypeError', `'${pyTypeName(obj)}' 对象不支持下标赋值`, line);
    }
    if (target.type === 'Tuple' || target.type === 'List') {
      const items = toIterable(value, line);
      const starIdx = target.items.findIndex((t) => t.type === 'Starred');
      if (starIdx === -1) {
        if (items.length !== target.items.length) {
          throw new PyError('ValueError', `解包元素数量不匹配：预期 ${target.items.length}，实际 ${items.length}`, line);
        }
        for (let i = 0; i < target.items.length; i++) {
          assignTarget(target.items[i], items[i], env, line);
        }
      } else {
        const afterCount = target.items.length - starIdx - 1;
        for (let i = 0; i < starIdx; i++) assignTarget(target.items[i], items[i], env, line);
        const midEnd = Math.max(starIdx, items.length - afterCount);
        assignTarget(target.items[starIdx].value, items.slice(starIdx, midEnd), env, line);
        for (let i = 0; i < afterCount; i++) {
          assignTarget(target.items[starIdx + 1 + i], items[midEnd + i], env, line);
        }
      }
      return;
    }
    throw new PyError('SyntaxError', '无效的赋值目标', line);
  }

  function evalBinOp(op, l, r, line) {
    if (op === '+') {
      if (typeof l === 'string' && typeof r === 'string') return l + r;
      if (Array.isArray(l) && Array.isArray(r)) return [...l, ...r];
      if (isTuple(l) && isTuple(r)) return makeTuple([...l.items, ...r.items]);
      if ((typeof l === 'number' || typeof l === 'boolean') && (typeof r === 'number' || typeof r === 'boolean')) {
        return Number(l) + Number(r);
      }
      throw new PyError('TypeError', `不支持 '${pyTypeName(l)}' + '${pyTypeName(r)}'`, line);
    }
    if (op === '-') {
      if (isSet(l) && isSet(r)) {
        return makeSet(Array.from(l.map.entries()).filter(([k]) => !r.map.has(k)).map(([, v]) => v));
      }
      return Number(l) - Number(r);
    }
    if (op === '*') {
      if (typeof l === 'string' && typeof r === 'number') return l.repeat(Math.max(0, Math.trunc(r)));
      if (typeof l === 'number' && typeof r === 'string') return r.repeat(Math.max(0, Math.trunc(l)));
      if (Array.isArray(l) && typeof r === 'number') {
        const res = [];
        for (let i = 0; i < Math.max(0, Math.trunc(r)); i++) res.push(...l);
        return res;
      }
      if (typeof l === 'number' && Array.isArray(r)) {
        const res = [];
        for (let i = 0; i < Math.max(0, Math.trunc(l)); i++) res.push(...r);
        return res;
      }
      return Number(l) * Number(r);
    }
    if (op === '/') {
      const rv = Number(r);
      if (rv === 0) throw new PyError('ZeroDivisionError', '除数不能为零', line);
      return Number(l) / rv;
    }
    if (op === '//') {
      const rv = Number(r);
      if (rv === 0) throw new PyError('ZeroDivisionError', '除数不能为零', line);
      return Math.floor(Number(l) / rv);
    }
    if (op === '%') {
      if (typeof l === 'string') {
        const vals = isTuple(r) ? r.items : [r];
        let idx = 0;
        return l.replace(/%(?:\.(\d+))?([dfsx%])/g, (_m, prec, t) => {
          if (t === '%') return '%';
          const v = vals[idx++];
          if (t === 's') return pyStr(v, callValue);
          if (t === 'd') return String(Math.trunc(Number(v)));
          if (t === 'f') return Number(v).toFixed(prec !== undefined ? parseInt(prec, 10) : 6);
          if (t === 'x') return Math.trunc(Number(v)).toString(16);
          return pyStr(v, callValue);
        });
      }
      const rv = Number(r);
      if (rv === 0) throw new PyError('ZeroDivisionError', '除数不能为零', line);
      const lv = Number(l);
      return lv - Math.floor(lv / rv) * rv;
    }
    if (op === '**') return Math.pow(Number(l), Number(r));
    if (op === '&') {
      if (isSet(l) && isSet(r)) {
        return makeSet(Array.from(l.map.entries()).filter(([k]) => r.map.has(k)).map(([, v]) => v));
      }
      return Math.trunc(Number(l)) & Math.trunc(Number(r));
    }
    if (op === '|') {
      if (isSet(l) && isSet(r)) return makeSet([...l.map.values(), ...r.map.values()]);
      if (isDict(l) && isDict(r)) {
        const d = makeDict();
        for (const [k, e] of l.map.entries()) d.map.set(k, { key: e.key, value: e.value });
        for (const [k, e] of r.map.entries()) d.map.set(k, { key: e.key, value: e.value });
        return d;
      }
      return Math.trunc(Number(l)) | Math.trunc(Number(r));
    }
    if (op === '^') return Math.trunc(Number(l)) ^ Math.trunc(Number(r));
    if (op === '<<') return Math.trunc(Number(l)) << Math.trunc(Number(r));
    if (op === '>>') return Math.trunc(Number(l)) >> Math.trunc(Number(r));
    throw new PyError('UnsupportedFeature', `暂不支持运算符 '${op}'`, line);
  }

  function runComp(clauses, idx, env, emit, line) {
    if (idx >= clauses.length) {
      emit(env);
      return;
    }
    const c = clauses[idx];
    const items = toIterable(evalExpr(c.iter, env), line);
    for (const item of items) {
      tick(line);
      const subEnv = makeEnv(env, false);
      assignTarget(c.target, item, subEnv, line);
      if (c.ifs.every((cond) => pyBool(evalExpr(cond, subEnv)))) {
        runComp(clauses, idx + 1, subEnv, emit, line);
      }
    }
  }

  function evalExpr(node, env) {
    tick(node.line);
    switch (node.type) {
      case 'Literal':
        return node.value;
      case 'Name':
        return envGet(env, node.name, node.line);
      case 'FString': {
        let out = '';
        for (const p of node.parts) {
          if (p.kind === 'str') {
            out += p.value;
          } else {
            const exprAst = parsePython(lexPython(p.expr));
            const exprNode = exprAst.body[0]?.type === 'ExprStmt' ? exprAst.body[0].expr : null;
            if (!exprNode) throw new PyError('SyntaxError', `无效的 f-string 表达式: ${p.expr}`, node.line);
            const val = evalExpr(exprNode, env);
            if (p.debugLabel) out += p.debugLabel;
            if (p.conv === 'r' || (p.debugLabel && !p.conv)) {
              out += pyFormatValue(pyRepr(val), p.spec, callValue);
            } else {
              out += pyFormatValue(val, p.spec, callValue);
            }
          }
        }
        return out;
      }
      case 'List': {
        const res = [];
        for (const it of node.items) {
          if (it.type === 'Starred') res.push(...toIterable(evalExpr(it.value, env), node.line));
          else res.push(evalExpr(it, env));
        }
        return res;
      }
      case 'Tuple': {
        const res = [];
        for (const it of node.items) {
          if (it.type === 'Starred') res.push(...toIterable(evalExpr(it.value, env), node.line));
          else res.push(evalExpr(it, env));
        }
        return makeTuple(res);
      }
      case 'Set':
        return makeSet(node.items.map((it) => evalExpr(it, env)));
      case 'Dict': {
        const d = makeDict();
        for (const e of node.entries) {
          const k = evalExpr(e.key, env);
          const v = evalExpr(e.value, env);
          d.map.set(dictKeyOf(k, node.line), { key: k, value: v });
        }
        return d;
      }
      case 'ListComp': {
        const res = [];
        runComp(node.clauses, 0, env, (sub) => res.push(evalExpr(node.elt, sub)), node.line);
        return res;
      }
      case 'SetComp': {
        const res = [];
        runComp(node.clauses, 0, env, (sub) => res.push(evalExpr(node.elt, sub)), node.line);
        return makeSet(res);
      }
      case 'DictComp': {
        const d = makeDict();
        runComp(
          node.clauses,
          0,
          env,
          (sub) => {
            const k = evalExpr(node.key, sub);
            const v = evalExpr(node.value, sub);
            d.map.set(dictKeyOf(k, node.line), { key: k, value: v });
          },
          node.line
        );
        return d;
      }
      case 'UnaryOp': {
        const v = evalExpr(node.operand, env);
        if (node.op === 'not') return !pyBool(v);
        if (node.op === '-') return -Number(v);
        if (node.op === '+') return +Number(v);
        if (node.op === '~') return ~Math.trunc(Number(v));
        return v;
      }
      case 'BinOp':
        return evalBinOp(node.op, evalExpr(node.left, env), evalExpr(node.right, env), node.line);
      case 'BoolOp': {
        const l = evalExpr(node.left, env);
        if (node.op === 'and') return pyBool(l) ? evalExpr(node.right, env) : l;
        return pyBool(l) ? l : evalExpr(node.right, env);
      }
      case 'Compare': {
        let left = evalExpr(node.left, env);
        for (let i = 0; i < node.ops.length; i++) {
          const op = node.ops[i];
          const right = evalExpr(node.comparators[i], env);
          let ok = false;
          if (op === '==') ok = pyEq(left, right);
          else if (op === '!=') ok = !pyEq(left, right);
          else if (op === '<') ok = pyCompare(left, right, node.line) < 0;
          else if (op === '<=') ok = pyCompare(left, right, node.line) <= 0;
          else if (op === '>') ok = pyCompare(left, right, node.line) > 0;
          else if (op === '>=') ok = pyCompare(left, right, node.line) >= 0;
          else if (op === 'in') ok = pyContains(right, left, node.line);
          else if (op === 'not in') ok = !pyContains(right, left, node.line);
          else if (op === 'is') ok = left === right;
          else if (op === 'is not') ok = left !== right;
          if (!ok) return false;
          left = right;
        }
        return true;
      }
      case 'IfExp':
        return pyBool(evalExpr(node.test, env)) ? evalExpr(node.body, env) : evalExpr(node.orelse, env);
      case 'Lambda': {
        const params = node.params.map((p) => ({
          name: p.name,
          kind: p.kind,
          defaultValue: p.defaultExpr ? evalExpr(p.defaultExpr, env) : undefined,
        }));
        return {
          __pyType: 'func',
          __id: objIdSeq++,
          name: '<lambda>',
          params,
          body: [{ type: 'Return', value: node.bodyExpr, line: node.line }],
          closure: env,
          isNative: false,
        };
      }
      case 'Attribute':
        return getAttr(evalExpr(node.value, env), node.attr, node.line);
      case 'Subscript': {
        const obj = evalExpr(node.value, env);
        if (node.slice.type === 'Slice') {
          const sl = {
            lower: node.slice.lower ? evalExpr(node.slice.lower, env) : null,
            upper: node.slice.upper ? evalExpr(node.slice.upper, env) : null,
            step: node.slice.step ? evalExpr(node.slice.step, env) : null,
          };
          if (typeof obj === 'string') return sliceSeq(Array.from(obj), sl).join('');
          if (Array.isArray(obj)) return sliceSeq(obj, sl);
          if (isTuple(obj)) return makeTuple(sliceSeq(obj.items, sl));
          throw new PyError('TypeError', `'${pyTypeName(obj)}' 对象不支持切片`, node.line);
        }
        const idxVal = evalExpr(node.slice, env);
        if (typeof obj === 'string') {
          const chars = Array.from(obj);
          let i = Math.trunc(Number(idxVal));
          if (i < 0) i += chars.length;
          if (i < 0 || i >= chars.length) throw new PyError('IndexError', '字符串索引越界', node.line);
          return chars[i];
        }
        if (Array.isArray(obj)) {
          let i = Math.trunc(Number(idxVal));
          if (i < 0) i += obj.length;
          if (i < 0 || i >= obj.length) throw new PyError('IndexError', '列表索引越界', node.line);
          return obj[i];
        }
        if (isTuple(obj)) {
          let i = Math.trunc(Number(idxVal));
          if (i < 0) i += obj.items.length;
          if (i < 0 || i >= obj.items.length) throw new PyError('IndexError', '元组索引越界', node.line);
          return obj.items[i];
        }
        if (isDict(obj)) {
          const k = dictKeyOf(idxVal, node.line);
          if (obj.map.has(k)) return obj.map.get(k).value;
          if (obj.__isCounter) return 0;
          if (obj.__defaultFactory) {
            const v = callValue(obj.__defaultFactory, [], {}, node.line);
            obj.map.set(k, { key: idxVal, value: v });
            return v;
          }
          throw new PyError('KeyError', pyRepr(idxVal), node.line);
        }
        throw new PyError('TypeError', `'${pyTypeName(obj)}' 对象不支持下标访问`, node.line);
      }
      case 'Call': {
        const callee = evalExpr(node.callee, env);
        const args = node.args.map((a) => evalExpr(a, env));
        for (const sa of node.starArgs) args.push(...toIterable(evalExpr(sa, env), node.line));
        const kwargs = {};
        for (const kw of node.kwargs) kwargs[kw.name] = evalExpr(kw.value, env);
        for (const kws of node.kwStarArgs) {
          const d = evalExpr(kws, env);
          if (isDict(d)) {
            for (const entry of d.map.values()) kwargs[String(entry.key)] = entry.value;
          }
        }
        return callValue(callee, args, kwargs, node.line);
      }
      default:
        throw new PyError('UnsupportedFeature', `暂不支持表达式类型: ${node.type}`, node.line);
    }
  }

  function execBlock(stmts, env) {
    for (const st of stmts) {
      tick(st.line);
      switch (st.type) {
        case 'Pass':
          break;
        case 'Global':
          st.names.forEach((n) => env.globals.add(n));
          break;
        case 'Nonlocal':
          st.names.forEach((n) => env.nonlocals.add(n));
          break;
        case 'ExprStmt': {
          const prevTraceLen = recordTrace ? trace.length : 0;
          evalExpr(st.expr, env);
          if (recordTrace && (pendingStdout || pendingFileEvent || trace.length === prevTraceLen)) {
            pushTrace({ line: st.line, event: 'exec', label: '执行语句', env });
          }
          break;
        }
        case 'Assign': {
          const names = recordTrace
            ? Array.from(new Set(st.targets.flatMap((t) => collectTargetNames(t))))
            : [];
          const prevMap = recordTrace ? new Map(names.map((n) => [n, readEnvVarRaw(env, n)])) : null;
          const val = evalExpr(st.value, env);
          for (const tgt of st.targets) assignTarget(tgt, val, env, st.line);
          if (recordTrace) {
            const changedVars = names.map((n) => {
              const prev = prevMap.get(n);
              const cur = readEnvVarRaw(env, n);
              const curVal = cur.found ? cur.value : val;
              return {
                name: n,
                value: formatTraceVal(curVal),
                prevValue: prev && prev.found ? formatTraceVal(prev.value) : null,
                type: traceTypeName(curVal),
                isNew: !prev || !prev.found,
              };
            });
            const summary = changedVars.slice(0, 2).map((c) => `${c.name} = ${c.value}`).join(', ');
            pushTrace({
              line: st.line,
              event: pendingFileEvent && pendingFileEvent.op === 'read' ? 'file_read' : 'assign',
              label: pendingFileEvent && pendingFileEvent.op === 'read'
                ? `读取 ${pendingFileEvent.name} → ${summary || '数据'}`
                : (summary || '变量赋值'),
              env,
              changedVars,
            });
          }
          break;
        }
        case 'AugAssign': {
          const names = recordTrace ? Array.from(new Set(collectTargetNames(st.target))) : [];
          const prevMap = recordTrace ? new Map(names.map((n) => [n, readEnvVarRaw(env, n)])) : null;
          const cur = evalExpr(st.target, env);
          const rhs = evalExpr(st.value, env);
          const next = evalBinOp(st.op, cur, rhs, st.line);
          assignTarget(st.target, next, env, st.line);
          if (recordTrace) {
            const changedVars = names.map((n) => {
              const prev = prevMap.get(n);
              const after = readEnvVarRaw(env, n);
              const afterVal = after.found ? after.value : next;
              return {
                name: n,
                value: formatTraceVal(afterVal),
                prevValue: prev && prev.found ? formatTraceVal(prev.value) : null,
                type: traceTypeName(afterVal),
                isNew: !prev || !prev.found,
              };
            });
            const primary = changedVars[0];
            pushTrace({
              line: st.line,
              event: 'assign',
              label: primary
                ? `${primary.name} ${st.op}= ${formatTraceVal(rhs)} → ${primary.value}`
                : `复合赋值 ${st.op}=`,
              env,
              changedVars,
            });
          }
          break;
        }
        case 'Return': {
          const retVal = st.value ? evalExpr(st.value, env) : null;
          if (recordTrace) {
            pushTrace({
              line: st.line,
              event: 'return',
              label: `返回 ${formatTraceVal(retVal)}`,
              env,
            });
          }
          throw new ReturnSignal(retVal);
        }
        case 'Break':
          if (recordTrace) pushTrace({ line: st.line, event: 'branch', label: '跳出循环 (break)', env });
          throw new BreakSignal();
        case 'Continue':
          if (recordTrace) pushTrace({ line: st.line, event: 'branch', label: '继续下一轮 (continue)', env });
          throw new ContinueSignal();
        case 'If': {
          const firstOk = pyBool(evalExpr(st.test, env));
          if (firstOk) {
            if (recordTrace) pushTrace({ line: st.line, event: 'branch', label: '条件为真 · 进入 if 分支', env });
            execBlock(st.body, env);
          } else {
            let matched = false;
            for (const e of st.elifs) {
              if (pyBool(evalExpr(e.test, env))) {
                if (recordTrace) pushTrace({ line: e.line || st.line, event: 'branch', label: '条件为真 · 进入 elif 分支', env });
                execBlock(e.body, env);
                matched = true;
                break;
              }
            }
            if (!matched) {
              if (recordTrace) {
                pushTrace({
                  line: st.line,
                  event: 'branch',
                  label: st.elseBody.length > 0 ? '条件为假 · 进入 else 分支' : '条件为假 · 跳过分支',
                  env,
                });
              }
              execBlock(st.elseBody, env);
            }
          }
          break;
        }
        case 'For': {
          const items = toIterable(evalExpr(st.iter, env), st.line);
          const names = recordTrace ? Array.from(new Set(collectTargetNames(st.target))) : [];
          let broke = false;
          for (const item of items) {
            tick(st.line);
            const prevMap = recordTrace ? new Map(names.map((n) => [n, readEnvVarRaw(env, n)])) : null;
            assignTarget(st.target, item, env, st.line);
            if (recordTrace) {
              const changedVars = names.map((n) => {
                const prev = prevMap.get(n);
                const cur = readEnvVarRaw(env, n);
                const curVal = cur.found ? cur.value : item;
                return {
                  name: n,
                  value: formatTraceVal(curVal),
                  prevValue: prev && prev.found ? formatTraceVal(prev.value) : null,
                  type: traceTypeName(curVal),
                  isNew: !prev || !prev.found,
                };
              });
              const iterDesc = changedVars.slice(0, 2).map((c) => `${c.name} = ${c.value}`).join(', ');
              pushTrace({
                line: st.line,
                event: 'branch',
                label: iterDesc ? `进入循环: ${iterDesc}` : '进入循环迭代',
                env,
                changedVars,
              });
            }
            try {
              execBlock(st.body, env);
            } catch (sig) {
              if (sig instanceof BreakSignal) { broke = true; break; }
              if (sig instanceof ContinueSignal) continue;
              throw sig;
            }
          }
          if (!broke) execBlock(st.elseBody, env);
          break;
        }
        case 'While': {
          let broke = false;
          while (pyBool(evalExpr(st.test, env))) {
            tick(st.line);
            if (recordTrace) pushTrace({ line: st.line, event: 'branch', label: '循环条件为真 · 继续执行', env });
            try {
              execBlock(st.body, env);
            } catch (sig) {
              if (sig instanceof BreakSignal) { broke = true; break; }
              if (sig instanceof ContinueSignal) continue;
              throw sig;
            }
          }
          if (!broke) execBlock(st.elseBody, env);
          break;
        }
        case 'FunctionDef': {
          const params = st.params.map((p) => ({
            name: p.name,
            kind: p.kind,
            defaultValue: p.defaultExpr ? evalExpr(p.defaultExpr, env) : undefined,
          }));
          let fn = {
            __pyType: 'func',
            __id: objIdSeq++,
            name: st.name,
            __name__: st.name,
            defLine: st.line,
            params,
            body: st.body,
            closure: env,
            isNative: false,
          };
          // Apply decorators bottom-up
          for (let i = st.decorators.length - 1; i >= 0; i--) {
            const dec = evalExpr(st.decorators[i], env);
            fn = callValue(dec, [fn], {}, st.line);
          }
          envSet(env, st.name, fn);
          if (recordTrace) {
            pushTrace({
              line: st.line,
              event: 'assign',
              label: `定义函数 ${st.name}()`,
              env,
              changedVars: [{
                name: st.name,
                value: `<function ${st.name}>`,
                prevValue: null,
                type: 'function',
                isNew: true,
              }],
            });
          }
          break;
        }
        case 'ClassDef': {
          const bases = st.bases.map((b) => evalExpr(b, env));
          const clsEnv = makeEnv(env, false);
          execBlock(st.body, clsEnv);
          let cls = {
            __pyType: 'class',
            __id: objIdSeq++,
            name: st.name,
            bases,
            methods: new Map(clsEnv.vars),
          };
          for (let i = st.decorators.length - 1; i >= 0; i--) {
            const dec = evalExpr(st.decorators[i], env);
            cls = callValue(dec, [cls], {}, st.line);
          }
          envSet(env, st.name, cls);
          if (recordTrace) {
            pushTrace({ line: st.line, event: 'assign', label: `定义类 ${st.name}`, env });
          }
          break;
        }
        case 'Assert': {
          if (!pyBool(evalExpr(st.test, env))) {
            const msg = st.msg ? pyStr(evalExpr(st.msg, env), callValue) : '断言失败';
            throw new PyError('AssertionError', msg, st.line);
          }
          break;
        }
        case 'Raise': {
          if (st.exc) {
            const val = evalExpr(st.exc, env);
            throw new PyError('Exception', pyStr(val, callValue), st.line);
          }
          throw new PyError('RuntimeError', '手动抛出异常', st.line);
        }
        case 'Try': {
          const matchesExc = (handler, err) => {
            if (!handler.excType) return true;
            if (handler.excType.type === 'Name') {
              const target = handler.excType.name;
              if (target === 'Exception' || target === 'BaseException') return true;
              if (target === err.pyTypeName) return true;
              if (target === 'OSError' && ['FileNotFoundError', 'FileExistsError', 'IsADirectoryError', 'UnsupportedOperation'].includes(err.pyTypeName)) {
                return true;
              }
              return false;
            }
            if (handler.excType.type === 'Tuple') {
              return handler.excType.elts.some((el) => el.type === 'Name' && (
                el.name === 'Exception' || el.name === 'BaseException' || el.name === err.pyTypeName ||
                (el.name === 'OSError' && ['FileNotFoundError', 'FileExistsError', 'IsADirectoryError'].includes(err.pyTypeName))
              ));
            }
            return true;
          };
          try {
            execBlock(st.body, env);
            execBlock(st.elseBody, env);
          } catch (err) {
            if (err instanceof ReturnSignal || err instanceof BreakSignal || err instanceof ContinueSignal) {
              throw err;
            }
            const h = st.handlers.find((cand) => matchesExc(cand, err));
            if (!h) throw err;
            if (h.excName) envSet(env, h.excName, err.message || String(err));
            if (recordTrace) {
              pushTrace({ line: st.line, event: 'branch', label: `捕获异常 · ${err.pyTypeName}`, env });
            }
            execBlock(h.body, env);
          } finally {
            execBlock(st.finallyBody, env);
          }
          break;
        }
        case 'Del': {
          for (const t of st.targets) {
            if (t.type === 'Name') env.vars.delete(t.name);
            else if (t.type === 'Subscript') {
              const obj = evalExpr(t.value, env);
              const k = evalExpr(t.slice, env);
              if (Array.isArray(obj)) obj.splice(Math.trunc(Number(k)), 1);
              else if (isDict(obj)) obj.map.delete(dictKeyOf(k, st.line));
            }
          }
          break;
        }
        case 'With': {
          const entered = [];
          try {
            for (const it of st.items) {
              const ctxObj = evalExpr(it.ctx, env);
              let val = ctxObj;
              if (isPyFile(ctxObj)) {
                val = callValue(getAttr(ctxObj, '__enter__', st.line), [], {}, st.line);
                entered.push(ctxObj);
              } else if (isInstance(ctxObj)) {
                const enterFn = findClassMethod(ctxObj.cls, '__enter__');
                if (enterFn) val = callValue(enterFn, [ctxObj], {}, st.line);
                entered.push(ctxObj);
              }
              if (it.alias) assignTarget(it.alias, val, env, st.line);
              if (recordTrace) {
                const label = isPyFile(ctxObj)
                  ? `打开文件 ${basename(ctxObj.targetPath)} (${ctxObj.mode})`
                  : '进入 with 上下文';
                const aliasNames = it.alias ? collectTargetNames(it.alias) : [];
                const changedVars = aliasNames.map((n) => ({
                  name: n,
                  value: formatTraceVal(val),
                  prevValue: null,
                  type: traceTypeName(val),
                  isNew: true,
                }));
                pushTrace({
                  line: st.line,
                  event: isPyFile(ctxObj) && (ctxObj.mode.includes('w') || ctxObj.mode.includes('a') || ctxObj.mode.includes('x'))
                    ? 'file_write'
                    : (isPyFile(ctxObj) ? 'file_read' : 'exec'),
                  label,
                  env,
                  changedVars,
                });
              }
            }
            execBlock(st.body, env);
          } finally {
            for (let i = entered.length - 1; i >= 0; i--) {
              const ctxObj = entered[i];
              try {
                if (isPyFile(ctxObj)) {
                  callValue(getAttr(ctxObj, '__exit__', st.line), [null, null, null], {}, st.line);
                } else if (isInstance(ctxObj)) {
                  const exitFn = findClassMethod(ctxObj.cls, '__exit__');
                  if (exitFn) callValue(exitFn, [ctxObj, null, null, null], {}, st.line);
                }
              } catch {
                // Keep original error if any
              }
            }
          }
          break;
        }
        case 'Import': {
          for (const it of st.items) {
            const mod = builtinModules[it.module];
            if (!mod) {
              throw new PyError('ImportError', `演示沙箱暂未内置模块 '${it.module}'`, st.line);
            }
            envSet(env, it.alias || it.module.split('.')[0], mod);
          }
          if (recordTrace) {
            pushTrace({
              line: st.line,
              event: 'exec',
              label: `导入模块 ${st.items.map((i) => i.module).join(', ')}`,
              env,
            });
          }
          break;
        }
        case 'ImportFrom': {
          const mod = builtinModules[st.module];
          if (!mod) {
            throw new PyError('ImportError', `演示沙箱暂未内置模块 '${st.module}'`, st.line);
          }
          for (const it of st.items) {
            if (it.name === '*') {
              for (const [k, v] of Object.entries(mod.attrs)) envSet(env, k, v);
            } else if (Object.prototype.hasOwnProperty.call(mod.attrs, it.name)) {
              envSet(env, it.alias || it.name, mod.attrs[it.name]);
            } else {
              throw new PyError('ImportError', `模块 '${st.module}' 中未找到 '${it.name}'`, st.line);
            }
          }
          if (recordTrace) {
            pushTrace({
              line: st.line,
              event: 'exec',
              label: `从 ${st.module} 导入 ${st.items.map((i) => i.name).join(', ')}`,
              env,
            });
          }
          break;
        }
        default:
          throw new PyError('UnsupportedFeature', `暂不支持语句类型: ${st.type}`, st.line);
      }
    }
  }

  let stderr = '';
  try {
    const tokens = lexPython(source);
    const ast = parsePython(tokens);
    execBlock(ast.body, globalEnv);
  } catch (err) {
    if (err instanceof PyError) {
      const prefix = err.line ? `第 ${err.line} 行 · ` : '';
      stderr = `${err.pyTypeName}: ${prefix}${err.message}`;
      if (recordTrace) {
        pushTrace({ line: err.line || 1, event: 'error', label: `${err.pyTypeName}: ${err.message}`, env: globalEnv });
      }
    } else {
      stderr = `RuntimeError: ${err?.message || String(err)}`;
      if (recordTrace) {
        pushTrace({ line: 1, event: 'error', label: stderr, env: globalEnv });
      }
    }
  } finally {
    // Ensure any unclosed file handles flush cleanly at end of script
    for (const f of openFiles) {
      if (!f.closed) {
        try {
          if (f.writable) flushPyFile(f, 0);
        } catch {
          // Ignore flush errors during teardown
        }
        f.closed = true;
      }
    }
  }

  const baseResult = {
    stdout,
    stderr,
    elapsedMs: Math.max(0.1, Number((performance.now() - startMs).toFixed(2))),
    truncated,
    modifiedFiles,
  };
  if (recordTrace) {
    baseResult.trace = trace;
    baseResult.truncatedTrace = truncatedTrace;
  }
  return baseResult;
}

// ══════════════════════════════════════════════════════════════════
// Main IDE Component Export
// ══════════════════════════════════════════════════════════════════

export function mountPythonIDE(containerEl, context = {}) {
  const uid = `pyide${++instanceSeq}`;
  const icons = makeIcons(uid);

  const notify = typeof context.notify === 'function' ? context.notify : () => {};
  const setWindowTitle = typeof context.setWindowTitle === 'function' ? context.setWindowTitle : () => {};
  const openExplorer = typeof context.openExplorer === 'function' ? context.openExplorer : () => {};
  const setPresentationMode = typeof context.setPresentationMode === 'function' ? context.setPresentationMode : null;

  const state = {
    tabs: [],
    activeTabId: null,
    untitledCounter: 0,
    sidebarOpen: true,
    collapsedDirs: new Set(),
    consoleOpen: true,
    consoleHeight: 168,
    outputs: [],
    statusKind: 'ready',
    statusText: '就绪',
    tabIdSeq: 1,
    activeModal: null,
    animEnabled: true,
    demo: {
      active: false,
      playing: false,
      finished: false,
      speedMs: 650,
      trace: [],
      truncatedTrace: false,
      index: -1,
      visitedLines: new Set(),
      execLine: null,
      execEvent: 'exec',
      inlineText: '',
      timer: null,
      prevSidebarOpen: true,
      consoleEntryIdx: -1,
      appliedFileSteps: new Set(),
      result: null,
      tabTitle: '',
      elapsedMs: 0,
      tabId: null,
      modifiedApplied: [],
    },
  };

  // Build Root Layout
  const root = document.createElement('div');
  root.className = 'pyide-root';
  root.tabIndex = -1;

  root.innerHTML = `
    <div class="pyide-toolbar" role="toolbar" aria-label="Python 编辑器工具栏">
      <div class="pyide-toolbar-group">
        <button type="button" class="pyide-btn pyide-btn-icon is-active" data-act="toggle-sidebar" title="切换项目文件侧边栏" aria-label="切换项目文件侧边栏">${icons.sidebar}</button>
        <div class="pyide-toolbar-divider"></div>
        <button type="button" class="pyide-btn" data-act="new" title="新建 Python 文件 (Ctrl+N)">${icons.newFile}<span>新建</span><span class="pyide-btn-kbd">Ctrl+N</span></button>
        <button type="button" class="pyide-btn" data-act="open" title="在文件资源管理器中打开">${icons.open}<span>打开...</span></button>
        <button type="button" class="pyide-btn" data-act="save" title="保存当前文件 (Ctrl+S)">${icons.save}<span>保存</span><span class="pyide-btn-kbd">Ctrl+S</span></button>
        <div class="pyide-toolbar-divider"></div>
        <button type="button" class="pyide-btn pyide-btn-run" data-act="run" title="运行当前脚本 (F5)">${icons.play}<span>运行</span><span class="pyide-btn-kbd">F5</span></button>
        <button type="button" class="pyide-btn pyide-btn-anim is-active" data-act="toggle-anim" title="开启/关闭逐行运行动画" aria-label="切换逐行运行动画" aria-pressed="true">${icons.sparkles}<span>动画</span></button>
        <button type="button" class="pyide-btn" data-act="clear-out" title="清空输出控制台">${icons.trash}<span>清空输出</span></button>
      </div>
      <div class="pyide-toolbar-group">
        <span class="pyide-toolbar-path" data-role="active-path"></span>
        <button type="button" class="pyide-btn pyide-btn-icon is-active" data-act="toggle-console" title="显示或隐藏输出终端" aria-label="切换输出终端">${icons.terminal}</button>
      </div>
    </div>

    <div class="pyide-body">
      <aside class="pyide-sidebar" data-role="sidebar" aria-label="项目文件列表">
        <div class="pyide-sidebar-header">
          <span>项目文件</span>
          <div class="pyide-sidebar-actions">
            <button type="button" class="pyide-sidebar-action" data-act="refresh-tree" title="刷新文件列表" aria-label="刷新文件列表">${icons.refresh}</button>
            <button type="button" class="pyide-sidebar-action pyide-sidebar-close" data-act="close-sidebar" title="关闭侧边栏" aria-label="关闭侧边栏">${icons.close}</button>
          </div>
        </div>
        <div class="pyide-sidebar-list" data-role="tree"></div>
      </aside>
      <div class="pyide-sidebar-backdrop" data-role="sidebar-backdrop" aria-hidden="true"></div>

      <div class="pyide-main">
        <div class="pyide-tabbar" data-role="tabbar" role="tablist" aria-label="已打开的 Python 文件"></div>

        <div class="pyide-demo-bar" data-role="demo-bar" role="toolbar" aria-label="逐行动画播放控制">
          <div class="pyide-demo-group">
            <span class="pyide-demo-live" data-role="demo-live" aria-hidden="true"></span>
            <button type="button" class="pyide-demo-btn is-primary" data-demo="playpause" title="暂停或继续">${icons.pause}<span>暂停</span></button>
            <button type="button" class="pyide-demo-btn pyide-demo-icon" data-demo="prev" title="上一步" aria-label="上一步">${icons.stepBack}</button>
            <button type="button" class="pyide-demo-btn pyide-demo-icon" data-demo="next" title="下一步" aria-label="下一步">${icons.stepFwd}</button>
            <button type="button" class="pyide-demo-btn pyide-demo-icon" data-demo="replay" title="从头重播" aria-label="从头重播">${icons.refresh}</button>
          </div>
          <div class="pyide-demo-group pyide-demo-mid">
            <div class="pyide-demo-speeds" role="group" aria-label="播放速度">
              <button type="button" class="pyide-speed-btn" data-speed="1100">0.5×</button>
              <button type="button" class="pyide-speed-btn is-active" data-speed="650">1×</button>
              <button type="button" class="pyide-speed-btn" data-speed="300">2×</button>
            </div>
            <div class="pyide-demo-progress" aria-hidden="true">
              <div class="pyide-demo-progress-fill" data-role="demo-progress-fill"></div>
            </div>
            <span class="pyide-demo-count" data-role="demo-count">0 / 0</span>
          </div>
          <div class="pyide-demo-group">
            <button type="button" class="pyide-demo-btn pyide-demo-exit" data-demo="exit" title="退出聚焦演示 (Esc)">退出聚焦</button>
          </div>
        </div>

        <div class="pyide-editor-wrap" data-role="editor-wrap">
          <div class="pyide-code-pane" data-role="code-pane">
            <div class="pyide-gutter" data-role="gutter" aria-hidden="true">
              <div class="pyide-gutter-inner" data-role="gutter-inner"></div>
            </div>
            <div class="pyide-stage" data-role="stage">
              <div class="pyide-active-line" data-role="active-line" aria-hidden="true"></div>
              <div class="pyide-exec-line" data-role="exec-line" aria-hidden="true"></div>
              <pre class="pyide-highlight-layer" data-role="highlight-pre" aria-hidden="true"><code class="pyide-highlight-code" data-role="highlight-code"></code></pre>
              <textarea
                class="pyide-textarea"
                data-role="textarea"
                aria-label="Python 代码编辑区"
                spellcheck="false"
                autocomplete="off"
                autocorrect="off"
                autocapitalize="off"
                wrap="off"
              ></textarea>
              <div class="pyide-inline-value" data-role="inline-value" aria-hidden="true"></div>
            </div>
          </div>

          <aside class="pyide-vars-panel" data-role="vars-panel" aria-label="实时变量监视">
            <div class="pyide-vars-header">
              <span class="pyide-vars-title">实时变量监视</span>
              <span class="pyide-vars-step" data-role="vars-step">等待运行</span>
            </div>
            <div class="pyide-vars-progress" aria-hidden="true">
              <div class="pyide-vars-progress-fill" data-role="vars-progress-fill"></div>
            </div>
            <div class="pyide-vars-scroll" data-role="vars-body">
              <div class="pyide-vars-empty">点击「运行」开始逐行动画演示，实时观察变量变化与输出流。</div>
            </div>
          </aside>
        </div>

        <div class="pyide-quickkeys" data-role="quickkeys" role="toolbar" aria-label="快捷输入键">
          <button type="button" class="pyide-qkey" data-qkey="tab" title="缩进 4 空格">Tab</button>
          <button type="button" class="pyide-qkey" data-qkey="untab" title="取消缩进" aria-label="取消缩进">⇤</button>
          <button type="button" class="pyide-qkey" data-qkey-py="1" data-insert=":">:</button>
          <button type="button" class="pyide-qkey" data-qkey-py="1" data-insert="(">(</button>
          <button type="button" class="pyide-qkey" data-qkey-py="1" data-insert=")">)</button>
          <button type="button" class="pyide-qkey" data-qkey-py="1" data-insert="[">[</button>
          <button type="button" class="pyide-qkey" data-qkey-py="1" data-insert="]">]</button>
          <button type="button" class="pyide-qkey" data-qkey-py="1" data-insert="&quot;">&quot;</button>
          <button type="button" class="pyide-qkey" data-qkey-py="1" data-insert="&#39;">&#39;</button>
          <button type="button" class="pyide-qkey" data-qkey-py="1" data-insert="=">=</button>
          <button type="button" class="pyide-qkey" data-qkey-py="1" data-insert="#">#</button>
          <button type="button" class="pyide-qkey pyide-qkey-dismiss" data-qkey="dismiss">收起键盘</button>
        </div>

        <div class="pyide-splitter" data-role="splitter" role="separator" aria-orientation="horizontal" title="拖动调整终端高度"></div>

        <section class="pyide-console" data-role="console" aria-label="运行输出终端">
          <div class="pyide-console-header">
            <div class="pyide-console-title-wrap">
              <span class="pyide-console-tab">输出终端</span>
              <span class="pyide-sandbox-badge">演示沙箱 · Python 3.12 模拟运行</span>
            </div>
            <div class="pyide-console-actions">
              <span class="pyide-console-meta" data-role="console-meta">等待运行</span>
              <button type="button" class="pyide-console-btn" data-act="clear-out" title="清空输出" aria-label="清空输出">${icons.trash}</button>
              <button type="button" class="pyide-console-btn" data-act="toggle-console" title="折叠终端" aria-label="折叠终端">${icons.collapseDown}</button>
            </div>
          </div>
          <div class="pyide-console-body" data-role="console-body">
            <div class="pyide-console-empty">点击上方「运行」或按 F5 执行当前 Python 脚本，结果将显示在这里。</div>
          </div>
        </section>
      </div>
    </div>

    <div class="pyide-statusbar" role="status" aria-live="polite">
      <div class="pyide-status-left">
        <span class="pyide-status-badge" data-role="status-badge">就绪</span>
        <span class="pyide-status-item pyide-status-saved" data-role="status-saved">已保存</span>
      </div>
      <div class="pyide-status-right">
        <span class="pyide-status-item" data-role="status-pos">行 1, 列 1</span>
        <span class="pyide-status-item pyide-status-extra">缩进: 4 空格</span>
        <span class="pyide-status-item pyide-status-extra">UTF-8</span>
        <span class="pyide-status-item" data-role="status-lang">Python 3.12</span>
      </div>
    </div>
  `;

  containerEl.innerHTML = '';
  containerEl.appendChild(root);

  const refs = {
    sidebar: root.querySelector('[data-role="sidebar"]'),
    sidebarBackdrop: root.querySelector('[data-role="sidebar-backdrop"]'),
    tree: root.querySelector('[data-role="tree"]'),
    tabbar: root.querySelector('[data-role="tabbar"]'),
    demoBar: root.querySelector('[data-role="demo-bar"]'),
    demoLive: root.querySelector('[data-role="demo-live"]'),
    demoPlayPause: root.querySelector('[data-demo="playpause"]'),
    demoPrev: root.querySelector('[data-demo="prev"]'),
    demoNext: root.querySelector('[data-demo="next"]'),
    demoProgressFill: root.querySelector('[data-role="demo-progress-fill"]'),
    demoCount: root.querySelector('[data-role="demo-count"]'),
    editorWrap: root.querySelector('[data-role="editor-wrap"]'),
    activePath: root.querySelector('[data-role="active-path"]'),
    gutter: root.querySelector('[data-role="gutter"]'),
    gutterInner: root.querySelector('[data-role="gutter-inner"]'),
    activeLine: root.querySelector('[data-role="active-line"]'),
    execLine: root.querySelector('[data-role="exec-line"]'),
    inlineValue: root.querySelector('[data-role="inline-value"]'),
    highlightPre: root.querySelector('[data-role="highlight-pre"]'),
    highlightCode: root.querySelector('[data-role="highlight-code"]'),
    textarea: root.querySelector('[data-role="textarea"]'),
    varsPanel: root.querySelector('[data-role="vars-panel"]'),
    varsStep: root.querySelector('[data-role="vars-step"]'),
    varsProgressFill: root.querySelector('[data-role="vars-progress-fill"]'),
    varsBody: root.querySelector('[data-role="vars-body"]'),
    quickkeys: root.querySelector('[data-role="quickkeys"]'),
    splitter: root.querySelector('[data-role="splitter"]'),
    console: root.querySelector('[data-role="console"]'),
    consoleBody: root.querySelector('[data-role="console-body"]'),
    consoleMeta: root.querySelector('[data-role="console-meta"]'),
    statusBadge: root.querySelector('[data-role="status-badge"]'),
    statusSaved: root.querySelector('[data-role="status-saved"]'),
    statusPos: root.querySelector('[data-role="status-pos"]'),
    statusLang: root.querySelector('[data-role="status-lang"]'),
    btnSidebar: root.querySelector('[data-act="toggle-sidebar"]'),
    btnRun: root.querySelector('[data-act="run"]'),
    btnAnim: root.querySelector('[data-act="toggle-anim"]'),
    btnConsole: root.querySelector('.pyide-toolbar [data-act="toggle-console"]'),
  };

  function getActiveTab() {
    return state.tabs.find((t) => t.id === state.activeTabId) || null;
  }

  function isActiveTextTab() {
    const tab = getActiveTab();
    return Boolean(tab && isTextFilePath(tab.path || tab.title));
  }

  function isTabDirty(tab) {
    if (!tab) return false;
    return tab.missing || tab.isUntitled || tab.content !== tab.savedContent;
  }

  function collectVfsFoldersAndPyFiles() {
    const folders = [];
    const groups = [];
    const visited = new Set();

    function walk(dirPath, depth) {
      if (depth > 4 || visited.has(dirPath)) return;
      visited.add(dirPath);
      if (dirPath !== '/') folders.push(dirPath);
      let entries = [];
      try {
        entries = listDir(dirPath) || [];
      } catch {
        entries = [];
      }
      const files = [];
      for (const node of entries) {
        if (node.type === 'folder') {
          walk(node.path, depth + 1);
        } else if (
          node.type === 'file' &&
          (String(node.name).toLowerCase().endsWith('.py') || isTextFilePath(node.name))
        ) {
          files.push(node);
        }
      }
      if (files.length > 0 && dirPath !== '/') {
        groups.push({ dirPath, label: dirPath.replace(/^\//, ''), files });
      }
    }

    walk('/', 0);
    // Preferred ordering: /文档/Python项目, /桌面, then remaining
    const priority = (p) => {
      if (p === '/桌面') return 0;
      if (p === '/文档/Python项目') return 1;
      if (p === '/文档/算法演示') return 2;
      if (p === '/文档/课程示例') return 3;
      if (p === '/下载') return 4;
      return 10;
    };
    groups.sort((a, b) => priority(a.dirPath) - priority(b.dirPath) || a.dirPath.localeCompare(b.dirPath, 'zh-CN'));
    if (!folders.includes('/文档/Python项目')) folders.unshift('/文档/Python项目');
    return { folders, groups };
  }

  function renderSidebar() {
    const { groups } = collectVfsFoldersAndPyFiles();
    const active = getActiveTab();
    if (groups.length === 0) {
      refs.tree.innerHTML = `<div class="pyide-sidebar-empty">暂无 .py / .txt 文件</div>`;
      return;
    }
    const html = groups
      .map((g) => {
        const collapsed = state.collapsedDirs.has(g.dirPath) ? ' is-collapsed' : '';
        const filesHtml = g.files
          .map((f) => {
            const isActive = active && active.path === f.path ? ' is-active' : '';
            const fileIcon = isTextFilePath(f.name) ? icons.txt : icons.python;
            return `<button type="button" class="pyide-tree-file${isActive}" data-file-path="${escapeHtml(f.path)}" title="${escapeHtml(f.path)}">${fileIcon}<span class="pyide-tree-name">${escapeHtml(f.name)}</span></button>`;
          })
          .join('');
        return `<div class="pyide-tree-group${collapsed}" data-dir="${escapeHtml(g.dirPath)}">
          <button type="button" class="pyide-tree-folder" data-toggle-dir="${escapeHtml(g.dirPath)}" title="${escapeHtml(g.dirPath)}">${icons.chevron}${icons.folder}<span>${escapeHtml(g.label)}</span></button>
          <div class="pyide-tree-files">${filesHtml}</div>
        </div>`;
      })
      .join('');
    refs.tree.innerHTML = html;
  }

  function renderTabs() {
    const active = getActiveTab();
    const tabsHtml = state.tabs
      .map((tab) => {
        const dirty = isTabDirty(tab);
        const cls = [
          'pyide-tab',
          tab.id === state.activeTabId ? 'is-active' : '',
          dirty ? 'is-dirty' : '',
        ].filter(Boolean).join(' ');
        const titleCls = tab.missing ? 'pyide-tab-title pyide-tab-missing' : 'pyide-tab-title';
        const tip = tab.missing ? `${tab.path || tab.title}（原文件已被移动或删除）` : (tab.path || tab.title);
        const tabIcon = isTextFilePath(tab.path || tab.title) ? icons.txt : icons.python;
        return `<div class="${cls}" role="tab" aria-selected="${tab.id === state.activeTabId}" data-tab-id="${tab.id}" title="${escapeHtml(tip)}">
          ${tabIcon}
          <span class="${titleCls}">${escapeHtml(tab.title)}</span>
          <span class="pyide-tab-end">
            <span class="pyide-tab-dirty" aria-label="未保存"></span>
            <button type="button" class="pyide-tab-close" data-close-tab="${tab.id}" title="关闭标签页" aria-label="关闭 ${escapeHtml(tab.title)}">${icons.close}</button>
          </span>
        </div>`;
      })
      .join('');
    refs.tabbar.innerHTML = `${tabsHtml}<button type="button" class="pyide-tab-add" data-act="new" title="新建标签页 (Ctrl+N)" aria-label="新建标签页">${icons.plus}</button>`;

    if (active) {
      const dirtyPrefix = isTabDirty(active) ? '● ' : '';
      setWindowTitle(`${dirtyPrefix}${active.title} - Python 编辑器`);
      refs.activePath.textContent = active.missing
        ? `${active.path}（已删除）`
        : (active.path || '未保存的新建文件');
    } else {
      setWindowTitle('Python 编辑器');
      refs.activePath.textContent = '';
    }
  }

  function getCursorLineCol() {
    const ta = refs.textarea;
    const val = ta.value;
    const selStart = ta.selectionStart || 0;
    const before = val.slice(0, selStart);
    const lines = before.split('\n');
    return {
      line: lines.length,
      col: lines[lines.length - 1].length + 1,
    };
  }

  let editorMetrics = { lineHeight: LINE_HEIGHT_PX, padTop: EDITOR_PAD_TOP_PX };

  function refreshEditorMetrics() {
    const taStyle = getComputedStyle(refs.textarea);
    const parsedLh = parseFloat(taStyle.lineHeight);
    const parsedPt = parseFloat(taStyle.paddingTop);
    editorMetrics = {
      lineHeight: Number.isFinite(parsedLh) && parsedLh > 0 ? parsedLh : LINE_HEIGHT_PX,
      padTop: Number.isFinite(parsedPt) && parsedPt >= 0 ? parsedPt : EDITOR_PAD_TOP_PX,
    };
  }

  function isCompactLayout() {
    const width = root.getBoundingClientRect().width || containerEl.clientWidth || window.innerWidth || 1024;
    return width <= 680;
  }

  function updateSidebarBackdrop() {
    if (!refs.sidebarBackdrop) return;
    refs.sidebarBackdrop.classList.toggle('is-visible', state.sidebarOpen && isCompactLayout());
  }

  function updateExecHighlightPosition() {
    if (!refs.execLine || !refs.inlineValue) return;
    const d = state.demo;
    if (!d.active || !d.execLine) {
      refs.execLine.classList.remove('is-visible');
      refs.inlineValue.classList.remove('is-visible');
      return;
    }
    const y = editorMetrics.padTop + (d.execLine - 1) * editorMetrics.lineHeight - refs.textarea.scrollTop;
    refs.execLine.style.transform = `translateY(${y}px)`;
    refs.inlineValue.style.transform = `translateY(${y}px)`;
  }

  function updateGutterAndActiveLine() {
    const val = refs.textarea.value;
    const lineCount = val.split('\n').length;
    const { line, col } = getCursorLineCol();
    const d = state.demo;

    let gutterHtml = '';
    for (let i = 1; i <= lineCount; i++) {
      const classes = ['pyide-gutter-line'];
      if (d.active && i === d.execLine) {
        classes.push('is-exec', `ev-${d.execEvent || 'exec'}`);
      } else if (d.active && d.visitedLines.has(i)) {
        classes.push('is-visited');
      } else if (!d.active && i === line) {
        classes.push('is-active');
      }
      gutterHtml += `<div class="${classes.join(' ')}">${i}</div>`;
    }
    refs.gutterInner.innerHTML = gutterHtml;

    const digits = Math.max(2, String(lineCount).length);
    refs.gutter.style.minWidth = `${Math.max(46, digits * 9 + 24)}px`;

    const y = editorMetrics.padTop + (line - 1) * editorMetrics.lineHeight - refs.textarea.scrollTop;
    refs.activeLine.style.transform = `translateY(${y}px)`;
    updateExecHighlightPosition();

    refs.statusPos.textContent = `行 ${line}, 列 ${col}`;
  }

  function syncScroll() {
    const top = refs.textarea.scrollTop;
    const left = refs.textarea.scrollLeft;
    refs.highlightPre.scrollTop = top;
    refs.highlightPre.scrollLeft = left;
    refs.gutter.scrollTop = top;

    const { line } = getCursorLineCol();
    const y = editorMetrics.padTop + (line - 1) * editorMetrics.lineHeight - top;
    refs.activeLine.style.transform = `translateY(${y}px)`;
    updateExecHighlightPosition();
  }

  function renderHighlight() {
    const val = refs.textarea.value;
    if (isActiveTextTab()) {
      const normalized = String(val ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      refs.highlightCode.innerHTML = `${escapeHtml(normalized)}\n`;
    } else {
      refs.highlightCode.innerHTML = tokenizePython(val);
    }
    updateGutterAndActiveLine();
    syncScroll();
  }

  function updateStatusBar() {
    const active = getActiveTab();
    const isText = Boolean(active && isTextFilePath(active.path || active.title));
    if (refs.quickkeys) {
      refs.quickkeys.classList.toggle('is-text-mode', isText);
    }
    if (refs.statusLang) {
      refs.statusLang.textContent = isText ? '纯文本 (.txt)' : 'Python 3.12';
    }
    refs.statusBadge.textContent = state.statusText;
    refs.statusBadge.className = 'pyide-status-badge' + (
      state.statusKind === 'ok' ? ' is-ok'
        : state.statusKind === 'err' ? ' is-err'
          : state.statusKind === 'running' ? ' is-running'
            : ''
    );
    if (!active) {
      refs.statusSaved.textContent = '';
      refs.statusSaved.classList.remove('is-dirty');
      return;
    }
    if (active.missing) {
      refs.statusSaved.textContent = '原文件已移除 · 待另存';
      refs.statusSaved.classList.add('is-dirty');
    } else if (isTabDirty(active)) {
      refs.statusSaved.textContent = '未保存';
      refs.statusSaved.classList.add('is-dirty');
    } else {
      refs.statusSaved.textContent = '已保存';
      refs.statusSaved.classList.remove('is-dirty');
    }
  }

  function saveCurrentTabViewState() {
    const active = getActiveTab();
    if (!active) return;
    active.content = refs.textarea.value;
    active.cursor = refs.textarea.selectionStart || 0;
    active.cursorEnd = refs.textarea.selectionEnd || 0;
    active.scrollTop = refs.textarea.scrollTop;
    active.scrollLeft = refs.textarea.scrollLeft;
  }

  let destroyed = false;
  let focusTimer = null;

  function cancelPendingFocus() {
    if (focusTimer !== null) {
      clearTimeout(focusTimer);
      focusTimer = null;
    }
  }

  function scheduleEditorFocus() {
    cancelPendingFocus();
    focusTimer = setTimeout(() => {
      focusTimer = null;
      if (!destroyed && !state.activeModal && root.isConnected) {
        refs.textarea.focus({ preventScroll: true });
      }
    }, 0);
  }

  function activateTab(tabId) {
    if (state.activeTabId === tabId) return;
    if (state.demo.active && state.demo.tabId !== tabId) {
      exitDemoMode();
    }
    saveCurrentTabViewState();
    state.activeTabId = tabId;
    const tab = getActiveTab();
    if (tab) {
      refs.textarea.value = tab.content;
      refs.textarea.setSelectionRange(tab.cursor || 0, tab.cursorEnd || tab.cursor || 0);
      refs.textarea.scrollTop = tab.scrollTop || 0;
      refs.textarea.scrollLeft = tab.scrollLeft || 0;
    } else {
      refs.textarea.value = '';
    }
    renderTabs();
    renderSidebar();
    renderHighlight();
    updateStatusBar();
    scheduleEditorFocus();
  }

  function renderConsole() {
    if (state.outputs.length === 0) {
      refs.consoleBody.innerHTML = `<div class="pyide-console-empty">点击上方「运行」或按 F5 执行当前 Python 脚本，结果将显示在这里。</div>`;
      return;
    }
    refs.consoleBody.innerHTML = state.outputs
      .map((entry) => {
        const pillCls = entry.kind === 'err' ? 'is-err' : entry.kind === 'sys' ? 'is-sys' : 'is-ok';
        const pillLabel = entry.kind === 'err' ? '错误' : entry.kind === 'sys' ? '提示' : '完成';
        let body = '';
        if (entry.stdout) body += `<pre class="pyide-out-stdout">${escapeHtml(entry.stdout)}</pre>`;
        if (entry.stderr) body += `<pre class="pyide-out-stderr">${escapeHtml(entry.stderr)}</pre>`;
        if (entry.system) body += `<div class="pyide-out-system">${escapeHtml(entry.system)}</div>`;
        if (!body && entry.kind === 'ok') {
          body = `<div class="pyide-out-system">（程序已正常结束，无标准输出）</div>`;
        }
        return `<div class="pyide-out-block">
          <div class="pyide-out-head">
            <span class="pyide-out-pill ${pillCls}">${pillLabel}</span>
            <span>${escapeHtml(entry.title)}</span>
            <span>· ${escapeHtml(entry.time)}</span>
            ${entry.elapsedMs !== undefined ? `<span>· ${entry.elapsedMs} ms</span>` : ''}
          </div>
          ${body}
        </div>`;
      })
      .join('');
    refs.consoleBody.scrollTop = refs.consoleBody.scrollHeight;
  }

  function appendConsoleEntry(entry) {
    state.outputs.push(entry);
    if (state.outputs.length > 30) state.outputs.shift();
    renderConsole();
  }

  function setConsoleOpen(open) {
    state.consoleOpen = Boolean(open);
    refs.console.classList.toggle('is-collapsed', !state.consoleOpen);
    refs.splitter.classList.toggle('is-hidden', !state.consoleOpen);
    refs.btnConsole.classList.toggle('is-active', state.consoleOpen);
    if (state.consoleOpen) refs.console.style.height = `${state.consoleHeight}px`;
  }

  function setSidebarOpen(open) {
    state.sidebarOpen = Boolean(open);
    refs.sidebar.classList.toggle('is-collapsed', !state.sidebarOpen);
    refs.btnSidebar.classList.toggle('is-active', state.sidebarOpen);
    updateSidebarBackdrop();
  }

  // ── Core Public IDE Operations ──────────────────────────────────

  function openFile(filePath) {
    if (!filePath) return;
    if (isCompactLayout() && state.sidebarOpen) {
      setSidebarOpen(false);
    }
    const existing = state.tabs.find((t) => t.path === filePath);
    if (existing) {
      if (state.activeTabId === existing.id) {
        scheduleEditorFocus();
      } else {
        activateTab(existing.id);
      }
      return existing;
    }
    const content = readFile(filePath);
    if (content === null) {
      notify(`无法打开文件：${filePath}`, 'error');
      return null;
    }
    if (state.demo.active) {
      exitDemoMode();
    }
    saveCurrentTabViewState();
    const tab = {
      id: state.tabIdSeq++,
      path: filePath,
      title: basename(filePath),
      content,
      savedContent: content,
      isUntitled: false,
      missing: false,
      cursor: 0,
      cursorEnd: 0,
      scrollTop: 0,
      scrollLeft: 0,
    };
    state.tabs.push(tab);
    state.activeTabId = tab.id;
    refs.textarea.value = tab.content;
    refs.textarea.setSelectionRange(0, 0);
    refs.textarea.scrollTop = 0;
    refs.textarea.scrollLeft = 0;
    renderTabs();
    renderSidebar();
    renderHighlight();
    updateStatusBar();
    scheduleEditorFocus();
    return tab;
  }

  function newFile() {
    if (state.demo.active) {
      exitDemoMode();
    }
    saveCurrentTabViewState();
    state.untitledCounter++;
    const tab = {
      id: state.tabIdSeq++,
      path: null,
      title: `untitled_${state.untitledCounter}.py`,
      content: DEFAULT_UNTITLED_TEMPLATE,
      savedContent: null,
      isUntitled: true,
      missing: false,
      cursor: 0,
      cursorEnd: 0,
      scrollTop: 0,
      scrollLeft: 0,
    };
    state.tabs.push(tab);
    state.activeTabId = tab.id;
    refs.textarea.value = tab.content;
    refs.textarea.setSelectionRange(0, 0);
    refs.textarea.scrollTop = 0;
    refs.textarea.scrollLeft = 0;
    renderTabs();
    renderSidebar();
    renderHighlight();
    updateStatusBar();
    scheduleEditorFocus();
    return tab;
  }

  function closeModal(refocusEditor = true) {
    if (state.activeModal) {
      state.activeModal.remove();
      state.activeModal = null;
    }
    if (refocusEditor) {
      scheduleEditorFocus();
    } else {
      cancelPendingFocus();
    }
  }

  function showSaveAsModal(tab, afterSave = null) {
    closeModal(false);
    const { folders } = collectVfsFoldersAndPyFiles();
    const defaultFolder = tab.path ? dirname(tab.path) : '/文档/Python项目';
    const suggestedName = tab.title || `script_${state.untitledCounter || 1}.py`;

    const backdrop = document.createElement('div');
    backdrop.className = 'pyide-modal-backdrop';
    backdrop.innerHTML = `
      <div class="pyide-modal" role="dialog" aria-modal="true" aria-labelledby="${uid}-save-title">
        <h3 class="pyide-modal-title" id="${uid}-save-title">保存文件</h3>
        <p class="pyide-modal-desc">选择目标文件夹并输入以 .py 或 .txt 结尾的文件名。</p>
        <div class="pyide-field">
          <label for="${uid}-save-dir">保存位置</label>
          <select id="${uid}-save-dir" class="pyide-select">
            ${folders.map((f) => `<option value="${escapeHtml(f)}"${f === defaultFolder ? ' selected' : ''}>${escapeHtml(f)}</option>`).join('')}
          </select>
        </div>
        <div class="pyide-field">
          <label for="${uid}-save-name">文件名</label>
          <input id="${uid}-save-name" class="pyide-input" type="text" value="${escapeHtml(suggestedName)}" placeholder="example.py 或 notes.txt" />
        </div>
        <div class="pyide-modal-error" data-role="err"></div>
        <div class="pyide-modal-actions">
          <button type="button" class="pyide-dialog-btn" data-act="cancel">取消</button>
          <button type="button" class="pyide-dialog-btn is-primary" data-act="confirm">保存</button>
        </div>
      </div>
    `;
    root.appendChild(backdrop);
    state.activeModal = backdrop;

    const dirEl = backdrop.querySelector(`#${uid}-save-dir`);
    const nameEl = backdrop.querySelector(`#${uid}-save-name`);
    const errEl = backdrop.querySelector('[data-role="err"]');

    const dotIdx = suggestedName.lastIndexOf('.');
    nameEl.focus();
    nameEl.setSelectionRange(0, dotIdx > 0 ? dotIdx : suggestedName.length);

    const doConfirm = () => {
      let name = nameEl.value.trim();
      if (!name) {
        errEl.textContent = '文件名不能为空';
        return;
      }
      if (name.includes('/') || name.includes('\\')) {
        errEl.textContent = '文件名不能包含斜杠';
        return;
      }
      if (!name.includes('.')) name += '.py';
      const lowerName = name.toLowerCase();
      if (!lowerName.endsWith('.py') && !lowerName.endsWith('.txt')) {
        errEl.textContent = '仅支持保存 .py（Python）或 .txt（文本文档）格式';
        return;
      }
      const dir = dirEl.value || '/文档/Python项目';
      const targetPath = `${dir.replace(/\/+$/, '')}/${name}`;
      try {
        const existing = getNode(targetPath);
        const savedNode = existing
          ? writeFile(targetPath, tab.content)
          : createFile(dir, name, tab.content);
        const finalPath = savedNode?.path || targetPath;
        const finalName = savedNode?.name || basename(finalPath);
        tab.path = finalPath;
        tab.title = finalName;
        tab.isUntitled = false;
        tab.missing = false;
        tab.savedContent = tab.content;
        closeModal();
        renderTabs();
        renderSidebar();
        updateStatusBar();
        notify(`已保存到 ${finalPath}`, 'success');
        if (typeof afterSave === 'function') afterSave();
      } catch (err) {
        errEl.textContent = err?.message || '保存失败，请检查文件名';
      }
    };

    backdrop.querySelector('[data-act="cancel"]').addEventListener('click', () => closeModal());
    backdrop.querySelector('[data-act="confirm"]').addEventListener('click', doConfirm);
    nameEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); doConfirm(); }
      if (e.key === 'Escape') { e.preventDefault(); closeModal(); }
    });
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
  }

  function showConfirmCloseModal(tab) {
    closeModal(false);
    const backdrop = document.createElement('div');
    backdrop.className = 'pyide-modal-backdrop';
    backdrop.innerHTML = `
      <div class="pyide-modal" role="dialog" aria-modal="true" aria-labelledby="${uid}-cls-title">
        <h3 class="pyide-modal-title" id="${uid}-cls-title">是否保存更改？</h3>
        <p class="pyide-modal-desc">「${escapeHtml(tab.title)}」有尚未保存的修改。关闭前是否保存？</p>
        <div class="pyide-modal-actions">
          <button type="button" class="pyide-dialog-btn is-danger" data-act="discard">不保存</button>
          <button type="button" class="pyide-dialog-btn" data-act="cancel">取消</button>
          <button type="button" class="pyide-dialog-btn is-primary" data-act="save">保存并关闭</button>
        </div>
      </div>
    `;
    root.appendChild(backdrop);
    state.activeModal = backdrop;

    backdrop.querySelector('[data-act="cancel"]').addEventListener('click', () => closeModal());
    backdrop.querySelector('[data-act="discard"]').addEventListener('click', () => {
      closeModal();
      forceCloseTab(tab.id);
    });
    backdrop.querySelector('[data-act="save"]').addEventListener('click', () => {
      if (tab.isUntitled || tab.missing || !tab.path) {
        closeModal(false);
        showSaveAsModal(tab, () => forceCloseTab(tab.id));
      } else {
        closeModal();
        saveTab(tab);
        forceCloseTab(tab.id);
      }
    });
  }

  function saveTab(tab) {
    if (!tab) return false;
    if (tab.id === state.activeTabId) tab.content = refs.textarea.value;
    if (tab.isUntitled || tab.missing || !tab.path) {
      showSaveAsModal(tab);
      return false;
    }
    try {
      writeFile(tab.path, tab.content);
      tab.savedContent = tab.content;
      tab.missing = false;
      state.statusKind = 'ok';
      state.statusText = `已保存 ${tab.title}`;
      renderTabs();
      renderSidebar();
      updateStatusBar();
      notify(`已保存 ${tab.title}`, 'success');
      return true;
    } catch (err) {
      notify(err?.message || '保存失败', 'error');
      return false;
    }
  }

  function saveActive() {
    return saveTab(getActiveTab());
  }

  function forceCloseTab(tabId) {
    const idx = state.tabs.findIndex((t) => t.id === tabId);
    if (idx === -1) return;
    state.tabs.splice(idx, 1);
    if (state.tabs.length === 0) {
      state.activeTabId = null;
      newFile();
      return;
    }
    if (state.activeTabId === tabId) {
      const next = state.tabs[Math.min(idx, state.tabs.length - 1)];
      state.activeTabId = null;
      activateTab(next.id);
    } else {
      renderTabs();
      renderSidebar();
    }
  }

  function requestCloseTab(tabId) {
    const tab = state.tabs.find((t) => t.id === tabId);
    if (!tab) return;
    if (tab.id === state.activeTabId) tab.content = refs.textarea.value;
    if (isTabDirty(tab) && !(tab.isUntitled && tab.content === DEFAULT_UNTITLED_TEMPLATE && state.tabs.length === 1)) {
      showConfirmCloseModal(tab);
      return;
    }
    forceCloseTab(tabId);
  }

  // ── Animated Line-by-Line Demo & Variable Watch Engine ───────────

  const DEMO_EVENT_META = {
    exec: { label: '执行语句', cls: 'ev-exec' },
    assign: { label: '变量赋值', cls: 'ev-assign' },
    print: { label: '输出', cls: 'ev-print' },
    return: { label: '函数返回', cls: 'ev-return' },
    call: { label: '函数调用', cls: 'ev-call' },
    branch: { label: '分支 / 循环', cls: 'ev-branch' },
    file_write: { label: '文件写入', cls: 'ev-file_write' },
    file_read: { label: '文件读取', cls: 'ev-file_read' },
    error: { label: '运行错误', cls: 'ev-error' },
  };

  function clearDemoTimer() {
    if (state.demo.timer !== null) {
      clearTimeout(state.demo.timer);
      state.demo.timer = null;
    }
  }

  function formatInlinePill(step) {
    if (!step) return '';
    if (step.event === 'error') return `错误: ${step.label.slice(0, 32)}`;
    if (step.event === 'print' && step.stdoutDelta) {
      const first = step.stdoutDelta.trim().split('\n')[0] || '';
      return first ? `输出: ${first.slice(0, 28)}` : '输出换行';
    }
    if (step.fileEvent) {
      const fe = step.fileEvent;
      if (fe.op === 'read') return `已读取 ${fe.name}`;
      if (fe.op === 'remove') return `已删除 ${fe.name}`;
      if (fe.op === 'create') return `已创建 ${fe.name}`;
      if (fe.op === 'append') return `已追加 ${fe.name}`;
      return `已写入 ${fe.name}`;
    }
    if (step.event === 'return') return step.label.replace(/^返回\s+/, '← ').slice(0, 30);
    if (step.changedVars && step.changedVars.length > 0) {
      const c = step.changedVars[0];
      return `${c.name} = ${c.value}`.slice(0, 32);
    }
    return step.label.slice(0, 30);
  }

  function ensureLineVisible(line) {
    const ta = refs.textarea;
    const viewH = ta.clientHeight || 200;
    const lineTop = editorMetrics.padTop + (line - 1) * editorMetrics.lineHeight;
    const lineBottom = lineTop + editorMetrics.lineHeight;
    const curTop = ta.scrollTop;
    const margin = Math.min(viewH * 0.28, editorMetrics.lineHeight * 3);
    if (lineTop < curTop + margin || lineBottom > curTop + viewH - margin) {
      const target = Math.max(0, lineTop - viewH * 0.36);
      try {
        ta.scrollTo({ top: target, behavior: 'smooth' });
      } catch {
        ta.scrollTop = target;
      }
    }
  }

  function applyFileEventToRealVfs(step) {
    const d = state.demo;
    if (!step?.fileEvent) return;
    if (d.appliedFileSteps.has(step.index)) return;
    const fe = step.fileEvent;
    if (fe.op === 'read') return;
    try {
      if (fe.op === 'remove') {
        if (getNode(fe.path)) deleteNode(fe.path);
      } else {
        writeFile(fe.path, fe.contentSnapshot ?? '');
      }
      d.appliedFileSteps.add(step.index);
      if (!d.modifiedApplied.includes(fe.path)) {
        d.modifiedApplied.push(fe.path);
      }
    } catch {
      /* ignore safe VFS errors during playback */
    }
  }

  function syncDemoConsoleToStep(targetIndex) {
    const d = state.demo;
    if (d.consoleEntryIdx < 0 || !state.outputs[d.consoleEntryIdx]) return;
    const entry = state.outputs[d.consoleEntryIdx];
    let accOut = '';
    let errText = '';
    for (let i = 0; i <= targetIndex && i < d.trace.length; i++) {
      const s = d.trace[i];
      if (s.stdoutDelta) accOut += s.stdoutDelta;
      if (s.event === 'error') errText = d.result?.stderr || s.label;
    }
    const isEnd = targetIndex >= d.trace.length - 1;
    // If trace was truncated, reveal final stdout & stderr when reaching the last recorded frame
    if (isEnd && d.result) {
      accOut = d.result.stdout || accOut;
      if (d.result.stderr) errText = d.result.stderr;
    }
    entry.stdout = accOut;
    entry.stderr = errText;
    entry.kind = errText ? 'err' : 'ok';
    const notes = [];
    if (d.modifiedApplied.length > 0) {
      notes.push(`文件已同步更新：${d.modifiedApplied.join('、')}`);
    }
    if (isEnd && d.truncatedTrace) {
      notes.push('步骤较多，已展示前 350 步动画（完整结果已输出）');
    }
    entry.system = notes.join(' · ');
    renderConsole();
    if (cinemaRefs) {
      const cStatus = isEnd
        ? (errText ? `运行出错 · ${d.elapsedMs} ms` : `演示完成 · ${d.elapsedMs} ms`)
        : `逐行演示中 · ${Math.min(targetIndex + 1, d.trace.length)}/${d.trace.length}`;
      const cKind = errText ? 'err' : (isEnd ? 'ok' : '');
      syncCinemaConsole(accOut, errText, entry.system, cStatus, cKind);
    }
  }

  function renderDemoBar() {
    const d = state.demo;
    refs.demoBar.classList.toggle('is-visible', d.active);
    refs.editorWrap.classList.toggle('is-demo-active', d.active);
    root.classList.toggle('is-demo-mode', d.active);
    if (!d.active) return;

    const total = d.trace.length;
    const cur = total > 0 ? Math.max(0, d.index + 1) : 0;
    const pct = total > 0 ? Math.min(100, Math.round((cur / total) * 100)) : 0;

    refs.demoCount.textContent = `${cur} / ${total}`;
    refs.demoProgressFill.style.width = `${pct}%`;
    refs.demoLive.classList.toggle('is-playing', d.playing);
    refs.demoLive.classList.toggle('is-error', d.execEvent === 'error');

    if (d.finished) {
      refs.demoPlayPause.innerHTML = `${icons.refresh}<span>重播</span>`;
      refs.demoPlayPause.dataset.demo = 'replay';
    } else if (d.playing) {
      refs.demoPlayPause.innerHTML = `${icons.pause}<span>暂停</span>`;
      refs.demoPlayPause.dataset.demo = 'playpause';
    } else {
      refs.demoPlayPause.innerHTML = `${icons.play}<span>继续</span>`;
      refs.demoPlayPause.dataset.demo = 'playpause';
    }
    refs.demoPrev.disabled = d.index <= 0;
    refs.demoNext.disabled = d.index >= total - 1;

    refs.demoBar.querySelectorAll('.pyide-speed-btn').forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.speed) === d.speedMs);
    });
  }

  function renderVarsPanel(step) {
    const d = state.demo;
    refs.varsPanel.classList.toggle('is-open', d.active);
    if (!d.active) return;

    const total = d.trace.length;
    const cur = total > 0 ? Math.max(0, d.index + 1) : 0;
    const pct = total > 0 ? Math.min(100, Math.round((cur / total) * 100)) : 0;
    refs.varsStep.textContent = total > 0 ? `步骤 ${cur} / ${total}` : '无执行步骤';
    refs.varsProgressFill.style.width = `${pct}%`;

    if (!step) {
      refs.varsBody.innerHTML = `<div class="pyide-vars-empty">当前脚本没有可播放的执行步骤。</div>`;
      return;
    }

    const meta = DEMO_EVENT_META[step.event] || DEMO_EVENT_META.exec;
    const changedMap = new Map((step.changedVars || []).map((c) => [c.name, c]));

    const stackHtml = (step.callStack || ['<module>'])
      .map((fnName) => `<span class="pyide-stack-pill">${escapeHtml(fnName)}</span>`)
      .join('<span class="pyide-stack-arrow">→</span>');

    const varsList = step.vars || [];
    const varsHtml = varsList.length === 0
      ? `<div class="pyide-vars-empty">当前作用域暂无用户变量</div>`
      : varsList.map((v) => {
        const ch = changedMap.get(v.name);
        const cls = ch ? 'pyide-var-card is-changed' : 'pyide-var-card';
        const diffHtml = ch
          ? (ch.isNew
            ? `<div class="pyide-var-diff is-new">新增变量</div>`
            : `<div class="pyide-var-diff">${escapeHtml(ch.prevValue ?? '—')} → ${escapeHtml(v.value)}</div>`)
          : '';
        return `<div class="${cls}">
          <div class="pyide-var-top">
            <span class="pyide-var-name">${escapeHtml(v.name)}</span>
            <span class="pyide-var-type">${escapeHtml(v.type)}</span>
          </div>
          <div class="pyide-var-val">${escapeHtml(v.value)}</div>
          ${diffHtml}
        </div>`;
      }).join('');

    const fileBadge = step.fileEvent
      ? `<div class="pyide-step-file">📄 ${escapeHtml(step.fileEvent.path)}</div>`
      : '';

    refs.varsBody.innerHTML = `
      <div class="pyide-step-card ${meta.cls}">
        <div class="pyide-step-meta">
          <span class="pyide-step-dot"></span>
          <span class="pyide-step-kind">${escapeHtml(meta.label)}</span>
          <span class="pyide-step-line">第 ${step.line} 行</span>
        </div>
        <div class="pyide-step-desc">${escapeHtml(step.label || '执行中')}</div>
        ${fileBadge}
      </div>
      <div class="pyide-vars-section-label">调用栈</div>
      <div class="pyide-callstack">${stackHtml}</div>
      <div class="pyide-vars-section-label">变量状态 (${varsList.length})</div>
      <div class="pyide-var-list">${varsHtml}</div>
    `;
  }

  // ── Fullscreen Deep-Dark Cinema Execution Stage ─────────────────
  let cinemaFloodEl = null;
  let cinemaOverlayEl = null;
  let cinemaRefs = null;
  let cinemaLineEls = [];
  let cinemaActiveLineEl = null;
  let cinemaActivePillEl = null;
  let cinemaOpenTimer = null;
  let cinemaStartTimer = null;
  let cinemaCloseTimer = null;
  let cinemaOpen = false;
  let cinemaKeyBound = false;

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function clearCinemaTimers() {
    if (cinemaOpenTimer !== null) { clearTimeout(cinemaOpenTimer); cinemaOpenTimer = null; }
    if (cinemaStartTimer !== null) { clearTimeout(cinemaStartTimer); cinemaStartTimer = null; }
    if (cinemaCloseTimer !== null) { clearTimeout(cinemaCloseTimer); cinemaCloseTimer = null; }
  }

  function getRunButtonRect() {
    if (refs.btnRun && refs.btnRun.isConnected) {
      const r = refs.btnRun.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return r;
    }
    const cx = Math.max(0, window.innerWidth / 2 - 44);
    const cy = Math.max(0, window.innerHeight / 2 - 16);
    return { left: cx, top: cy, width: 88, height: 32 };
  }

  function handleCinemaKeydown(e) {
    if (!cinemaOpen || destroyed) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      exitDemoMode();
    } else if (e.key === ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.target && (e.target.tagName === 'BUTTON' || e.target.tagName === 'INPUT')) return;
      e.preventDefault();
      e.stopPropagation();
      if (state.demo.finished) replayDemo();
      else toggleDemoPlayPause();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      stepDemo(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      stepDemo(-1);
    }
  }

  function handleCinemaClick(e) {
    const demoBtn = e.target.closest('[data-demo]');
    if (demoBtn) {
      const act = demoBtn.dataset.demo;
      if (act === 'playpause') toggleDemoPlayPause();
      else if (act === 'prev') stepDemo(-1);
      else if (act === 'next') stepDemo(1);
      else if (act === 'replay') replayDemo();
      else if (act === 'exit') exitDemoMode();
      return;
    }
    const speedBtn = e.target.closest('[data-speed]');
    if (speedBtn) {
      setDemoSpeed(Number(speedBtn.dataset.speed));
    }
  }

  function ensureCinemaDom() {
    if (cinemaFloodEl && cinemaOverlayEl) return;
    if (!cinemaFloodEl) {
      cinemaFloodEl = document.createElement('div');
      cinemaFloodEl.className = 'pyide-cinema-flood';
      cinemaFloodEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(cinemaFloodEl);
    }
    if (!cinemaOverlayEl) {
      cinemaOverlayEl = document.createElement('div');
      cinemaOverlayEl.className = 'pyide-cinema-overlay';
      cinemaOverlayEl.setAttribute('role', 'dialog');
      cinemaOverlayEl.setAttribute('aria-modal', 'true');
      cinemaOverlayEl.setAttribute('aria-label', 'Python 逐行运行演示');
      cinemaOverlayEl.innerHTML = `
        <header class="pyide-cinema-topbar">
          <div class="pyide-cinema-brand">
            ${icons.python}
            <span class="pyide-cinema-file" data-c="file">script.py</span>
            <span class="pyide-cinema-badge">
              <span class="pyide-cinema-dot" data-c="dot"></span>
              <span>逐行动画演示</span>
            </span>
          </div>
          <div class="pyide-cinema-controls">
            <button type="button" class="pyide-cinema-btn is-primary" data-demo="playpause" title="暂停或继续 (Space)">${icons.pause}<span>暂停</span></button>
            <button type="button" class="pyide-cinema-btn is-icon" data-demo="prev" title="上一步 (←)" aria-label="上一步">${icons.stepBack}</button>
            <button type="button" class="pyide-cinema-btn is-icon" data-demo="next" title="下一步 (→)" aria-label="下一步">${icons.stepFwd}</button>
            <button type="button" class="pyide-cinema-btn is-icon" data-demo="replay" title="从头重播" aria-label="从头重播">${icons.refresh}</button>
            <div class="pyide-cinema-speeds" role="group" aria-label="播放速度">
              <button type="button" class="pyide-cinema-speed" data-speed="1100">0.5×</button>
              <button type="button" class="pyide-cinema-speed is-active" data-speed="650">1×</button>
              <button type="button" class="pyide-cinema-speed" data-speed="300">2×</button>
            </div>
            <div class="pyide-cinema-progress-wrap">
              <div class="pyide-cinema-progress"><div class="pyide-cinema-progress-fill" data-c="progress"></div></div>
              <span class="pyide-cinema-count" data-c="count">0 / 0</span>
            </div>
            <button type="button" class="pyide-cinema-btn is-exit" data-demo="exit" title="退出全屏演示 (Esc)">退出聚焦</button>
          </div>
        </header>

        <div class="pyide-cinema-stage">
          <div class="pyide-cinema-left">
            <div class="pyide-cinema-code-scroll" data-c="code-scroll">
              <div class="pyide-cinema-code-inner" data-c="code-inner"></div>
            </div>
            <section class="pyide-cinema-console" aria-label="运行输出">
              <div class="pyide-cinema-console-head">
                <span>运行输出</span>
                <span class="pyide-cinema-console-status" data-c="console-status">准备就绪</span>
              </div>
              <div class="pyide-cinema-console-body" data-c="console-body">
                <div class="pyide-cinema-console-empty">等待输出...</div>
              </div>
            </section>
          </div>

          <aside class="pyide-cinema-vars" aria-label="变量状态">
            <div class="pyide-cinema-vars-head">
              <div class="pyide-cinema-vars-title-row">
                <span class="pyide-cinema-vars-title">变量状态</span>
                <span class="pyide-cinema-vars-step" data-c="vars-step">步骤 0 / 0</span>
              </div>
              <div class="pyide-cinema-vars-bar"><div class="pyide-cinema-vars-bar-fill" data-c="vars-bar"></div></div>
            </div>
            <div class="pyide-cinema-vars-body" data-c="vars-body"></div>
          </aside>
        </div>
      `;
      cinemaOverlayEl.addEventListener('click', handleCinemaClick);
      document.body.appendChild(cinemaOverlayEl);

      cinemaRefs = {
        file: cinemaOverlayEl.querySelector('[data-c="file"]'),
        dot: cinemaOverlayEl.querySelector('[data-c="dot"]'),
        playPause: cinemaOverlayEl.querySelector('[data-demo="playpause"]'),
        prev: cinemaOverlayEl.querySelector('[data-demo="prev"]'),
        next: cinemaOverlayEl.querySelector('[data-demo="next"]'),
        progress: cinemaOverlayEl.querySelector('[data-c="progress"]'),
        count: cinemaOverlayEl.querySelector('[data-c="count"]'),
        codeScroll: cinemaOverlayEl.querySelector('[data-c="code-scroll"]'),
        codeInner: cinemaOverlayEl.querySelector('[data-c="code-inner"]'),
        consoleStatus: cinemaOverlayEl.querySelector('[data-c="console-status"]'),
        consoleBody: cinemaOverlayEl.querySelector('[data-c="console-body"]'),
        varsStep: cinemaOverlayEl.querySelector('[data-c="vars-step"]'),
        varsBar: cinemaOverlayEl.querySelector('[data-c="vars-bar"]'),
        varsBody: cinemaOverlayEl.querySelector('[data-c="vars-body"]'),
      };
    }
    if (!cinemaKeyBound) {
      window.addEventListener('keydown', handleCinemaKeydown, true);
      cinemaKeyBound = true;
    }
  }

  function renderCinemaCode(source, title) {
    if (!cinemaRefs) return;
    cinemaRefs.file.textContent = title || 'script.py';
    const highlighted = tokenizePython(source);
    const htmlLines = splitHighlightedHtmlIntoLines(highlighted);
    const frag = document.createDocumentFragment();
    cinemaLineEls = [];
    cinemaActiveLineEl = null;
    if (cinemaActivePillEl) {
      cinemaActivePillEl.remove();
      cinemaActivePillEl = null;
    }
    for (let i = 0; i < htmlLines.length; i++) {
      const lineNum = i + 1;
      const row = document.createElement('div');
      row.className = 'pyide-cinema-line';
      row.dataset.line = String(lineNum);
      row.innerHTML = `<span class="pyide-cinema-ln">${lineNum}</span><span class="pyide-cinema-code-text">${htmlLines[i] || ' '}</span>`;
      frag.appendChild(row);
      cinemaLineEls.push(row);
    }
    cinemaRefs.codeInner.innerHTML = '';
    cinemaRefs.codeInner.appendChild(frag);
    cinemaRefs.codeScroll.scrollTop = 0;
    cinemaRefs.codeScroll.scrollLeft = 0;
  }

  function syncCinemaBar() {
    if (!cinemaRefs) return;
    const d = state.demo;
    const total = d.trace.length;
    const cur = total > 0 ? Math.max(0, d.index + 1) : 0;
    const pct = total > 0 ? Math.min(100, Math.round((cur / total) * 100)) : 0;

    cinemaRefs.count.textContent = `${cur} / ${total}`;
    cinemaRefs.progress.style.width = `${pct}%`;
    cinemaRefs.dot.classList.toggle('is-playing', d.playing);
    cinemaRefs.dot.classList.toggle('is-error', d.execEvent === 'error');

    if (d.finished) {
      cinemaRefs.playPause.innerHTML = `${icons.refresh}<span>重播</span>`;
      cinemaRefs.playPause.dataset.demo = 'replay';
    } else if (d.playing) {
      cinemaRefs.playPause.innerHTML = `${icons.pause}<span>暂停</span>`;
      cinemaRefs.playPause.dataset.demo = 'playpause';
    } else {
      cinemaRefs.playPause.innerHTML = `${icons.play}<span>继续</span>`;
      cinemaRefs.playPause.dataset.demo = 'playpause';
    }
    cinemaRefs.prev.disabled = d.index <= 0;
    cinemaRefs.next.disabled = d.index >= total - 1;
    cinemaOverlayEl.querySelectorAll('.pyide-cinema-speed').forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.speed) === d.speedMs);
    });
  }

  function syncCinemaConsole(accOut, errText, sysNote, statusText, statusKind) {
    if (!cinemaRefs) return;
    cinemaRefs.consoleStatus.textContent = statusText;
    cinemaRefs.consoleStatus.className = `pyide-cinema-console-status${statusKind === 'ok' ? ' is-ok' : statusKind === 'err' ? ' is-err' : ''}`;
    let html = '';
    if (accOut) html += `<pre class="pyide-cinema-out">${escapeHtml(accOut)}</pre>`;
    if (errText) html += `<pre class="pyide-cinema-err">${escapeHtml(errText)}</pre>`;
    if (sysNote) html += `<div class="pyide-cinema-sys">${escapeHtml(sysNote)}</div>`;
    if (!html) {
      html = `<div class="pyide-cinema-console-empty">${state.demo.finished ? '（程序已正常结束，无标准输出）' : '等待输出...'}</div>`;
    }
    cinemaRefs.consoleBody.innerHTML = html;
    cinemaRefs.consoleBody.scrollTop = cinemaRefs.consoleBody.scrollHeight;
  }

  function renderCinemaVars(step) {
    if (!cinemaRefs) return;
    const d = state.demo;
    const total = d.trace.length;
    const cur = total > 0 ? Math.max(0, d.index + 1) : 0;
    const pct = total > 0 ? Math.min(100, Math.round((cur / total) * 100)) : 0;
    cinemaRefs.varsStep.textContent = total > 0 ? `步骤 ${cur} / ${total}` : '无执行步骤';
    cinemaRefs.varsBar.style.width = `${pct}%`;

    if (!step) {
      cinemaRefs.varsBody.innerHTML = `<div class="pyide-cinema-empty">当前脚本没有可播放的执行步骤。</div>`;
      return;
    }

    const meta = DEMO_EVENT_META[step.event] || DEMO_EVENT_META.exec;
    const evCls = `ev-${step.event || 'exec'}`;
    const changedMap = new Map((step.changedVars || []).map((c) => [c.name, c]));

    const stackHtml = (step.callStack || ['<module>'])
      .map((fnName) => `<span class="pyide-cinema-stack-pill">${escapeHtml(fnName)}</span>`)
      .join('<span class="pyide-cinema-stack-arrow">→</span>');

    const varsList = step.vars || [];
    const varsHtml = varsList.length === 0
      ? `<div class="pyide-cinema-empty">当前作用域暂无用户变量</div>`
      : varsList.map((v) => {
        const ch = changedMap.get(v.name);
        const cls = ch ? 'pyide-cinema-var-card is-changed' : 'pyide-cinema-var-card';
        const diffHtml = ch
          ? (ch.isNew
            ? `<div class="pyide-cinema-var-diff is-new">✦ 新增变量</div>`
            : `<div class="pyide-cinema-var-diff">${escapeHtml(ch.prevValue ?? '—')} → ${escapeHtml(v.value)}</div>`)
          : '';
        return `<div class="${cls}">
          <div class="pyide-cinema-var-top">
            <span class="pyide-cinema-var-name">${escapeHtml(v.name)}</span>
            <span class="pyide-cinema-var-type">${escapeHtml(v.type)}</span>
          </div>
          <div class="pyide-cinema-var-val">${escapeHtml(v.value)}</div>
          ${diffHtml}
        </div>`;
      }).join('');

    const fileBadge = step.fileEvent
      ? `<div class="pyide-cinema-step-file">📄 ${escapeHtml(step.fileEvent.path)}</div>`
      : '';

    cinemaRefs.varsBody.innerHTML = `
      <div class="pyide-cinema-step-card ${evCls}">
        <div class="pyide-cinema-step-meta">
          <span class="pyide-cinema-step-kind">${escapeHtml(meta.label)}</span>
          <span>第 ${step.line} 行</span>
        </div>
        <div class="pyide-cinema-step-desc">${escapeHtml(step.label || '执行中')}</div>
        ${fileBadge}
      </div>
      <div class="pyide-cinema-section-label">调用栈</div>
      <div class="pyide-cinema-stack">${stackHtml}</div>
      <div class="pyide-cinema-section-label">当前变量 (${varsList.length})</div>
      <div class="pyide-cinema-var-list">${varsHtml}</div>
    `;
  }

  function updateCinemaActiveLine(step) {
    if (!cinemaRefs || cinemaLineEls.length === 0) return;
    const d = state.demo;
    if (cinemaActiveLineEl) {
      cinemaActiveLineEl.className = 'pyide-cinema-line';
      cinemaActiveLineEl = null;
    }
    if (cinemaActivePillEl) {
      cinemaActivePillEl.remove();
      cinemaActivePillEl = null;
    }
    for (let i = 0; i < cinemaLineEls.length; i++) {
      cinemaLineEls[i].classList.toggle('is-visited', d.visitedLines.has(i + 1));
    }
    if (!step) return;
    const row = cinemaLineEls[step.line - 1];
    if (!row) return;
    const evCls = `ev-${step.event || 'exec'}`;
    row.className = `pyide-cinema-line is-active ${evCls}`;
    cinemaActiveLineEl = row;

    const pillText = formatInlinePill(step);
    if (pillText) {
      const pill = document.createElement('span');
      pill.className = 'pyide-cinema-pill';
      pill.textContent = pillText;
      pill.title = pillText;
      row.appendChild(pill);
      cinemaActivePillEl = pill;
    }
    try {
      row.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center', inline: 'nearest' });
    } catch {
      /* fallback no-op */
    }
  }

  function openCinemaStage(onReady) {
    ensureCinemaDom();
    clearCinemaTimers();
    const alreadyOpen = cinemaOpen;
    cinemaOpen = true;

    if (alreadyOpen || prefersReducedMotion()) {
      cinemaFloodEl.style.opacity = '0';
      cinemaOverlayEl.classList.add('is-open');
      if (typeof onReady === 'function') onReady();
      return;
    }

    const r = getRunButtonRect();
    cinemaFloodEl.style.display = 'block';
    cinemaFloodEl.classList.add('is-instant');
    cinemaFloodEl.classList.remove('is-expanded');
    cinemaFloodEl.style.left = `${r.left}px`;
    cinemaFloodEl.style.top = `${r.top}px`;
    cinemaFloodEl.style.width = `${r.width}px`;
    cinemaFloodEl.style.height = `${r.height}px`;
    cinemaFloodEl.style.borderRadius = '6px';
    cinemaFloodEl.style.opacity = '1';
    void cinemaFloodEl.offsetWidth;
    cinemaFloodEl.classList.remove('is-instant');

    // Expand green bordered block directly across the entire viewport while darkening to deep black
    requestAnimationFrame(() => {
      if (destroyed || !cinemaOpen) return;
      cinemaFloodEl.classList.add('is-expanded');
      cinemaFloodEl.style.left = '0px';
      cinemaFloodEl.style.top = '0px';
      cinemaFloodEl.style.width = '100vw';
      cinemaFloodEl.style.height = '100dvh';
      cinemaFloodEl.style.borderRadius = '0px';
    });

    cinemaOpenTimer = setTimeout(() => {
      cinemaOpenTimer = null;
      if (destroyed || !cinemaOpen) return;
      cinemaOverlayEl.classList.add('is-open');
    }, 240);

    cinemaStartTimer = setTimeout(() => {
      cinemaStartTimer = null;
      if (destroyed || !cinemaOpen) return;
      cinemaFloodEl.style.display = 'none';
      if (typeof onReady === 'function') onReady();
    }, 480);
  }

  function closeCinemaStage({ instant = false } = {}) {
    clearCinemaTimers();
    cinemaOpen = false;
    if (!cinemaOverlayEl || !cinemaFloodEl) return;

    cinemaOverlayEl.classList.remove('is-open');

    if (instant || prefersReducedMotion()) {
      cinemaFloodEl.classList.add('is-instant');
      cinemaFloodEl.style.opacity = '0';
      cinemaFloodEl.style.display = 'none';
      cinemaFloodEl.classList.remove('is-expanded');
      return;
    }

    const r = getRunButtonRect();
    cinemaFloodEl.style.display = 'block';
    cinemaFloodEl.classList.add('is-instant');
    cinemaFloodEl.classList.add('is-expanded');
    cinemaFloodEl.style.left = '0px';
    cinemaFloodEl.style.top = '0px';
    cinemaFloodEl.style.width = '100vw';
    cinemaFloodEl.style.height = '100dvh';
    cinemaFloodEl.style.borderRadius = '0px';
    cinemaFloodEl.style.opacity = '1';
    void cinemaFloodEl.offsetWidth;
    cinemaFloodEl.classList.remove('is-instant');

    requestAnimationFrame(() => {
      if (destroyed || cinemaOpen) return;
      cinemaFloodEl.classList.remove('is-expanded');
      cinemaFloodEl.style.left = `${r.left}px`;
      cinemaFloodEl.style.top = `${r.top}px`;
      cinemaFloodEl.style.width = `${r.width}px`;
      cinemaFloodEl.style.height = `${r.height}px`;
      cinemaFloodEl.style.borderRadius = '6px';
      cinemaFloodEl.style.opacity = '0';
    });

    cinemaCloseTimer = setTimeout(() => {
      cinemaCloseTimer = null;
      if (destroyed || cinemaOpen) return;
      cinemaFloodEl.style.display = 'none';
      cinemaFloodEl.style.opacity = '0';
    }, 520);
  }

  function destroyCinemaDom() {
    clearCinemaTimers();
    cinemaOpen = false;
    if (cinemaKeyBound) {
      window.removeEventListener('keydown', handleCinemaKeydown, true);
      cinemaKeyBound = false;
    }
    if (cinemaOverlayEl) {
      cinemaOverlayEl.removeEventListener('click', handleCinemaClick);
      cinemaOverlayEl.remove();
      cinemaOverlayEl = null;
    }
    if (cinemaFloodEl) {
      cinemaFloodEl.remove();
      cinemaFloodEl = null;
    }
    cinemaRefs = null;
    cinemaLineEls = [];
    cinemaActiveLineEl = null;
    cinemaActivePillEl = null;
  }

  function applyDemoStep(idx, { animatePill = true, forward = true } = {}) {
    const d = state.demo;
    if (!d.active || d.trace.length === 0) return;
    const clamped = Math.max(0, Math.min(d.trace.length - 1, idx));
    d.index = clamped;
    const step = d.trace[clamped];

    // Rebuild visited line trail up to current step so prev/next stay accurate
    d.visitedLines.clear();
    for (let i = 0; i < clamped; i++) {
      d.visitedLines.add(d.trace[i].line);
    }

    d.execLine = step.line;
    d.execEvent = step.event || 'exec';
    d.inlineText = formatInlinePill(step);

    if (forward) {
      applyFileEventToRealVfs(step);
    }

    const evCls = `ev-${d.execEvent}`;
    refs.execLine.className = `pyide-exec-line is-visible ${evCls}`;
    refs.inlineValue.className = `pyide-inline-value is-visible ${evCls}`;
    refs.inlineValue.textContent = d.inlineText;
    if (animatePill) {
      refs.inlineValue.classList.remove('is-pop');
      // Force reflow so pill slide-in replays crisply on each step
      void refs.inlineValue.offsetWidth;
      refs.inlineValue.classList.add('is-pop');
    }

    updateGutterAndActiveLine();
    ensureLineVisible(step.line);
    syncDemoConsoleToStep(clamped);
    renderVarsPanel(step);
    renderDemoBar();

    updateCinemaActiveLine(step);
    renderCinemaVars(step);

    if (clamped >= d.trace.length - 1) {
      d.playing = false;
      d.finished = true;
      clearDemoTimer();
      const hasErr = Boolean(d.result?.stderr);
      const statusMsg = hasErr ? `运行出错 · ${d.elapsedMs} ms` : `演示完成 · ${d.elapsedMs} ms`;
      refs.consoleMeta.textContent = statusMsg;
      refs.consoleMeta.className = `pyide-console-meta ${hasErr ? 'is-err' : 'is-ok'}`;
      state.statusKind = hasErr ? 'err' : 'ok';
      state.statusText = hasErr ? '运行出错' : '演示完成';
      updateStatusBar();
      renderDemoBar();
      syncCinemaBar();
      if (cinemaRefs) {
        cinemaRefs.consoleStatus.textContent = statusMsg;
        cinemaRefs.consoleStatus.className = `pyide-cinema-console-status ${hasErr ? 'is-err' : 'is-ok'}`;
      }
    } else {
      const statusMsg = `逐行演示中 · ${clamped + 1}/${d.trace.length}`;
      refs.consoleMeta.textContent = statusMsg;
      refs.consoleMeta.className = 'pyide-console-meta';
      syncCinemaBar();
      if (cinemaRefs) {
        cinemaRefs.consoleStatus.textContent = statusMsg;
        cinemaRefs.consoleStatus.className = 'pyide-cinema-console-status';
      }
    }
  }

  function scheduleNextDemoTick() {
    clearDemoTimer();
    const d = state.demo;
    if (!d.active || !d.playing || d.finished) return;
    d.timer = setTimeout(() => {
      d.timer = null;
      if (destroyed || !d.active || !d.playing) return;
      if (d.index < d.trace.length - 1) {
        applyDemoStep(d.index + 1, { animatePill: true, forward: true });
        scheduleNextDemoTick();
      }
    }, d.speedMs);
  }

  function startAnimatedRun(tab) {
    clearDemoTimer();
    const d = state.demo;
    const scriptDir = tab.path ? dirname(tab.path) : '/文档/Python项目';
    const realVfs = { getNode, readFile, writeFile, listDir, deleteNode };
    const stagedVfs = createStagedVfsOverlay(realVfs);
    const result = runPythonCode(tab.content, { cwd: scriptDir, vfs: stagedVfs }, { recordTrace: true });

    d.active = true;
    d.playing = true;
    d.finished = false;
    d.trace = result.trace || [];
    d.truncatedTrace = Boolean(result.truncatedTrace);
    d.index = -1;
    d.visitedLines.clear();
    d.appliedFileSteps.clear();
    d.modifiedApplied = [];
    d.execLine = null;
    d.execEvent = 'exec';
    d.inlineText = '';
    d.result = result;
    d.tabTitle = tab.title;
    d.elapsedMs = result.elapsedMs;
    d.tabId = tab.id;

    setConsoleOpen(true);
    state.statusKind = 'running';
    state.statusText = '逐行演示中...';
    updateStatusBar();

    // Reserve a live console block updated incrementally on each step
    appendConsoleEntry({
      kind: 'ok',
      title: `${tab.title}（逐行动画）`,
      time: formatTimeNow(),
      elapsedMs: result.elapsedMs,
      stdout: '',
      stderr: '',
      system: '',
    });
    d.consoleEntryIdx = state.outputs.length - 1;

    ensureCinemaDom();
    renderCinemaCode(tab.content, tab.title);
    renderCinemaVars(null);
    syncCinemaConsole('', '', '', '准备就绪', 'running');
    syncCinemaBar();

    openCinemaStage(() => {
      if (destroyed || !d.active) return;
      if (d.trace.length === 0) {
        d.playing = false;
        d.finished = true;
        syncDemoConsoleToStep(0);
        syncCinemaBar();
        return;
      }
      applyDemoStep(0, { animatePill: true, forward: true });
      scheduleNextDemoTick();
    });
    return result;
  }

  function toggleDemoPlayPause() {
    const d = state.demo;
    if (!d.active || d.finished) return;
    d.playing = !d.playing;
    if (d.playing) {
      state.statusKind = 'running';
      state.statusText = '逐行演示中...';
      updateStatusBar();
      scheduleNextDemoTick();
    } else {
      clearDemoTimer();
      state.statusKind = 'ready';
      state.statusText = '已暂停';
      updateStatusBar();
    }
    renderDemoBar();
    syncCinemaBar();
  }

  function stepDemo(delta) {
    const d = state.demo;
    if (!d.active || d.trace.length === 0) return;
    d.playing = false;
    clearDemoTimer();
    const target = Math.max(0, Math.min(d.trace.length - 1, d.index + delta));
    d.finished = target >= d.trace.length - 1;
    if (!d.finished) {
      state.statusKind = 'ready';
      state.statusText = '单步调试';
      updateStatusBar();
    }
    applyDemoStep(target, { animatePill: true, forward: delta > 0 });
  }

  function setDemoSpeed(ms) {
    const allowed = new Set([1100, 650, 300]);
    if (!allowed.has(ms)) return;
    state.demo.speedMs = ms;
    renderDemoBar();
    syncCinemaBar();
    if (state.demo.active && state.demo.playing && !state.demo.finished) {
      scheduleNextDemoTick();
    }
  }

  function replayDemo() {
    const tab = getActiveTab();
    if (!tab) return;
    tab.content = refs.textarea.value;
    startAnimatedRun(tab);
  }

  function exitDemoMode({ restorePresentation = true, instant = false } = {}) {
    clearDemoTimer();
    const d = state.demo;
    const wasActive = d.active;
    if (!wasActive && !cinemaOpen) return;

    const wasFinished = d.finished;
    const shown = Math.max(0, d.index + 1);
    const total = d.trace.length;
    const elapsed = d.elapsedMs;
    const hasErr = Boolean(d.result?.stderr);

    d.active = false;
    d.playing = false;
    d.finished = false;
    d.execLine = null;
    d.inlineText = '';
    d.visitedLines.clear();

    refs.execLine.classList.remove('is-visible');
    refs.inlineValue.classList.remove('is-visible');
    refs.demoBar.classList.remove('is-visible');
    refs.varsPanel.classList.remove('is-open');
    refs.editorWrap.classList.remove('is-demo-active');
    root.classList.remove('is-demo-mode');

    closeCinemaStage({ instant });

    if (refs.consoleMeta.textContent.startsWith('逐行演示中')) {
      if (wasFinished || (total > 0 && shown >= total)) {
        refs.consoleMeta.textContent = hasErr ? `运行出错 · ${elapsed} ms` : `执行完成 · ${elapsed} ms`;
        refs.consoleMeta.className = `pyide-console-meta ${hasErr ? 'is-err' : 'is-ok'}`;
      } else {
        refs.consoleMeta.textContent = `演示已结束 · ${shown}/${total} 步`;
        refs.consoleMeta.className = 'pyide-console-meta';
      }
    }

    updateGutterAndActiveLine();
    if (state.statusKind === 'running' || state.statusText === '已暂停' || state.statusText === '单步调试') {
      state.statusKind = 'ready';
      state.statusText = '就绪';
      updateStatusBar();
    }
    if (restorePresentation) {
      setPresentationMode?.(false);
    }
  }

  function runActive() {
    const tab = getActiveTab();
    if (!tab) return null;
    if (isTextFilePath(tab.path || tab.title)) {
      notify('纯文本文件 (.txt) 无法直接运行，请切换到 .py 脚本后运行', 'info');
      return null;
    }
    tab.content = refs.textarea.value;
    if (state.animEnabled) {
      return startAnimatedRun(tab);
    }

    if (state.demo.active) exitDemoMode();
    setConsoleOpen(true);

    state.statusKind = 'running';
    state.statusText = '正在运行...';
    updateStatusBar();

    const scriptDir = tab.path ? dirname(tab.path) : '/文档/Python项目';
    const result = runPythonCode(tab.content, {
      cwd: scriptDir,
      vfs: { getNode, readFile, writeFile, listDir, deleteNode },
    });
    const hasErr = Boolean(result.stderr);
    const modifiedNote = result.modifiedFiles && result.modifiedFiles.length > 0
      ? `文件已同步更新：${result.modifiedFiles.join('、')}`
      : '';

    appendConsoleEntry({
      kind: hasErr ? 'err' : 'ok',
      title: tab.title,
      time: formatTimeNow(),
      elapsedMs: result.elapsedMs,
      stdout: result.stdout,
      stderr: result.stderr,
      system: modifiedNote,
    });

    refs.consoleMeta.textContent = hasErr
      ? `运行出错 · ${result.elapsedMs} ms`
      : `执行完成 · ${result.elapsedMs} ms`;
    refs.consoleMeta.className = `pyide-console-meta ${hasErr ? 'is-err' : 'is-ok'}`;

    state.statusKind = hasErr ? 'err' : 'ok';
    state.statusText = hasErr ? '运行出错' : '运行完成';
    updateStatusBar();
    return result;
  }

  function clearConsole() {
    state.outputs = [];
    state.demo.consoleEntryIdx = -1;
    refs.consoleMeta.textContent = '等待运行';
    refs.consoleMeta.className = 'pyide-console-meta';
    renderConsole();
  }

  // ── Smart Editing Helpers (Tab, Shift+Tab, Enter, Ctrl+/) ───────

  function replaceRangePreserveUndo(start, end, text, newSelStart, newSelEnd) {
    const ta = refs.textarea;
    ta.focus();
    ta.setSelectionRange(start, end);
    let ok = false;
    try {
      ok = document.execCommand('insertText', false, text);
    } catch {
      ok = false;
    }
    if (!ok) {
      ta.setRangeText(text, start, end, 'end');
      handleInput();
    }
    ta.setSelectionRange(newSelStart, newSelEnd);
    updateGutterAndActiveLine();
    syncScroll();
  }

  function handleTabIndent(isShift) {
    const ta = refs.textarea;
    const val = ta.value;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;

    if (start === end && !isShift) {
      replaceRangePreserveUndo(start, end, INDENT_UNIT, start + INDENT_UNIT.length, start + INDENT_UNIT.length);
      return;
    }

    const lineStart = val.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = val.indexOf('\n', end);
    if (lineEnd === -1) lineEnd = val.length;
    if (end > start && val[end - 1] === '\n') lineEnd = end - 1;

    const block = val.slice(lineStart, lineEnd);
    const lines = block.split('\n');
    let firstDelta = 0;
    let totalDelta = 0;

    const updated = lines.map((ln, idx) => {
      if (!isShift) {
        if (idx === 0) firstDelta = INDENT_UNIT.length;
        totalDelta += INDENT_UNIT.length;
        return INDENT_UNIT + ln;
      }
      const match = ln.match(/^( {1,4}|\t)/);
      if (match) {
        const rm = match[0].length;
        if (idx === 0) firstDelta = -rm;
        totalDelta -= rm;
        return ln.slice(rm);
      }
      return ln;
    });

    const newStart = Math.max(lineStart, start + firstDelta);
    const newEnd = Math.max(newStart, end + totalDelta);
    replaceRangePreserveUndo(lineStart, lineEnd, updated.join('\n'), newStart, newEnd);
  }

  function handleSmartEnter() {
    const ta = refs.textarea;
    const val = ta.value;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    if (isActiveTextTab()) {
      replaceRangePreserveUndo(start, end, '\n', start + 1, start + 1);
      return;
    }
    const lineStart = val.lastIndexOf('\n', start - 1) + 1;
    const beforeCursor = val.slice(lineStart, start);
    const indentMatch = beforeCursor.match(/^[\t ]*/);
    let nextIndent = indentMatch ? indentMatch[0] : '';

    // Strip trailing comment when checking for trailing colon
    let codeOnly = beforeCursor;
    let inQ = null;
    for (let i = 0; i < beforeCursor.length; i++) {
      const c = beforeCursor[i];
      if (inQ) {
        if (c === '\\') i++;
        else if (c === inQ) inQ = null;
      } else if (c === '"' || c === "'") {
        inQ = c;
      } else if (c === '#') {
        codeOnly = beforeCursor.slice(0, i);
        break;
      }
    }
    if (codeOnly.trimEnd().endsWith(':')) {
      nextIndent += INDENT_UNIT;
    }

    const insert = '\n' + nextIndent;
    const pos = start + insert.length;
    replaceRangePreserveUndo(start, end, insert, pos, pos);
  }

  function handleToggleComment() {
    if (isActiveTextTab()) return;
    const ta = refs.textarea;
    const val = ta.value;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const lineStart = val.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = val.indexOf('\n', end);
    if (lineEnd === -1) lineEnd = val.length;
    if (end > start && val[end - 1] === '\n') lineEnd = end - 1;

    const lines = val.slice(lineStart, lineEnd).split('\n');
    const nonEmpty = lines.filter((l) => l.trim().length > 0);
    const shouldUncomment = nonEmpty.length > 0 && nonEmpty.every((l) => l.trimStart().startsWith('#'));

    let firstDelta = 0;
    let totalDelta = 0;

    const updated = lines.map((ln, idx) => {
      if (shouldUncomment) {
        const m = ln.match(/^(\s*)# ?/);
        if (m) {
          const rm = m[0].length - m[1].length;
          if (idx === 0) firstDelta = -rm;
          totalDelta -= rm;
          return m[1] + ln.slice(m[0].length);
        }
        return ln;
      }
      if (ln.trim().length === 0 && lines.length > 1) return ln;
      const ws = ln.match(/^\s*/)[0];
      if (idx === 0) firstDelta = 2;
      totalDelta += 2;
      return ws + '# ' + ln.slice(ws.length);
    });

    const newStart = Math.max(lineStart, start + firstDelta);
    const newEnd = Math.max(newStart, end + totalDelta);
    replaceRangePreserveUndo(lineStart, lineEnd, updated.join('\n'), newStart, newEnd);
  }

  // ── Event Handlers ──────────────────────────────────────────────

  function handleInput() {
    if (state.demo.active) {
      exitDemoMode();
    }
    const tab = getActiveTab();
    if (tab) {
      tab.content = refs.textarea.value;
    }
    renderHighlight();
    renderTabs();
    updateStatusBar();
  }

  function handleKeydown(e) {
    const isMod = e.ctrlKey || e.metaKey;

    if (e.key === 'Escape' && !state.activeModal && state.demo.active) {
      e.preventDefault();
      e.stopPropagation();
      exitDemoMode();
      return;
    }
    if (e.key === 'F5') {
      e.preventDefault();
      e.stopPropagation();
      runActive();
      return;
    }
    if (isMod && e.key.toLowerCase() === 's') {
      e.preventDefault();
      e.stopPropagation();
      saveActive();
      return;
    }
    if (isMod && e.key.toLowerCase() === 'n') {
      e.preventDefault();
      e.stopPropagation();
      newFile();
      return;
    }
    if (isMod && e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      runActive();
      return;
    }
    if (e.target === refs.textarea) {
      if (e.key === 'Tab') {
        e.preventDefault();
        handleTabIndent(e.shiftKey);
      } else if (e.key === 'Enter' && !isMod && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        handleSmartEnter();
      } else if (isMod && e.key === '/') {
        e.preventDefault();
        handleToggleComment();
      } else if (isMod && e.key.toLowerCase() === 'w') {
        const tab = getActiveTab();
        if (tab) {
          e.preventDefault();
          requestCloseTab(tab.id);
        }
      }
    }
  }

  function handleRootClick(e) {
    if (e.target === refs.sidebarBackdrop) {
      setSidebarOpen(false);
      return;
    }

    const demoBtn = e.target.closest('[data-demo]');
    if (demoBtn) {
      const act = demoBtn.dataset.demo;
      if (act === 'playpause') toggleDemoPlayPause();
      else if (act === 'prev') stepDemo(-1);
      else if (act === 'next') stepDemo(1);
      else if (act === 'replay') replayDemo();
      else if (act === 'exit') exitDemoMode();
      return;
    }

    const speedBtn = e.target.closest('[data-speed]');
    if (speedBtn) {
      setDemoSpeed(Number(speedBtn.dataset.speed));
      return;
    }

    const qkeyBtn = e.target.closest('.pyide-qkey');
    if (qkeyBtn) {
      const action = qkeyBtn.dataset.qkey;
      if (action === 'tab') {
        handleTabIndent(false);
      } else if (action === 'untab') {
        handleTabIndent(true);
      } else if (action === 'dismiss') {
        cancelPendingFocus();
        refs.textarea.blur();
      } else if (qkeyBtn.dataset.insert !== undefined) {
        const ch = qkeyBtn.dataset.insert;
        const start = refs.textarea.selectionStart || 0;
        const end = refs.textarea.selectionEnd || 0;
        replaceRangePreserveUndo(start, end, ch, start + ch.length, start + ch.length);
      }
      return;
    }

    const actBtn = e.target.closest('[data-act]');
    if (actBtn && !actBtn.closest('.pyide-modal-backdrop')) {
      const act = actBtn.dataset.act;
      if (act === 'toggle-sidebar') setSidebarOpen(!state.sidebarOpen);
      else if (act === 'close-sidebar') setSidebarOpen(false);
      else if (act === 'new') newFile();
      else if (act === 'open') {
        const active = getActiveTab();
        openExplorer(active?.path ? dirname(active.path) : '/文档/Python项目');
      } else if (act === 'save') saveActive();
      else if (act === 'run') runActive();
      else if (act === 'toggle-anim') {
        state.animEnabled = !state.animEnabled;
        refs.btnAnim.classList.toggle('is-active', state.animEnabled);
        refs.btnAnim.setAttribute('aria-pressed', String(state.animEnabled));
        notify(state.animEnabled ? '已开启逐行运行动画' : '已切换为即时运行', 'info');
      } else if (act === 'clear-out') clearConsole();
      else if (act === 'toggle-console') setConsoleOpen(!state.consoleOpen);
      else if (act === 'refresh-tree') renderSidebar();
      return;
    }

    const closeBtn = e.target.closest('[data-close-tab]');
    if (closeBtn) {
      e.stopPropagation();
      requestCloseTab(Number(closeBtn.dataset.closeTab));
      return;
    }

    const tabEl = e.target.closest('[data-tab-id]');
    if (tabEl) {
      activateTab(Number(tabEl.dataset.tabId));
      return;
    }

    const toggleDirBtn = e.target.closest('[data-toggle-dir]');
    if (toggleDirBtn) {
      const dir = toggleDirBtn.dataset.toggleDir;
      if (state.collapsedDirs.has(dir)) state.collapsedDirs.delete(dir);
      else state.collapsedDirs.add(dir);
      renderSidebar();
      return;
    }

    const fileBtn = e.target.closest('[data-file-path]');
    if (fileBtn) {
      openFile(fileBtn.dataset.filePath);
    }
  }

  function handleQuickKeyPointerDown(e) {
    if (e.target.closest('.pyide-qkey')) {
      // Keep textarea focused so mobile soft keyboard never flickers on symbol taps
      e.preventDefault();
    }
  }

  function handleVfsChange(e) {
    const detail = e?.detail || {};
    let changedActive = false;

    for (const tab of state.tabs) {
      if (!tab.path) continue;
      // Handle explicit rename payload (direct file rename or parent folder rename)
      if (detail.type === 'rename' && detail.oldPath && detail.newPath) {
        if (detail.oldPath === tab.path) {
          tab.path = detail.newPath;
          tab.title = basename(detail.newPath);
          tab.missing = false;
          changedActive = changedActive || tab.id === state.activeTabId;
          continue;
        }
        const prefix = detail.oldPath.replace(/\/+$/, '') + '/';
        if (tab.path.startsWith(prefix)) {
          tab.path = detail.newPath.replace(/\/+$/, '') + '/' + tab.path.slice(prefix.length);
          tab.title = basename(tab.path);
          tab.missing = false;
          changedActive = changedActive || tab.id === state.activeTabId;
          continue;
        }
      }
      const node = getNode(tab.path);
      if (!node) {
        if (!tab.missing) {
          tab.missing = true;
          changedActive = changedActive || tab.id === state.activeTabId;
          appendConsoleEntry({
            kind: 'sys',
            title: tab.title,
            time: formatTimeNow(),
            system: `文件「${tab.path}」已被外部删除或移动，当前编辑内容仍保留在标签页中，可点击「保存」另存。`,
          });
        }
      } else {
        tab.missing = false;
        // Silently sync clean tabs if edited elsewhere
        if (!isTabDirty(tab) && typeof node.content === 'string' && node.content !== tab.savedContent) {
          tab.content = node.content;
          tab.savedContent = node.content;
          if (tab.id === state.activeTabId) {
            refs.textarea.value = tab.content;
            renderHighlight();
          }
        }
      }
    }

    renderSidebar();
    renderTabs();
    if (changedActive) updateStatusBar();
  }

  // Console Splitter Drag (with pointer capture for smooth touch dragging)
  let dragState = null;
  function handleSplitterDown(e) {
    if (!state.consoleOpen) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    dragState = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startHeight: refs.console.getBoundingClientRect().height,
    };
    try {
      if (typeof refs.splitter.setPointerCapture === 'function' && e.pointerId !== undefined) {
        refs.splitter.setPointerCapture(e.pointerId);
      }
    } catch {
      /* ignore */
    }
    refs.splitter.classList.add('is-dragging');
    document.body.style.cursor = 'ns-resize';
  }

  function clampConsoleHeight(height) {
    const rootH = root.getBoundingClientRect().height || 520;
    const maxH = Math.max(84, rootH - 180);
    return Math.min(maxH, Math.max(84, height));
  }

  function handlePointerMove(e) {
    if (!dragState) return;
    if (dragState.pointerId !== undefined && e.pointerId !== undefined && e.pointerId !== dragState.pointerId) {
      return;
    }
    const nextH = clampConsoleHeight(dragState.startHeight + (dragState.startY - e.clientY));
    state.consoleHeight = nextH;
    refs.console.style.height = `${nextH}px`;
  }

  function endSplitterDrag(e) {
    if (!dragState) return;
    if (e && dragState.pointerId !== undefined && e.pointerId !== undefined && e.pointerId !== dragState.pointerId) {
      return;
    }
    const pid = dragState.pointerId;
    dragState = null;
    try {
      if (typeof refs.splitter.releasePointerCapture === 'function' && pid !== undefined) {
        refs.splitter.releasePointerCapture(pid);
      }
    } catch {
      /* ignore */
    }
    refs.splitter.classList.remove('is-dragging');
    document.body.style.cursor = '';
  }

  let lastCompact = isCompactLayout();
  function handleLayoutChange() {
    if (destroyed) return;
    refreshEditorMetrics();
    const compact = isCompactLayout();
    if (compact && !lastCompact && state.sidebarOpen) {
      setSidebarOpen(false);
    } else {
      updateSidebarBackdrop();
    }
    lastCompact = compact;
    if (state.consoleOpen) {
      const clamped = clampConsoleHeight(state.consoleHeight);
      if (clamped !== state.consoleHeight) {
        state.consoleHeight = clamped;
        refs.console.style.height = `${clamped}px`;
      }
    }
    updateGutterAndActiveLine();
    syncScroll();
  }

  const handleCursorUpdate = () => updateGutterAndActiveLine();

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => handleLayoutChange());
    resizeObserver.observe(root);
  }

  // Wire listeners
  refs.textarea.addEventListener('input', handleInput);
  refs.textarea.addEventListener('scroll', syncScroll, { passive: true });
  refs.textarea.addEventListener('click', handleCursorUpdate);
  refs.textarea.addEventListener('keyup', handleCursorUpdate);
  refs.textarea.addEventListener('mouseup', handleCursorUpdate);
  if (refs.quickkeys) {
    refs.quickkeys.addEventListener('pointerdown', handleQuickKeyPointerDown);
  }
  root.addEventListener('keydown', handleKeydown);
  root.addEventListener('click', handleRootClick);
  refs.splitter.addEventListener('pointerdown', handleSplitterDown);
  refs.splitter.addEventListener('pointercancel', endSplitterDrag);
  refs.splitter.addEventListener('lostpointercapture', endSplitterDrag);
  window.addEventListener('pointermove', handlePointerMove);
  window.addEventListener('pointerup', endSplitterDrag);
  window.addEventListener('pointercancel', endSplitterDrag);
  window.addEventListener('resize', handleLayoutChange);
  window.addEventListener('orientationchange', handleLayoutChange);
  window.addEventListener(VFS_EVENTS, handleVfsChange);

  // Initialize responsive sidebar & live editor metrics before opening initial file
  refreshEditorMetrics();
  if (lastCompact) {
    setSidebarOpen(false);
  } else {
    updateSidebarBackdrop();
  }

  // Initial file selection
  const initialCandidates = [
    context.initialFilePath,
    '/桌面/welcome_demo.py',
    '/文档/Python项目/hello_world.py',
  ].filter(Boolean);

  let opened = false;
  for (const p of initialCandidates) {
    if (getNode(p)) {
      openFile(p);
      opened = true;
      break;
    }
  }
  if (!opened) {
    const { groups } = collectVfsFoldersAndPyFiles();
    if (groups.length > 0 && groups[0].files.length > 0) {
      openFile(groups[0].files[0].path);
    } else {
      newFile();
    }
  }

  function destroy() {
    destroyed = true;
    cancelPendingFocus();
    clearDemoTimer();
    if (state.demo.active) {
      exitDemoMode({ restorePresentation: true, instant: true });
    }
    destroyCinemaDom();
    endSplitterDrag();
    closeModal(false);
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    refs.textarea.removeEventListener('input', handleInput);
    refs.textarea.removeEventListener('scroll', syncScroll);
    refs.textarea.removeEventListener('click', handleCursorUpdate);
    refs.textarea.removeEventListener('keyup', handleCursorUpdate);
    refs.textarea.removeEventListener('mouseup', handleCursorUpdate);
    if (refs.quickkeys) {
      refs.quickkeys.removeEventListener('pointerdown', handleQuickKeyPointerDown);
    }
    root.removeEventListener('keydown', handleKeydown);
    root.removeEventListener('click', handleRootClick);
    refs.splitter.removeEventListener('pointerdown', handleSplitterDown);
    refs.splitter.removeEventListener('pointercancel', endSplitterDrag);
    refs.splitter.removeEventListener('lostpointercapture', endSplitterDrag);
    window.removeEventListener('pointermove', handlePointerMove);
    window.removeEventListener('pointerup', endSplitterDrag);
    window.removeEventListener('pointercancel', endSplitterDrag);
    window.removeEventListener('resize', handleLayoutChange);
    window.removeEventListener('orientationchange', handleLayoutChange);
    window.removeEventListener(VFS_EVENTS, handleVfsChange);
    if (containerEl.contains(root)) containerEl.removeChild(root);
  }

  return {
    openFile,
    newFile,
    saveActive,
    runActive,
    destroy,
  };
}
