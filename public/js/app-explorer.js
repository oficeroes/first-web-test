/**
 * Windows 11 Light Mode File Explorer application.
 * Exclusively displays folders and Python (.py) source files backed by vfs.js.
 */

import {
  VFS_EVENTS,
  listDir,
  getNode,
  readFile,
  createFile,
  createFolder,
  renameNode,
  deleteNode,
  searchFiles,
  getRoots,
} from './vfs.js';

const PROTECTED_PATHS = new Set(['/', '/桌面', '/文档', '/下载', '/文档/Python项目', '/文档/算法演示']);
const DEFAULT_PATH = '/桌面';
const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' });
let instanceCounter = 0;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizePath(rawPath) {
  if (typeof rawPath !== 'string') return '/';
  let p = rawPath.trim().replace(/\\/g, '/');
  if (p === '此电脑' || p === '我的电脑' || p.toLowerCase() === 'c:' || p.toLowerCase() === 'c:/') {
    return '/';
  }
  if (/^[a-zA-Z]:/.test(p)) {
    p = p.slice(2);
  }
  if (!p || p === '/' || p === '.') return '/';
  if (!p.startsWith('/')) p = `/${p}`;
  const parts = [];
  for (const seg of p.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return parts.length === 0 ? '/' : `/${parts.join('/')}`;
}

function getParentPath(path) {
  const norm = normalizePath(path);
  if (norm === '/') return null;
  const idx = norm.lastIndexOf('/');
  return idx <= 0 ? '/' : norm.slice(0, idx);
}

function getBaseName(path) {
  const norm = normalizePath(path);
  if (norm === '/') return '此电脑';
  const idx = norm.lastIndexOf('/');
  return norm.slice(idx + 1);
}

function toDisplayPath(path) {
  const norm = normalizePath(path);
  if (norm === '/') return 'C:\\';
  return `C:${norm.replace(/\//g, '\\')}`;
}

function formatSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}/${mm}/${dd} ${hh}:${min}`;
}

function buildSvgDefs(prefix) {
  return `
    <svg class="exp-svg-defs" width="0" height="0" aria-hidden="true">
      <defs>
        <linearGradient id="${prefix}-folder-back" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#E3A018"/>
          <stop offset="100%" stop-color="#C98500"/>
        </linearGradient>
        <linearGradient id="${prefix}-folder-front" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#FCE181"/>
          <stop offset="55%" stop-color="#F5C242"/>
          <stop offset="100%" stop-color="#E8A817"/>
        </linearGradient>
        <linearGradient id="${prefix}-py-blue" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#387EB8"/>
          <stop offset="100%" stop-color="#2E5F8A"/>
        </linearGradient>
        <linearGradient id="${prefix}-py-yellow" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FFE052"/>
          <stop offset="100%" stop-color="#F7B724"/>
        </linearGradient>
        <linearGradient id="${prefix}-desktop-scr" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#4CC2FF"/>
          <stop offset="100%" stop-color="#0067C0"/>
        </linearGradient>
        <linearGradient id="${prefix}-doc-bg" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#FFFFFF"/>
          <stop offset="100%" stop-color="#E7EEF6"/>
        </linearGradient>
        <linearGradient id="${prefix}-drive-top" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#C7CDD4"/>
          <stop offset="100%" stop-color="#9BA4AE"/>
        </linearGradient>
      </defs>
    </svg>
  `;
}

function makeIcons(prefix) {
  return {
    folder: `<svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="url(#${prefix}-folder-back)" d="M2 6C2 4.895 2.895 4 4 4H8.6C9.13 4 9.639 4.211 10.014 4.586L11.414 5.986C11.789 6.361 12.298 6.571 12.828 6.571H20C21.105 6.571 22 7.467 22 8.571V18C22 19.105 21.105 20 20 20H4C2.895 20 2 19.105 2 18V6Z"/>
      <path fill="url(#${prefix}-folder-front)" d="M2 9.5C2 8.672 2.672 8 3.5 8H20.5C21.328 8 22 8.672 22 9.5V18C22 19.105 21.105 20 20 20H4C2.895 20 2 19.105 2 18V9.5Z"/>
      <path stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="0.7" d="M2.5 8.8H21.5"/>
    </svg>`,

    folderCode: `<svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="url(#${prefix}-folder-back)" d="M2 6C2 4.895 2.895 4 4 4H8.6C9.13 4 9.639 4.211 10.014 4.586L11.414 5.986C11.789 6.361 12.298 6.571 12.828 6.571H20C21.105 6.571 22 7.467 22 8.571V18C22 19.105 21.105 20 20 20H4C2.895 20 2 19.105 2 18V6Z"/>
      <path fill="url(#${prefix}-folder-front)" d="M2 9.5C2 8.672 2.672 8 3.5 8H20.5C21.328 8 22 8.672 22 9.5V18C22 19.105 21.105 20 20 20H4C2.895 20 2 19.105 2 18V9.5Z"/>
      <path fill="none" stroke="#1E5D93" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" d="M10.2 12.3L8.2 14.3L10.2 16.3M13.8 12.3L15.8 14.3L13.8 16.3"/>
    </svg>`,

    pyFile: `<svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#FFFFFF" stroke="#CFD6DF" stroke-width="1" d="M6 2.5H14.2L19 7.3V20C19 20.828 18.328 21.5 17.5 21.5H6.5C5.672 21.5 5 20.828 5 20V3.5C5 2.948 5.448 2.5 6 2.5Z"/>
      <path fill="#E8EEF5" d="M14 2.6V6.8C14 7.352 14.448 7.8 15 7.8H18.9L14 2.6Z"/>
      <g transform="translate(6.6, 8.6) scale(0.45)">
        <path fill="url(#${prefix}-py-blue)" d="M11.9 2C7.4 2 7.7 3.9 7.7 3.9V6H12V6.7H6.1C6.1 6.7 3 6.35 3 11.2C3 16.05 5.7 15.85 5.7 15.85H7.3V13.6C7.3 13.6 7.2 10.9 9.95 10.9H14.2C14.2 10.9 16.7 10.94 16.7 8.45V4.45C16.7 4.45 17.08 2 11.9 2ZM9.45 3.45A0.85 0.85 0 1 1 9.45 5.15A0.85 0.85 0 1 1 9.45 3.45Z"/>
        <path fill="url(#${prefix}-py-yellow)" d="M12.1 22C16.6 22 16.3 20.1 16.3 20.1V18H12V17.3H17.9C17.9 17.3 21 17.65 21 12.8C21 7.95 18.3 8.15 18.3 8.15H16.7V10.4C16.7 10.4 16.8 13.1 14.05 13.1H9.8C9.8 13.1 7.3 13.06 7.3 15.55V19.55C7.3 19.55 6.92 22 12.1 22ZM14.55 20.55A0.85 0.85 0 1 1 14.55 18.85A0.85 0.85 0 1 1 14.55 20.55Z"/>
      </g>
    </svg>`,

    txtFile: `<svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#FFFFFF" stroke="#CFD6DF" stroke-width="1" d="M6 2.5H14.2L19 7.3V20C19 20.828 18.328 21.5 17.5 21.5H6.5C5.672 21.5 5 20.828 5 20V3.5C5 2.948 5.448 2.5 6 2.5Z"/>
      <path fill="#E8EEF5" d="M14 2.6V6.8C14 7.352 14.448 7.8 15 7.8H18.9L14 2.6Z"/>
      <line x1="7.5" y1="10" x2="15.8" y2="10" stroke="#94A3B8" stroke-width="1.3" stroke-linecap="round"/>
      <line x1="7.5" y1="13" x2="16.5" y2="13" stroke="#94A3B8" stroke-width="1.3" stroke-linecap="round"/>
      <line x1="7.5" y1="16" x2="13" y2="16" stroke="#94A3B8" stroke-width="1.3" stroke-linecap="round"/>
      <rect x="6.8" y="17.8" width="10.4" height="2.4" rx="0.8" fill="#475569"/>
      <text x="12" y="19.6" text-anchor="middle" fill="#FFFFFF" font-size="2.1" font-family="system-ui, sans-serif" font-weight="700" letter-spacing="0.2">TXT</text>
    </svg>`,

    desktop: `<svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2.5" y="4" width="19" height="12.5" rx="1.8" fill="url(#${prefix}-desktop-scr)" stroke="#0052A3" stroke-width="0.6"/>
      <path fill="#FFFFFF" fill-opacity="0.22" d="M3.5 14C7.5 11.2 12.5 12 20.5 7.5V15.5H3.5V14Z"/>
      <path fill="#8D99A6" d="M10 16.5H14V19H10z"/>
      <rect x="7.5" y="18.7" width="9" height="1.6" rx="0.8" fill="#6E7A88"/>
    </svg>`,

    documents: `<svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="url(#${prefix}-doc-bg)" stroke="#7EA4CE" stroke-width="1" d="M6 2.5H14L18.5 7V20C18.5 20.828 17.828 21.5 17 21.5H6C5.172 21.5 4.5 20.828 4.5 20V4C4.5 3.172 5.172 2.5 6 2.5Z"/>
      <path fill="#D0E1F4" d="M14 2.5V7H18.5L14 2.5Z"/>
      <path stroke="#3B79BC" stroke-width="1.4" stroke-linecap="round" d="M8 11H15M8 14.5H15M8 18H12"/>
    </svg>`,

    downloads: `<svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#E3F2FD" stroke="#64B5F6" stroke-width="1" d="M4.5 15.5H19.5V18.5C19.5 19.605 18.605 20.5 17.5 20.5H6.5C5.395 20.5 4.5 19.605 4.5 18.5V15.5Z"/>
      <path fill="none" stroke="#0067C0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 4.5V14.5M8.2 11.2L12 15L15.8 11.2"/>
    </svg>`,

    computer: `<svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="11.5" rx="1.6" fill="url(#${prefix}-desktop-scr)"/>
      <rect x="8.5" y="16" width="7" height="2" fill="#8C97A4"/>
      <rect x="6.5" y="18" width="11" height="1.8" rx="0.9" fill="#636E7A"/>
    </svg>`,

    drive: `<svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="10" width="18" height="8.5" rx="1.8" fill="#E6EAEF" stroke="#9AA3AD" stroke-width="0.9"/>
      <path fill="url(#${prefix}-drive-top)" d="M5 6H19L21 10.5H3L5 6Z"/>
      <rect x="5" y="14.2" width="14" height="2" rx="0.7" fill="#C7CFD8"/>
      <rect x="5" y="14.2" width="6.5" height="2" rx="0.7" fill="#0078D4"/>
      <circle cx="17.3" cy="12.2" r="0.9" fill="#2E7D32"/>
    </svg>`,

    back: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M13 8H3.5M7 4L3 8l4 4"/></svg>`,
    forward: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h9.5M9 4l4 4-4 4"/></svg>`,
    up: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V3.5M4 7l4-4 4 4"/></svg>`,
    refresh: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="M13 8a5 5 0 1 1-1.46-3.54L13 6M13 2.8V6H9.8"/></svg>`,
    chevronRight: `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 2.5L8 6l-3.5 3.5"/></svg>`,
    chevronDown: `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 4.5L6 8l3.5-3.5"/></svg>`,
    search: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L13.8 13.8"/></svg>`,
    close: `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7"/></svg>`,
    plus: `<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M7 2.5v9M2.5 7h9"/></svg>`,
    cut: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="4.5" cy="4.5" r="2"/><circle cx="4.5" cy="11.5" r="2"/><path d="M6.2 5.7L13 11.5M6.2 10.3L13 4.5"/></svg>`,
    copy: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><rect x="5.5" y="5" width="7.5" height="8.5" rx="1.2"/><path d="M10.5 5V3.7A1.2 1.2 0 0 0 9.3 2.5H4.2A1.2 1.2 0 0 0 3 3.7v6.6a1.2 1.2 0 0 0 1.2 1.2H5.5"/></svg>`,
    paste: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="9" height="10.5" rx="1.2"/><path d="M6 3.5V2.8A.8.8 0 0 1 6.8 2h2.4a.8.8 0 0 1 .8.8v.7"/><path d="M6 8h4M6 10.8h2.8"/></svg>`,
    rename: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 11.5v2h2l7.2-7.2-2-2-7.2 7.2z"/><path d="M9 4.7l2 2M12.5 13.5h1"/></svg>`,
    trash: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M2.8 4.2h10.4M6 4.2V2.9a.7.7 0 0 1 .7-.7h2.6a.7.7 0 0 1 .7.7v1.3M4.2 4.2l.7 9a1 1 0 0 0 1 .9h4.2a1 1 0 0 0 1-.9l.7-9M6.7 7v4M9.3 7v4"/></svg>`,
    sort: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3v10M2.8 5.2L5 3l2.2 2.2M11 13V3M8.8 10.8L11 13l2.2-2.2"/></svg>`,
    viewList: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M3 4h10M3 8h10M3 12h10"/></svg>`,
    viewGrid: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="0.8"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="0.8"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="0.8"/><rect x="9" y="9" width="4.5" height="4.5" rx="0.8"/></svg>`,
    check: `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2.2 6.3L4.8 8.9L9.8 3.2"/></svg>`,
    open: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 3.5H3.8A1.3 1.3 0 0 0 2.5 4.8v7.4A1.3 1.3 0 0 0 3.8 13.5h7.4a1.3 1.3 0 0 0 1.3-1.3V9.5"/><path d="M9.5 2.5h4v4M13.3 2.7L7.5 8.5"/></svg>`,
    link: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M6.8 9.2l2.4-2.4M5.7 11.4l-.8.8a2.3 2.3 0 1 1-3.2-3.2l2-2a2.3 2.3 0 0 1 3.2 0M10.3 4.6l.8-.8a2.3 2.3 0 1 1 3.2 3.2l-2 2a2.3 2.3 0 0 1-3.2 0"/></svg>`,
    menu: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M2.5 4h11M2.5 8h11M2.5 12h11"/></svg>`,
  };
}

function getRootIconKey(iconName) {
  switch (iconName) {
    case 'desktop':
      return 'desktop';
    case 'documents':
      return 'documents';
    case 'folder-code':
      return 'folderCode';
    case 'downloads':
      return 'downloads';
    default:
      return 'folder';
  }
}

function getFolderIcon(icons, path) {
  if (path === '/') return icons.computer;
  if (path === '/桌面') return icons.desktop;
  if (path === '/文档') return icons.documents;
  if (path === '/下载') return icons.downloads;
  if (path === '/文档/Python项目') return icons.folderCode;
  return icons.folder;
}

function getNodeIcon(icons, node) {
  if (!node) return icons.folder;
  if (node.type === 'folder') {
    if (node.path === '/文档/Python项目') return icons.folderCode;
    return icons.folder;
  }
  if (node.ext === '.txt' || String(node.name || '').toLowerCase().endsWith('.txt')) {
    return icons.txtFile;
  }
  return icons.pyFile;
}

function getNodeTypeLabel(node) {
  if (!node || node.type === 'folder') return '文件夹';
  if (node.ext === '.txt' || String(node.name || '').toLowerCase().endsWith('.txt')) {
    return '文本文档';
  }
  return 'Python 源文件';
}

/**
 * Mount the Windows 11 File Explorer inside containerEl.
 * @param {HTMLElement} containerEl
 * @param {{
 *   openPythonFile: (filePath: string) => void,
 *   notify?: (msg: string, type?: string) => void,
 *   setWindowTitle?: (title: string) => void,
 *   initialPath?: string
 * }} context
 * @returns {{ navigate: (dirPath: string) => void, refresh: () => void, destroy: () => void }}
 */
export function mountExplorer(containerEl, context = {}) {
  instanceCounter += 1;
  const uid = `exp${instanceCounter}`;
  const icons = makeIcons(uid);

  const notify = (msg, type = 'info') => {
    if (typeof context.notify === 'function') {
      context.notify(msg, type);
    }
  };

  const setWindowTitle = (title) => {
    if (typeof context.setWindowTitle === 'function') {
      context.setWindowTitle(title);
    }
  };

  const openPythonFile = (filePath) => {
    if (typeof context.openPythonFile === 'function') {
      context.openPythonFile(filePath);
    }
  };

  const initialDir = (() => {
    const candidate = normalizePath(context.initialPath || DEFAULT_PATH);
    const node = getNode(candidate);
    return node && node.type === 'folder' ? candidate : DEFAULT_PATH;
  })();

  let tabCounter = 1;
  const state = {
    tabs: [{ id: `t-${tabCounter}`, path: initialDir, history: [initialDir], historyIndex: 0 }],
    activeTabId: `t-${tabCounter}`,
    viewMode: 'details', // 'details' | 'icons'
    sortBy: 'name', // 'name' | 'modified' | 'size'
    sortDir: 'asc', // 'asc' | 'desc'
    selectedPath: null,
    editingPath: false,
    renamingPath: null,
    searchQuery: '',
    clipboard: null, // { mode: 'copy' | 'cut', path: string, type: 'file' | 'folder' }
    openDropdown: null, // 'new' | 'sort' | 'view' | null
    contextMenu: null, // { x, y, targetPath | null }
    modal: null, // { kind: 'new-file'|'new-folder'|'delete', ... }
    sidebarOpen: false,
    visibleItems: [],
  };

  let destroyed = false;
  let pendingEnterPath = null;
  let suppressClickUntil = 0;
  let lastTouchActivateAt = 0;
  let lastLongPressAt = 0;

  const touchTap = {
    pointerId: null,
    startX: 0,
    startY: 0,
    moved: false,
    targetPath: null,
    lastTime: 0,
    lastPath: null,
    lastX: 0,
    lastY: 0,
  };

  const longPress = {
    timer: null,
    pointerId: null,
    startX: 0,
    startY: 0,
    targetPath: null,
    fired: false,
  };

  function clearLongPress() {
    if (longPress.timer !== null) {
      clearTimeout(longPress.timer);
      longPress.timer = null;
    }
    longPress.pointerId = null;
    longPress.targetPath = null;
  }

  const getActiveTab = () => state.tabs.find((t) => t.id === state.activeTabId) || state.tabs[0];
  const getCurrentPath = () => getActiveTab().path;
  const isSearching = () => state.searchQuery.trim().length > 0;

  function sortNodes(nodes) {
    const copy = nodes.slice();
    copy.sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === 'folder' ? -1 : 1;
      }
      let cmp = 0;
      if (state.sortBy === 'modified') {
        cmp = String(a.modified || '').localeCompare(String(b.modified || ''));
      } else if (state.sortBy === 'size') {
        cmp = (a.size || 0) - (b.size || 0);
      } else {
        cmp = collator.compare(a.name, b.name);
      }
      return state.sortDir === 'desc' ? -cmp : cmp;
    });
    return copy;
  }

  function computeItems() {
    if (isSearching()) {
      const results = searchFiles(state.searchQuery);
      return state.sortBy === 'name' && state.sortDir === 'asc' ? results : sortNodes(results);
    }
    return sortNodes(listDir(getCurrentPath()));
  }

  function updateTitle() {
    const cur = getCurrentPath();
    const label = cur === '/' ? '此电脑' : getBaseName(cur);
    setWindowTitle(`${label} - 文件资源管理器`);
  }

  function findUniqueChildName(dirPath, desiredName, isFile) {
    const existing = new Set(listDir(dirPath).map((n) => n.name.toLowerCase()));
    if (!existing.has(desiredName.toLowerCase())) {
      return desiredName;
    }
    const lower = desiredName.toLowerCase();
    const dot = lower.lastIndexOf('.');
    const ext = isFile && dot >= 0 ? desiredName.slice(dot) : (isFile ? '.py' : '');
    const stem = isFile && dot >= 0 ? desiredName.slice(0, dot) : desiredName;
    let candidate = `${stem}_副本${ext}`;
    let counter = 2;
    while (existing.has(candidate.toLowerCase())) {
      candidate = `${stem}_副本${counter}${ext}`;
      counter += 1;
    }
    return candidate;
  }

  function copyNodeRecursive(sourcePath, targetDir, topLevelName = null) {
    const src = getNode(sourcePath);
    if (!src) {
      throw new Error('源项目已不存在');
    }
    if (src.type === 'file') {
      const name = topLevelName || findUniqueChildName(targetDir, src.name, true);
      const content = readFile(sourcePath) ?? '';
      return createFile(targetDir, name, content);
    }
    const folderName = topLevelName || findUniqueChildName(targetDir, src.name, false);
    const created = createFolder(targetDir, folderName);
    for (const child of listDir(sourcePath)) {
      copyNodeRecursive(child.path, created.path, child.name);
    }
    return created;
  }

  function closeTransientUI() {
    state.openDropdown = null;
    state.contextMenu = null;
  }

  function navigate(rawDirPath, opts = {}) {
    const target = normalizePath(rawDirPath);
    const node = getNode(target);
    if (!node || node.type !== 'folder') {
      notify(`无法访问路径：${rawDirPath}`, 'warning');
      return;
    }
    const tab = getActiveTab();
    if (!opts.keepSearch) {
      state.searchQuery = '';
      if (searchInputEl) searchInputEl.value = '';
    }
    state.editingPath = false;
    state.renamingPath = null;
    state.sidebarOpen = false;
    closeTransientUI();

    if (!opts.fromHistory && target !== tab.path) {
      tab.history = tab.history.slice(0, tab.historyIndex + 1);
      tab.history.push(target);
      tab.historyIndex = tab.history.length - 1;
    }
    tab.path = target;
    state.selectedPath = opts.selectPath || null;
    updateTitle();
    render();
  }

  function goBack() {
    const tab = getActiveTab();
    if (tab.historyIndex <= 0) return;
    tab.historyIndex -= 1;
    navigate(tab.history[tab.historyIndex], { fromHistory: true });
  }

  function goForward() {
    const tab = getActiveTab();
    if (tab.historyIndex >= tab.history.length - 1) return;
    tab.historyIndex += 1;
    navigate(tab.history[tab.historyIndex], { fromHistory: true });
  }

  function goUp() {
    const parent = getParentPath(getCurrentPath());
    if (parent !== null) {
      navigate(parent);
    }
  }

  function addTab(path = DEFAULT_PATH) {
    tabCounter += 1;
    const norm = normalizePath(path);
    const valid = getNode(norm)?.type === 'folder' ? norm : DEFAULT_PATH;
    const newTab = { id: `t-${tabCounter}`, path: valid, history: [valid], historyIndex: 0 };
    state.tabs.push(newTab);
    state.activeTabId = newTab.id;
    state.searchQuery = '';
    if (searchInputEl) searchInputEl.value = '';
    state.selectedPath = null;
    state.renamingPath = null;
    state.editingPath = false;
    closeTransientUI();
    updateTitle();
    render();
  }

  function closeTab(tabId) {
    if (state.tabs.length <= 1) {
      navigate(DEFAULT_PATH);
      return;
    }
    const idx = state.tabs.findIndex((t) => t.id === tabId);
    if (idx < 0) return;
    state.tabs.splice(idx, 1);
    if (state.activeTabId === tabId) {
      const next = state.tabs[Math.min(idx, state.tabs.length - 1)];
      state.activeTabId = next.id;
      state.selectedPath = null;
      state.renamingPath = null;
      state.editingPath = false;
      updateTitle();
    }
    render();
  }

  function activateNode(node) {
    if (!node) return;
    if (node.type === 'folder') {
      navigate(node.path);
    } else if (
      node.type === 'file' &&
      (node.ext === '.py' || node.ext === '.txt' ||
        node.name.toLowerCase().endsWith('.py') || node.name.toLowerCase().endsWith('.txt'))
    ) {
      openPythonFile(node.path);
    } else {
      notify('当前系统仅支持打开 Python 文件（.py）与文本文档（.txt）', 'warning');
    }
  }

  function startInlineRename(path) {
    if (!path) return;
    if (PROTECTED_PATHS.has(path)) {
      notify('系统默认目录不支持重命名', 'warning');
      return;
    }
    closeTransientUI();
    state.selectedPath = path;
    state.renamingPath = path;
    renderContent();
    renderStatusBar();

    const input = rootEl.querySelector('.exp-rename-input');
    if (input) {
      input.focus();
      const val = input.value;
      const lower = val.toLowerCase();
      const dotIdx = (lower.endsWith('.py') || lower.endsWith('.txt')) ? val.lastIndexOf('.') : val.length;
      input.setSelectionRange(0, dotIdx);
    }
  }

  function commitInlineRename(rawNewName) {
    const path = state.renamingPath;
    if (!path) return;
    state.renamingPath = null;
    const node = getNode(path);
    if (!node) {
      render();
      return;
    }
    const trimmed = String(rawNewName ?? '').trim();
    if (!trimmed || trimmed === node.name) {
      renderContent();
      return;
    }
    try {
      const updated = renameNode(path, trimmed);
      state.selectedPath = updated.path;
      notify(`已重命名为 ${updated.name}`, 'success');
      render();
    } catch (err) {
      notify(err.message || '重命名失败', 'error');
      renderContent();
    }
  }

  function openNewModal(kind) {
    if (isSearching()) {
      notify('请先退出搜索视图再新建项目', 'warning');
      return;
    }
    closeTransientUI();
    const defaultValue =
      kind === 'new-file'
        ? findUniqueChildName(getCurrentPath(), 'script.py', true)
        : kind === 'new-txt'
          ? findUniqueChildName(getCurrentPath(), 'notes.txt', true)
          : findUniqueChildName(getCurrentPath(), '新建文件夹', false);

    state.modal = {
      kind,
      value: defaultValue,
      error: '',
    };
    renderCommandBar();
    renderContextMenu();
    renderModal();
    const input = rootEl.querySelector('.exp-modal-input');
    if (input) {
      input.focus();
      const dotIdx = (kind === 'new-file' || kind === 'new-txt') ? input.value.lastIndexOf('.') : -1;
      const end = dotIdx > 0 ? dotIdx : input.value.length;
      input.setSelectionRange(0, end);
    }
  }

  function openDeleteModal(path) {
    if (!path) return;
    if (PROTECTED_PATHS.has(path)) {
      notify('系统默认目录不支持删除', 'warning');
      return;
    }
    const node = getNode(path);
    if (!node) return;
    closeTransientUI();
    const hasChildren = node.type === 'folder' && listDir(node.path).length > 0;
    state.modal = {
      kind: 'delete',
      path: node.path,
      name: node.name,
      isFolder: node.type === 'folder',
      hasChildren,
    };
    renderCommandBar();
    renderContextMenu();
    renderModal();
    const confirmBtn = rootEl.querySelector('[data-modal-confirm]');
    if (confirmBtn) confirmBtn.focus();
  }

  function setClipboard(mode, path) {
    if (!path) return;
    const node = getNode(path);
    if (!node) return;
    if (mode === 'cut' && PROTECTED_PATHS.has(path)) {
      notify('系统默认目录不支持剪切移动', 'warning');
      return;
    }
    state.clipboard = { mode, path: node.path, type: node.type, name: node.name };
    notify(mode === 'cut' ? `已剪切 ${node.name}` : `已复制 ${node.name}`, 'info');
    renderCommandBar();
    renderContent();
  }

  function pasteClipboard() {
    if (!state.clipboard) return;
    if (isSearching()) {
      notify('请先退出搜索视图再执行粘贴', 'warning');
      return;
    }
    const targetDir = getCurrentPath();
    const { mode, path: srcPath } = state.clipboard;
    const srcNode = getNode(srcPath);
    if (!srcNode) {
      state.clipboard = null;
      notify('剪贴板中的项目已不存在', 'warning');
      render();
      return;
    }

    if (srcNode.type === 'folder' && (targetDir === srcPath || targetDir.startsWith(`${srcPath}/`))) {
      notify('无法将文件夹粘贴到其自身或子文件夹中', 'warning');
      return;
    }

    const srcParent = getParentPath(srcPath);
    if (mode === 'cut' && srcParent === targetDir) {
      state.clipboard = null;
      render();
      return;
    }

    try {
      const targetName = findUniqueChildName(targetDir, srcNode.name, srcNode.type === 'file');
      const created = copyNodeRecursive(srcPath, targetDir, targetName);
      if (mode === 'cut') {
        deleteNode(srcPath);
        state.clipboard = null;
        notify(`已移动 ${created.name}`, 'success');
      } else {
        notify(`已粘贴 ${created.name}`, 'success');
      }
      state.selectedPath = created.path;
      render();
    } catch (err) {
      notify(err.message || '粘贴失败', 'error');
    }
  }

  async function copyPathText(path) {
    const text = toDisplayPath(path);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        notify(`已复制路径：${text}`, 'success');
        return;
      }
    } catch {
      // Fallback below if clipboard permission denied.
    }
    notify(`文件路径：${text}`, 'info');
  }

  // Scaffold root DOM
  containerEl.innerHTML = '';
  const rootEl = document.createElement('div');
  rootEl.className = 'exp-root';
  rootEl.tabIndex = -1;
  rootEl.innerHTML = `
    ${buildSvgDefs(uid)}
    <div class="exp-tabs-bar" role="tablist" aria-label="标签页">
      <div class="exp-tabs-list"></div>
      <button type="button" class="exp-tab-add" title="新建标签页" aria-label="新建标签页">${icons.plus}</button>
    </div>
    <div class="exp-nav-bar">
      <div class="exp-nav-actions">
        <button type="button" class="exp-icon-btn exp-sidebar-toggle" data-act="toggle-sidebar" title="导航菜单" aria-label="导航菜单" aria-expanded="false">${icons.menu}</button>
        <button type="button" class="exp-icon-btn" data-act="back" title="后退 (Alt+←)" aria-label="后退">${icons.back}</button>
        <button type="button" class="exp-icon-btn" data-act="forward" title="前进 (Alt+→)" aria-label="前进">${icons.forward}</button>
        <button type="button" class="exp-icon-btn" data-act="up" title="上一级 (Backspace)" aria-label="上一级">${icons.up}</button>
        <button type="button" class="exp-icon-btn" data-act="refresh" title="刷新 (F5)" aria-label="刷新">${icons.refresh}</button>
      </div>
      <div class="exp-address-wrap" title="点击编辑路径 (Ctrl+L)">
        <span class="exp-address-icon"></span>
        <div class="exp-breadcrumbs"></div>
        <input type="text" class="exp-address-input" spellcheck="false" autocomplete="off" hidden aria-label="路径输入" />
      </div>
      <div class="exp-search-wrap">
        <input type="text" class="exp-search-input" placeholder="搜索文件" spellcheck="false" autocomplete="off" aria-label="搜索文件" />
        <button type="button" class="exp-search-clear" data-act="clear-search" title="清除搜索" aria-label="清除搜索" hidden>${icons.close}</button>
        <span class="exp-search-icon">${icons.search}</span>
      </div>
    </div>
    <div class="exp-command-bar" role="toolbar" aria-label="命令栏"></div>
    <div class="exp-body">
      <div class="exp-sidebar-backdrop" data-act="close-sidebar" aria-hidden="true"></div>
      <aside class="exp-sidebar" aria-label="导航窗格"></aside>
      <main class="exp-main">
        <div class="exp-search-banner" hidden></div>
        <div class="exp-content-scroll" role="region" aria-label="文件列表"></div>
      </main>
    </div>
    <footer class="exp-status-bar">
      <div class="exp-status-info"></div>
      <div class="exp-status-views">
        <button type="button" class="exp-status-view-btn" data-view-quick="details" title="详细信息" aria-label="详细信息视图">${icons.viewList}</button>
        <button type="button" class="exp-status-view-btn" data-view-quick="icons" title="大图标" aria-label="大图标视图">${icons.viewGrid}</button>
      </div>
    </footer>
    <div class="exp-menu-layer"></div>
    <div class="exp-modal-layer"></div>
  `;
  containerEl.appendChild(rootEl);

  const tabsListEl = rootEl.querySelector('.exp-tabs-list');
  const tabAddBtn = rootEl.querySelector('.exp-tab-add');
  const sidebarToggleBtn = rootEl.querySelector('.exp-sidebar-toggle');
  const backBtn = rootEl.querySelector('[data-act="back"]');
  const forwardBtn = rootEl.querySelector('[data-act="forward"]');
  const upBtn = rootEl.querySelector('[data-act="up"]');
  const refreshBtn = rootEl.querySelector('[data-act="refresh"]');
  const addressWrapEl = rootEl.querySelector('.exp-address-wrap');
  const addressIconEl = rootEl.querySelector('.exp-address-icon');
  const breadcrumbsEl = rootEl.querySelector('.exp-breadcrumbs');
  const addressInputEl = rootEl.querySelector('.exp-address-input');
  const searchInputEl = rootEl.querySelector('.exp-search-input');
  const searchClearBtn = rootEl.querySelector('.exp-search-clear');
  const searchIconEl = rootEl.querySelector('.exp-search-icon');
  const commandBarEl = rootEl.querySelector('.exp-command-bar');
  const bodyEl = rootEl.querySelector('.exp-body');
  const sidebarEl = rootEl.querySelector('.exp-sidebar');
  const searchBannerEl = rootEl.querySelector('.exp-search-banner');
  const contentScrollEl = rootEl.querySelector('.exp-content-scroll');
  const statusInfoEl = rootEl.querySelector('.exp-status-info');
  const statusViewBtns = rootEl.querySelectorAll('[data-view-quick]');
  const menuLayerEl = rootEl.querySelector('.exp-menu-layer');
  const modalLayerEl = rootEl.querySelector('.exp-modal-layer');

  function renderTabs() {
    tabsListEl.innerHTML = state.tabs
      .map((tab) => {
        const label = tab.path === '/' ? '此电脑' : getBaseName(tab.path);
        const isActive = tab.id === state.activeTabId;
        return `
          <div class="exp-tab ${isActive ? 'is-active' : ''}" role="tab" aria-selected="${isActive}" data-tab-id="${escapeHtml(tab.id)}" title="${escapeHtml(toDisplayPath(tab.path))}">
            <span class="exp-tab-icon">${getFolderIcon(icons, tab.path)}</span>
            <span class="exp-tab-label">${escapeHtml(label)}</span>
            <button type="button" class="exp-tab-close" data-tab-close="${escapeHtml(tab.id)}" aria-label="关闭标签页">${icons.close}</button>
          </div>
        `;
      })
      .join('');
  }

  function renderNavRow() {
    const tab = getActiveTab();
    backBtn.disabled = tab.historyIndex <= 0;
    forwardBtn.disabled = tab.historyIndex >= tab.history.length - 1;
    upBtn.disabled = tab.path === '/';

    addressIconEl.innerHTML = getFolderIcon(icons, tab.path);
    addressWrapEl.classList.toggle('is-editing', state.editingPath);

    if (state.editingPath) {
      breadcrumbsEl.hidden = true;
      addressInputEl.hidden = false;
    } else {
      breadcrumbsEl.hidden = false;
      addressInputEl.hidden = true;
      const parts = tab.path === '/' ? [] : tab.path.slice(1).split('/');
      const crumbs = [{ label: '此电脑', path: '/' }];
      let accum = '';
      for (const seg of parts) {
        accum += `/${seg}`;
        crumbs.push({ label: seg, path: accum });
      }
      breadcrumbsEl.innerHTML = crumbs
        .map((c, idx) => {
          const isLast = idx === crumbs.length - 1;
          const sep = idx > 0 ? `<span class="exp-crumb-sep">${icons.chevronRight}</span>` : '';
          return `${sep}<button type="button" class="exp-crumb-btn ${isLast ? 'is-current' : ''}" data-crumb="${escapeHtml(c.path)}">${escapeHtml(c.label)}</button>`;
        })
        .join('');
    }

    const curLabel = tab.path === '/' ? '此电脑' : getBaseName(tab.path);
    searchInputEl.placeholder = `在 ${curLabel} 中搜索`;
    const hasQuery = state.searchQuery.length > 0;
    searchClearBtn.hidden = !hasQuery;
    searchIconEl.hidden = hasQuery;
  }

  function renderCommandBar() {
    const sel = state.selectedPath ? getNode(state.selectedPath) : null;
    const isProtected = sel ? PROTECTED_PATHS.has(sel.path) : true;
    const searching = isSearching();
    const canOpen = Boolean(
      sel && (
        sel.type === 'folder' ||
        sel.ext === '.py' ||
        sel.ext === '.txt' ||
        sel.name.toLowerCase().endsWith('.py') ||
        sel.name.toLowerCase().endsWith('.txt')
      )
    );

    commandBarEl.innerHTML = `
      <div class="exp-cmd-group">
        <button type="button" class="exp-cmd-btn exp-cmd-new ${state.openDropdown === 'new' ? 'is-active' : ''}" data-cmd="toggle-new" aria-haspopup="menu" aria-expanded="${state.openDropdown === 'new'}" ${searching ? 'disabled' : ''}>
          <span class="exp-cmd-new-circle">+</span>
          <span>新建</span>
          <span class="exp-caret">${icons.chevronDown}</span>
        </button>
      </div>
      <span class="exp-cmd-sep"></span>
      <div class="exp-cmd-group">
        <button type="button" class="exp-cmd-btn exp-cmd-open" data-cmd="open" title="打开 (Enter)" ${!canOpen ? 'disabled' : ''}>${icons.open}<span>打开</span></button>
        <button type="button" class="exp-cmd-btn" data-cmd="cut" title="剪切 (Ctrl+X)" ${!sel || isProtected ? 'disabled' : ''}>${icons.cut}<span class="exp-cmd-label-hide">剪切</span></button>
        <button type="button" class="exp-cmd-btn" data-cmd="copy" title="复制 (Ctrl+C)" ${!sel ? 'disabled' : ''}>${icons.copy}<span class="exp-cmd-label-hide">复制</span></button>
        <button type="button" class="exp-cmd-btn" data-cmd="paste" title="粘贴 (Ctrl+V)" ${!state.clipboard || searching ? 'disabled' : ''}>${icons.paste}<span class="exp-cmd-label-hide">粘贴</span></button>
        <button type="button" class="exp-cmd-btn" data-cmd="rename" title="重命名 (F2)" ${!sel || isProtected ? 'disabled' : ''}>${icons.rename}<span class="exp-cmd-label-hide">重命名</span></button>
        <button type="button" class="exp-cmd-btn is-danger" data-cmd="delete" title="删除 (Delete)" ${!sel || isProtected ? 'disabled' : ''}>${icons.trash}<span class="exp-cmd-label-hide">删除</span></button>
      </div>
      <span class="exp-cmd-sep"></span>
      <div class="exp-cmd-group exp-cmd-group-right">
        <button type="button" class="exp-cmd-btn ${state.openDropdown === 'sort' ? 'is-active' : ''}" data-cmd="toggle-sort" aria-haspopup="menu" aria-expanded="${state.openDropdown === 'sort'}">
          ${icons.sort}
          <span class="exp-cmd-label-hide">排序</span>
          <span class="exp-caret">${icons.chevronDown}</span>
        </button>
        <button type="button" class="exp-cmd-btn ${state.openDropdown === 'view' ? 'is-active' : ''}" data-cmd="toggle-view" aria-haspopup="menu" aria-expanded="${state.openDropdown === 'view'}">
          ${state.viewMode === 'details' ? icons.viewList : icons.viewGrid}
          <span class="exp-cmd-label-hide">视图</span>
          <span class="exp-caret">${icons.chevronDown}</span>
        </button>
      </div>
    `;
  }

  function renderSortMenuItem(key, label) {
    return `
      <button type="button" class="exp-menu-item" role="menuitem" data-sort-by="${key}">
        <span class="exp-menu-item-check">${state.sortBy === key ? icons.check : ''}</span>
        <span class="exp-menu-item-label">${label}</span>
      </button>
    `;
  }

  function syncSidebarDrawer() {
    bodyEl.classList.toggle('is-sidebar-open', state.sidebarOpen);
    sidebarToggleBtn.setAttribute('aria-expanded', String(state.sidebarOpen));
    sidebarToggleBtn.classList.toggle('is-active', state.sidebarOpen);
  }

  function renderSidebar() {
    const roots = getRoots();
    const cur = getCurrentPath();
    const quickItems = roots
      .map((r) => {
        const iconKey = getRootIconKey(r.icon);
        const active = !isSearching() && cur === r.path;
        return `
          <button type="button" class="exp-nav-item ${active ? 'is-active' : ''}" data-nav-path="${escapeHtml(r.path)}">
            <span class="exp-nav-icon">${icons[iconKey]}</span>
            <span class="exp-nav-label">${escapeHtml(r.label)}</span>
          </button>
        `;
      })
      .join('');

    sidebarEl.innerHTML = `
      <div class="exp-nav-section-title">快速访问</div>
      ${quickItems}
      <div class="exp-nav-divider"></div>
      <div class="exp-nav-section-title">此电脑</div>
      <button type="button" class="exp-nav-item ${!isSearching() && cur === '/' ? 'is-active' : ''}" data-nav-path="/">
        <span class="exp-nav-icon">${icons.drive}</span>
        <span class="exp-nav-label">本地磁盘 (C:)</span>
      </button>
    `;
    syncSidebarDrawer();
  }

  function renderContent() {
    const items = computeItems();
    state.visibleItems = items;
    if (state.selectedPath && !items.some((i) => i.path === state.selectedPath)) {
      state.selectedPath = null;
    }

    if (isSearching()) {
      searchBannerEl.hidden = false;
      searchBannerEl.innerHTML = `
        <span>正在搜索 “${escapeHtml(state.searchQuery.trim())}” — 找到 ${items.length} 个匹配项目</span>
        <button type="button" class="exp-search-banner-btn" data-act="clear-search">退出搜索</button>
      `;
    } else {
      searchBannerEl.hidden = true;
    }

    if (items.length === 0) {
      contentScrollEl.innerHTML = `
        <div class="exp-empty" data-blank-area="true">
          ${isSearching() ? icons.search : icons.folder}
          <div class="exp-empty-title">${isSearching() ? '没有找到匹配的文件或文件夹' : '此文件夹为空'}</div>
          <div class="exp-empty-desc">${isSearching() ? '请尝试输入其他关键词（如 .py、.txt 或文件名）。' : '可点击左上角“+ 新建”或右键创建 Python 文件（.py）或文本文档（.txt）。'}</div>
          ${!isSearching() ? `<button type="button" class="exp-btn" data-cmd="new-file">新建 Python 文件</button>` : ''}
        </div>
      `;
      return;
    }

    const cutPath = state.clipboard?.mode === 'cut' ? state.clipboard.path : null;
    const searching = isSearching();

    if (state.viewMode === 'details') {
      const sortArrow = (key) => (state.sortBy === key ? `<span class="exp-col-arrow">${state.sortDir === 'asc' ? '▲' : '▼'}</span>` : '');
      const headerHtml = `
        <div class="exp-details-header">
          <button type="button" class="exp-col-btn" data-header-sort="name">名称 ${sortArrow('name')}</button>
          <button type="button" class="exp-col-btn exp-col-date" data-header-sort="modified">修改日期 ${sortArrow('modified')}</button>
          <span class="exp-col-type">类型</span>
          <button type="button" class="exp-col-btn is-right" data-header-sort="size">大小 ${sortArrow('size')}</button>
        </div>
      `;

      const rowsHtml = items
        .map((node) => {
          const selected = state.selectedPath === node.path;
          const isCut = cutPath === node.path;
          const isRenaming = state.renamingPath === node.path;
          const typeLabel = getNodeTypeLabel(node);
          const sizeLabel = node.type === 'folder' ? '' : formatSize(node.size);
          const parentPath = getParentPath(node.path);
          return `
            <div
              class="exp-row ${selected ? 'is-selected' : ''} ${isCut ? 'is-cut' : ''}"
              role="option"
              aria-selected="${selected}"
              data-node-path="${escapeHtml(node.path)}"
              data-node-type="${node.type}"
            >
              <div class="exp-cell-name">
                <span class="exp-item-icon">${getNodeIcon(icons, node)}</span>
                <div class="exp-name-wrap">
                  ${isRenaming
                    ? `<input type="text" class="exp-rename-input" value="${escapeHtml(node.name)}" aria-label="重命名" />`
                    : `<span class="exp-item-name" title="${escapeHtml(node.name)}">${escapeHtml(node.name)}</span>`
                  }
                  ${searching && !isRenaming ? `<span class="exp-item-subpath">${escapeHtml(toDisplayPath(parentPath || '/'))}</span>` : ''}
                </div>
              </div>
              <div class="exp-cell-muted exp-col-date">${escapeHtml(formatDate(node.modified))}</div>
              <div class="exp-cell-muted exp-col-type">${typeLabel}</div>
              <div class="exp-cell-muted exp-cell-size">${sizeLabel}</div>
            </div>
          `;
        })
        .join('');

      contentScrollEl.innerHTML = `${headerHtml}<div class="exp-list" role="listbox" aria-label="文件项">${rowsHtml}</div>`;
    } else {
      const tilesHtml = items
        .map((node) => {
          const selected = state.selectedPath === node.path;
          const isCut = cutPath === node.path;
          const isRenaming = state.renamingPath === node.path;
          return `
            <div
              class="exp-tile ${selected ? 'is-selected' : ''} ${isCut ? 'is-cut' : ''}"
              role="option"
              aria-selected="${selected}"
              data-node-path="${escapeHtml(node.path)}"
              data-node-type="${node.type}"
              title="${escapeHtml(node.name)}"
            >
              <div class="exp-tile-icon">${getNodeIcon(icons, node)}</div>
              ${isRenaming
                ? `<input type="text" class="exp-rename-input" value="${escapeHtml(node.name)}" aria-label="重命名" />`
                : `<div class="exp-tile-name">${escapeHtml(node.name)}</div>`
              }
            </div>
          `;
        })
        .join('');

      contentScrollEl.innerHTML = `<div class="exp-grid" role="listbox" aria-label="文件项">${tilesHtml}</div>`;
    }
  }

  function renderStatusBar() {
    const total = state.visibleItems.length;
    const sel = state.selectedPath ? state.visibleItems.find((i) => i.path === state.selectedPath) : null;
    const parts = [`<span>${total} 个项目</span>`];
    if (sel) {
      parts.push('<span class="exp-status-sep"></span>');
      parts.push('<span>已选择 1 个项目</span>');
      parts.push('<span class="exp-status-sep"></span>');
      parts.push(`<span>${escapeHtml(getNodeTypeLabel(sel))}</span>`);
      if (sel.type === 'file') {
        parts.push('<span class="exp-status-sep"></span>');
        parts.push(`<span>${formatSize(sel.size)}</span>`);
      }
    }
    if (state.clipboard) {
      parts.push(`<span class="exp-clipboard-chip">${state.clipboard.mode === 'cut' ? '已剪切' : '已复制'}：${escapeHtml(state.clipboard.name)}</span>`);
    }
    statusInfoEl.innerHTML = parts.join('');
    statusViewBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.viewQuick === state.viewMode);
    });
  }

  function renderContextMenu() {
    if (state.openDropdown && !state.contextMenu) {
      const btn = commandBarEl.querySelector(`[data-cmd="toggle-${state.openDropdown}"]`);
      if (!btn) {
        menuLayerEl.innerHTML = '';
        return;
      }
      let html = '';
      if (state.openDropdown === 'new') {
        html = `
          <button type="button" class="exp-menu-item" role="menuitem" data-cmd="new-file">
            <span class="exp-menu-item-icon">${icons.pyFile}</span>
            <span class="exp-menu-item-label">Python 文件 (.py)</span>
          </button>
          <button type="button" class="exp-menu-item" role="menuitem" data-cmd="new-txt">
            <span class="exp-menu-item-icon">${icons.txtFile}</span>
            <span class="exp-menu-item-label">文本文档 (.txt)</span>
          </button>
          <button type="button" class="exp-menu-item" role="menuitem" data-cmd="new-folder">
            <span class="exp-menu-item-icon">${icons.folder}</span>
            <span class="exp-menu-item-label">文件夹</span>
          </button>
        `;
      } else if (state.openDropdown === 'sort') {
        html = `
          ${renderSortMenuItem('name', '名称')}
          ${renderSortMenuItem('modified', '修改日期')}
          ${renderSortMenuItem('size', '大小')}
          <div class="exp-menu-sep"></div>
          <button type="button" class="exp-menu-item" role="menuitem" data-sort-dir="asc">
            <span class="exp-menu-item-check">${state.sortDir === 'asc' ? icons.check : ''}</span>
            <span class="exp-menu-item-label">递增</span>
          </button>
          <button type="button" class="exp-menu-item" role="menuitem" data-sort-dir="desc">
            <span class="exp-menu-item-check">${state.sortDir === 'desc' ? icons.check : ''}</span>
            <span class="exp-menu-item-label">递减</span>
          </button>
        `;
      } else if (state.openDropdown === 'view') {
        html = `
          <button type="button" class="exp-menu-item" role="menuitem" data-set-view="details">
            <span class="exp-menu-item-check">${state.viewMode === 'details' ? icons.check : ''}</span>
            <span class="exp-menu-item-icon">${icons.viewList}</span>
            <span class="exp-menu-item-label">详细信息</span>
          </button>
          <button type="button" class="exp-menu-item" role="menuitem" data-set-view="icons">
            <span class="exp-menu-item-check">${state.viewMode === 'icons' ? icons.check : ''}</span>
            <span class="exp-menu-item-icon">${icons.viewGrid}</span>
            <span class="exp-menu-item-label">大图标</span>
          </button>
        `;
      }

      const rootBounds = rootEl.getBoundingClientRect();
      const btnBounds = btn.getBoundingClientRect();
      const alignRight = state.openDropdown === 'sort' || state.openDropdown === 'view';
      const initialX = alignRight ? btnBounds.right - rootBounds.left : btnBounds.left - rootBounds.left;
      const initialY = btnBounds.bottom - rootBounds.top + 4;
      menuLayerEl.innerHTML = `<div class="exp-menu" role="menu" style="left:${initialX}px;top:${initialY}px;">${html}</div>`;
      const menuEl = menuLayerEl.querySelector('.exp-menu');
      if (menuEl) {
        const mw = menuEl.offsetWidth;
        const mh = menuEl.offsetHeight;
        const desiredX = alignRight ? initialX - mw : initialX;
        const clampedX = Math.max(6, Math.min(desiredX, rootBounds.width - mw - 6));
        const clampedY = Math.max(6, Math.min(initialY, rootBounds.height - mh - 6));
        menuEl.style.left = `${clampedX}px`;
        menuEl.style.top = `${clampedY}px`;
      }
      return;
    }

    if (!state.contextMenu) {
      menuLayerEl.innerHTML = '';
      return;
    }
    const { x, y, targetPath } = state.contextMenu;
    const node = targetPath ? getNode(targetPath) : null;
    const isProtected = node ? PROTECTED_PATHS.has(node.path) : true;

    const html = node
      ? `
        <button type="button" class="exp-menu-item is-primary" role="menuitem" data-ctx="open">
          <span class="exp-menu-item-icon">${node.type === 'folder' ? icons.open : getNodeIcon(icons, node)}</span>
          <span class="exp-menu-item-label">${node.type === 'folder' ? '打开' : (node.ext === '.txt' ? '在编辑器中打开' : '在 Python 编辑器中打开')}</span>
        </button>
        <div class="exp-menu-sep"></div>
        <button type="button" class="exp-menu-item" role="menuitem" data-ctx="cut" ${isProtected ? 'disabled' : ''}>
          <span class="exp-menu-item-icon">${icons.cut}</span>
          <span class="exp-menu-item-label">剪切</span>
          <span class="exp-menu-item-kbd">Ctrl+X</span>
        </button>
        <button type="button" class="exp-menu-item" role="menuitem" data-ctx="copy">
          <span class="exp-menu-item-icon">${icons.copy}</span>
          <span class="exp-menu-item-label">复制</span>
          <span class="exp-menu-item-kbd">Ctrl+C</span>
        </button>
        <button type="button" class="exp-menu-item" role="menuitem" data-ctx="rename" ${isProtected ? 'disabled' : ''}>
          <span class="exp-menu-item-icon">${icons.rename}</span>
          <span class="exp-menu-item-label">重命名</span>
          <span class="exp-menu-item-kbd">F2</span>
        </button>
        <button type="button" class="exp-menu-item is-danger" role="menuitem" data-ctx="delete" ${isProtected ? 'disabled' : ''}>
          <span class="exp-menu-item-icon">${icons.trash}</span>
          <span class="exp-menu-item-label">删除</span>
          <span class="exp-menu-item-kbd">Del</span>
        </button>
        <div class="exp-menu-sep"></div>
        <button type="button" class="exp-menu-item" role="menuitem" data-ctx="copy-path">
          <span class="exp-menu-item-icon">${icons.link}</span>
          <span class="exp-menu-item-label">复制路径</span>
        </button>
      `
      : `
        <button type="button" class="exp-menu-item" role="menuitem" data-ctx="new-file" ${isSearching() ? 'disabled' : ''}>
          <span class="exp-menu-item-icon">${icons.pyFile}</span>
          <span class="exp-menu-item-label">新建 Python 文件 (.py)</span>
        </button>
        <button type="button" class="exp-menu-item" role="menuitem" data-ctx="new-txt" ${isSearching() ? 'disabled' : ''}>
          <span class="exp-menu-item-icon">${icons.txtFile}</span>
          <span class="exp-menu-item-label">新建文本文档 (.txt)</span>
        </button>
        <button type="button" class="exp-menu-item" role="menuitem" data-ctx="new-folder" ${isSearching() ? 'disabled' : ''}>
          <span class="exp-menu-item-icon">${icons.folder}</span>
          <span class="exp-menu-item-label">新建文件夹</span>
        </button>
        <div class="exp-menu-sep"></div>
        <button type="button" class="exp-menu-item" role="menuitem" data-ctx="paste" ${!state.clipboard || isSearching() ? 'disabled' : ''}>
          <span class="exp-menu-item-icon">${icons.paste}</span>
          <span class="exp-menu-item-label">粘贴</span>
          <span class="exp-menu-item-kbd">Ctrl+V</span>
        </button>
        <button type="button" class="exp-menu-item" role="menuitem" data-ctx="refresh">
          <span class="exp-menu-item-icon">${icons.refresh}</span>
          <span class="exp-menu-item-label">刷新</span>
          <span class="exp-menu-item-kbd">F5</span>
        </button>
        <div class="exp-menu-sep"></div>
        <button type="button" class="exp-menu-item" role="menuitem" data-ctx="view-details">
          <span class="exp-menu-item-check">${state.viewMode === 'details' ? icons.check : ''}</span>
          <span class="exp-menu-item-label">详细信息视图</span>
        </button>
        <button type="button" class="exp-menu-item" role="menuitem" data-ctx="view-icons">
          <span class="exp-menu-item-check">${state.viewMode === 'icons' ? icons.check : ''}</span>
          <span class="exp-menu-item-label">大图标视图</span>
        </button>
      `;

    menuLayerEl.innerHTML = `<div class="exp-menu" role="menu" style="left:${x}px;top:${y}px;">${html}</div>`;
    const menuEl = menuLayerEl.querySelector('.exp-menu');
    if (menuEl) {
      const bounds = rootEl.getBoundingClientRect();
      const mw = menuEl.offsetWidth;
      const mh = menuEl.offsetHeight;
      const clampedX = Math.max(6, Math.min(x, bounds.width - mw - 6));
      const clampedY = Math.max(6, Math.min(y, bounds.height - mh - 6));
      menuEl.style.left = `${clampedX}px`;
      menuEl.style.top = `${clampedY}px`;
    }
  }

  function renderModal() {
    if (!state.modal) {
      modalLayerEl.innerHTML = '';
      return;
    }
    const m = state.modal;
    if (m.kind === 'delete') {
      modalLayerEl.innerHTML = `
        <div class="exp-modal-backdrop" data-modal-backdrop>
          <div class="exp-modal" role="alertdialog" aria-modal="true" aria-labelledby="${uid}-modal-title">
            <div class="exp-modal-body">
              <h3 class="exp-modal-title" id="${uid}-modal-title">确认删除</h3>
              <p class="exp-modal-desc">
                确定要删除${m.isFolder ? '文件夹' : '文件'} “<strong>${escapeHtml(m.name)}</strong>” 吗？
                ${m.hasChildren ? '<br/>该文件夹内的所有子项也将一并删除。' : ''}
              </p>
            </div>
            <div class="exp-modal-footer">
              <button type="button" class="exp-btn" data-modal-cancel>取消</button>
              <button type="button" class="exp-btn exp-btn-danger" data-modal-confirm>删除</button>
            </div>
          </div>
        </div>
      `;
      return;
    }

    const isPyFile = m.kind === 'new-file';
    const isTxtFile = m.kind === 'new-txt';
    const isFile = isPyFile || isTxtFile;
    const modalTitle = isTxtFile ? '新建文本文档' : (isPyFile ? '新建 Python 文件' : '新建文件夹');
    const modalHint = isFile
      ? '支持 .py 与 .txt 扩展名（省略扩展名时将自动补全对应类型）。'
      : '请避免使用 \\ / : * ? " < > | 等字符。';
    modalLayerEl.innerHTML = `
      <div class="exp-modal-backdrop" data-modal-backdrop>
        <div class="exp-modal" role="dialog" aria-modal="true" aria-labelledby="${uid}-modal-title">
          <div class="exp-modal-body">
            <h3 class="exp-modal-title" id="${uid}-modal-title">${modalTitle}</h3>
            <p class="exp-modal-desc">创建位置：${escapeHtml(toDisplayPath(getCurrentPath()))}</p>
            <input type="text" class="exp-modal-input" value="${escapeHtml(m.value)}" spellcheck="false" autocomplete="off" aria-label="名称" />
            <div class="exp-modal-hint">${modalHint}</div>
            ${m.error ? `<div class="exp-modal-error" role="alert">${escapeHtml(m.error)}</div>` : ''}
          </div>
          <div class="exp-modal-footer">
            <button type="button" class="exp-btn" data-modal-cancel>取消</button>
            <button type="button" class="exp-btn exp-btn-primary" data-modal-confirm>创建</button>
          </div>
        </div>
      </div>
    `;
  }

  function submitModal() {
    const m = state.modal;
    if (!m) return;
    if (m.kind === 'delete') {
      const ok = deleteNode(m.path);
      state.modal = null;
      if (ok) {
        if (state.selectedPath === m.path) state.selectedPath = null;
        if (state.clipboard?.path === m.path) state.clipboard = null;
        notify(`已删除 ${m.name}`, 'success');
      } else {
        notify('无法删除该系统默认目录或项目', 'warning');
      }
      render();
      return;
    }

    const input = modalLayerEl.querySelector('.exp-modal-input');
    const val = input ? input.value : '';
    try {
      let created;
      if (m.kind === 'new-file' || m.kind === 'new-txt') {
        let nameToCreate = val.trim();
        if (m.kind === 'new-txt' && nameToCreate && !nameToCreate.includes('.')) {
          nameToCreate += '.txt';
        }
        const isTxt = nameToCreate.toLowerCase().endsWith('.txt');
        const stem = nameToCreate.replace(/\.(py|txt)$/i, '') || (isTxt ? 'notes' : 'script');
        const template = isTxt
          ? ''
          : `"""${stem} - 新建 Python 脚本"""\n\n\ndef main():\n    print("Hello from ${stem}.py")\n\n\nif __name__ == "__main__":\n    main()\n`;
        created = createFile(getCurrentPath(), nameToCreate, template);
        notify(`已创建 ${created.name}`, 'success');
      } else {
        created = createFolder(getCurrentPath(), val);
        notify(`已创建文件夹 ${created.name}`, 'success');
      }
      state.modal = null;
      state.selectedPath = created.path;
      render();
      if (m.kind === 'new-file' || m.kind === 'new-txt') {
        // Focus item so user can double-click or press Enter to edit immediately.
        rootEl.focus({ preventScroll: true });
      }
    } catch (err) {
      m.value = val;
      m.error = err.message || '创建失败';
      renderModal();
      const nextInput = modalLayerEl.querySelector('.exp-modal-input');
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
      }
    }
  }

  function render() {
    if (destroyed) return;
    renderTabs();
    renderNavRow();
    renderCommandBar();
    renderSidebar();
    renderContent();
    renderStatusBar();
    renderContextMenu();
    renderModal();
  }

  function handleCommand(cmd) {
    switch (cmd) {
      case 'toggle-new':
        state.openDropdown = state.openDropdown === 'new' ? null : 'new';
        state.contextMenu = null;
        renderCommandBar();
        renderContextMenu();
        break;
      case 'toggle-sort':
        state.openDropdown = state.openDropdown === 'sort' ? null : 'sort';
        state.contextMenu = null;
        renderCommandBar();
        renderContextMenu();
        break;
      case 'toggle-view':
        state.openDropdown = state.openDropdown === 'view' ? null : 'view';
        state.contextMenu = null;
        renderCommandBar();
        renderContextMenu();
        break;
      case 'new-file':
        openNewModal('new-file');
        break;
      case 'new-txt':
        openNewModal('new-txt');
        break;
      case 'new-folder':
        openNewModal('new-folder');
        break;
      case 'open':
        if (state.selectedPath) {
          activateNode(getNode(state.selectedPath));
        }
        break;
      case 'cut':
        setClipboard('cut', state.selectedPath);
        break;
      case 'copy':
        setClipboard('copy', state.selectedPath);
        break;
      case 'paste':
        pasteClipboard();
        break;
      case 'rename':
        startInlineRename(state.selectedPath);
        break;
      case 'delete':
        openDeleteModal(state.selectedPath);
        break;
      default:
        break;
    }
  }

  function enterAddressEdit() {
    state.editingPath = true;
    closeTransientUI();
    renderNavRow();
    renderCommandBar();
    renderContextMenu();
    addressInputEl.value = toDisplayPath(getCurrentPath());
    addressInputEl.focus();
    addressInputEl.select();
  }

  function exitAddressEdit(commit = false) {
    if (!state.editingPath) return;
    const raw = addressInputEl.value;
    state.editingPath = false;
    if (commit && raw.trim()) {
      const target = normalizePath(raw);
      const node = getNode(target);
      if (node && node.type === 'folder') {
        navigate(target);
        return;
      }
      if (node && node.type === 'file') {
        openPythonFile(node.path);
      } else {
        notify(`找不到路径：${raw}`, 'warning');
      }
    }
    renderNavRow();
  }

  function updateSelectionDOM() {
    const items = contentScrollEl.querySelectorAll('[data-node-path]');
    items.forEach((el) => {
      const selected = el.dataset.nodePath === state.selectedPath;
      el.classList.toggle('is-selected', selected);
      el.setAttribute('aria-selected', String(selected));
    });
    renderCommandBar();
    renderStatusBar();
  }

  function moveSelection(delta) {
    const items = state.visibleItems;
    if (items.length === 0) return;
    const idx = items.findIndex((i) => i.path === state.selectedPath);
    let nextIdx;
    if (idx < 0) {
      nextIdx = delta >= 0 ? 0 : items.length - 1;
    } else {
      nextIdx = Math.max(0, Math.min(items.length - 1, idx + delta));
    }
    state.selectedPath = items[nextIdx].path;
    updateSelectionDOM();
    const el = contentScrollEl.querySelector(`[data-node-path="${CSS.escape(state.selectedPath)}"]`);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }

  function getGridColumnCount() {
    const grid = contentScrollEl.querySelector('.exp-grid');
    if (!grid) return 1;
    const cols = getComputedStyle(grid).gridTemplateColumns;
    if (!cols) return 1;
    return Math.max(1, cols.trim().split(/\s+/).length);
  }

  // Event listeners
  const onRootClick = (e) => {
    if (Date.now() < suppressClickUntil && !e.target.closest('.exp-menu')) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const target = e.target;

    // Close tab / select tab
    const tabClose = target.closest('[data-tab-close]');
    if (tabClose) {
      e.stopPropagation();
      closeTab(tabClose.dataset.tabClose);
      return;
    }
    const tabEl = target.closest('[data-tab-id]');
    if (tabEl) {
      const id = tabEl.dataset.tabId;
      if (id !== state.activeTabId) {
        state.activeTabId = id;
        state.searchQuery = '';
        searchInputEl.value = '';
        state.selectedPath = null;
        state.renamingPath = null;
        state.editingPath = false;
        closeTransientUI();
        updateTitle();
        render();
      }
      return;
    }

    if (target.closest('.exp-tab-add')) {
      addTab(DEFAULT_PATH);
      return;
    }

    // Navigation actions
    const actEl = target.closest('[data-act]');
    if (actEl) {
      const act = actEl.dataset.act;
      if (act === 'toggle-sidebar') {
        state.sidebarOpen = !state.sidebarOpen;
        closeTransientUI();
        renderCommandBar();
        renderContextMenu();
        syncSidebarDrawer();
      } else if (act === 'close-sidebar') {
        state.sidebarOpen = false;
        syncSidebarDrawer();
      } else if (act === 'back') goBack();
      else if (act === 'forward') goForward();
      else if (act === 'up') goUp();
      else if (act === 'refresh') render();
      else if (act === 'clear-search') {
        state.searchQuery = '';
        searchInputEl.value = '';
        render();
      }
      return;
    }

    // Breadcrumb button
    const crumbBtn = target.closest('[data-crumb]');
    if (crumbBtn) {
      e.stopPropagation();
      navigate(crumbBtn.dataset.crumb);
      return;
    }

    // Sidebar nav
    const navBtn = target.closest('[data-nav-path]');
    if (navBtn) {
      navigate(navBtn.dataset.navPath);
      return;
    }

    // Sort/view dropdown choices
    const sortByBtn = target.closest('[data-sort-by]');
    if (sortByBtn) {
      state.sortBy = sortByBtn.dataset.sortBy;
      state.openDropdown = null;
      render();
      return;
    }
    const sortDirBtn = target.closest('[data-sort-dir]');
    if (sortDirBtn) {
      state.sortDir = sortDirBtn.dataset.sortDir;
      state.openDropdown = null;
      render();
      return;
    }
    const setViewBtn = target.closest('[data-set-view]');
    if (setViewBtn) {
      state.viewMode = setViewBtn.dataset.setView;
      state.openDropdown = null;
      render();
      return;
    }
    const headerSortBtn = target.closest('[data-header-sort]');
    if (headerSortBtn) {
      const key = headerSortBtn.dataset.headerSort;
      if (state.sortBy === key) {
        state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
      } else {
        state.sortBy = key;
        state.sortDir = key === 'modified' ? 'desc' : 'asc';
      }
      render();
      return;
    }
    const quickViewBtn = target.closest('[data-view-quick]');
    if (quickViewBtn) {
      state.viewMode = quickViewBtn.dataset.viewQuick;
      render();
      return;
    }

    // Command bar actions
    const cmdBtn = target.closest('[data-cmd]');
    if (cmdBtn && !cmdBtn.disabled) {
      e.stopPropagation();
      if (state.sidebarOpen) {
        state.sidebarOpen = false;
        syncSidebarDrawer();
      }
      handleCommand(cmdBtn.dataset.cmd);
      return;
    }

    // Context menu actions
    const ctxBtn = target.closest('[data-ctx]');
    if (ctxBtn && !ctxBtn.disabled) {
      const action = ctxBtn.dataset.ctx;
      const targetPath = state.contextMenu?.targetPath || null;
      state.contextMenu = null;
      renderContextMenu();

      if (action === 'open' && targetPath) {
        activateNode(getNode(targetPath));
      } else if (action === 'cut' && targetPath) {
        setClipboard('cut', targetPath);
      } else if (action === 'copy' && targetPath) {
        setClipboard('copy', targetPath);
      } else if (action === 'rename' && targetPath) {
        startInlineRename(targetPath);
      } else if (action === 'delete' && targetPath) {
        openDeleteModal(targetPath);
      } else if (action === 'copy-path' && targetPath) {
        copyPathText(targetPath);
      } else if (action === 'new-file') {
        openNewModal('new-file');
      } else if (action === 'new-txt') {
        openNewModal('new-txt');
      } else if (action === 'new-folder') {
        openNewModal('new-folder');
      } else if (action === 'paste') {
        pasteClipboard();
      } else if (action === 'refresh') {
        render();
      } else if (action === 'view-details') {
        state.viewMode = 'details';
        render();
      } else if (action === 'view-icons') {
        state.viewMode = 'icons';
        render();
      }
      return;
    }

    // Modal controls
    if (target.closest('[data-modal-cancel]') || target.matches('[data-modal-backdrop]')) {
      state.modal = null;
      renderModal();
      return;
    }
    if (target.closest('[data-modal-confirm]')) {
      submitModal();
      return;
    }

    // Click inside address bar blank space enters edit mode
    if (target.closest('.exp-address-wrap') && !target.closest('.exp-crumb-btn') && !state.editingPath) {
      enterAddressEdit();
      return;
    }

    // Close open dropdown/context menu when clicking elsewhere inside Explorer
    if (state.openDropdown || state.contextMenu) {
      if (!target.closest('.exp-menu')) {
        closeTransientUI();
        renderCommandBar();
        renderContextMenu();
      }
    }

    // Item single-click selection
    if (target.closest('.exp-rename-input')) {
      return;
    }
    const itemEl = target.closest('[data-node-path]');
    if (itemEl) {
      if (state.selectedPath !== itemEl.dataset.nodePath) {
        state.selectedPath = itemEl.dataset.nodePath;
        updateSelectionDOM();
      }
      rootEl.focus({ preventScroll: true });
      return;
    }

    // Blank area click clears selection
    if (target.closest('.exp-content-scroll') && !target.closest('.exp-details-header')) {
      if (state.selectedPath !== null) {
        state.selectedPath = null;
        updateSelectionDOM();
      }
      rootEl.focus({ preventScroll: true });
    }
  };

  const onRootDblClick = (e) => {
    if (Date.now() - lastTouchActivateAt < 450 || Date.now() < suppressClickUntil) return;
    if (e.target.closest('.exp-rename-input')) return;
    const itemEl = e.target.closest('[data-node-path]');
    if (!itemEl) return;
    const node = getNode(itemEl.dataset.nodePath);
    if (node) {
      activateNode(node);
    }
  };

  const onContextMenu = (e) => {
    const insideContent = e.target.closest('.exp-content-scroll');
    if (!insideContent || e.target.closest('.exp-details-header')) return;
    e.preventDefault();
    e.stopPropagation();

    // Suppress duplicate native contextmenu right after our touch long-press fired.
    if (longPress.fired || Date.now() - lastLongPressAt < 700) {
      return;
    }

    const itemEl = e.target.closest('[data-node-path]');
    const bounds = rootEl.getBoundingClientRect();
    state.openDropdown = null;
    if (itemEl) {
      state.selectedPath = itemEl.dataset.nodePath;
      state.contextMenu = {
        x: e.clientX - bounds.left,
        y: e.clientY - bounds.top,
        targetPath: itemEl.dataset.nodePath,
      };
    } else {
      state.contextMenu = {
        x: e.clientX - bounds.left,
        y: e.clientY - bounds.top,
        targetPath: null,
      };
    }
    updateSelectionDOM();
    renderContextMenu();
  };

  const onContentPointerDown = (e) => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    if (!e.isPrimary || state.modal || state.contextMenu || state.openDropdown) return;
    if (e.target.closest('.exp-rename-input') || e.target.closest('.exp-details-header')) return;

    const itemEl = e.target.closest('[data-node-path]');
    const targetPath = itemEl ? itemEl.dataset.nodePath : null;

    touchTap.pointerId = e.pointerId;
    touchTap.startX = e.clientX;
    touchTap.startY = e.clientY;
    touchTap.moved = false;
    touchTap.targetPath = targetPath;

    clearLongPress();
    longPress.pointerId = e.pointerId;
    longPress.startX = e.clientX;
    longPress.startY = e.clientY;
    longPress.targetPath = targetPath;
    longPress.fired = false;
    longPress.timer = setTimeout(() => {
      longPress.timer = null;
      if (destroyed || state.modal) return;
      longPress.fired = true;
      lastLongPressAt = Date.now();
      suppressClickUntil = lastLongPressAt + 600;
      const bounds = rootEl.getBoundingClientRect();
      state.openDropdown = null;
      if (targetPath) {
        state.selectedPath = targetPath;
      }
      state.contextMenu = {
        x: longPress.startX - bounds.left,
        y: longPress.startY - bounds.top,
        targetPath,
      };
      updateSelectionDOM();
      renderContextMenu();
    }, 500);
  };

  const onContentPointerMove = (e) => {
    if (touchTap.pointerId !== e.pointerId) return;
    const dist = Math.hypot(e.clientX - touchTap.startX, e.clientY - touchTap.startY);
    if (dist > 10) {
      touchTap.moved = true;
      clearLongPress();
    }
  };

  const onContentPointerUp = (e) => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    if (touchTap.pointerId !== e.pointerId) return;

    const wasLongPress = longPress.fired;
    const moved = touchTap.moved;
    const targetPath = touchTap.targetPath;
    clearLongPress();
    touchTap.pointerId = null;
    longPress.fired = false;

    if (wasLongPress) {
      suppressClickUntil = Date.now() + 360;
      touchTap.lastTime = 0;
      touchTap.lastPath = null;
      return;
    }

    if (moved) {
      touchTap.lastTime = 0;
      touchTap.lastPath = null;
      return;
    }

    if (!targetPath || state.modal || state.renamingPath) {
      touchTap.lastTime = 0;
      touchTap.lastPath = null;
      return;
    }

    // If a context menu or dropdown is open, let the tap dismiss it cleanly without opening a file.
    if (state.contextMenu || state.openDropdown) {
      touchTap.lastTime = 0;
      touchTap.lastPath = null;
      return;
    }

    const now = Date.now();
    const isDoubleTap =
      touchTap.lastPath === targetPath &&
      now - touchTap.lastTime <= 420 &&
      Math.hypot(e.clientX - touchTap.lastX, e.clientY - touchTap.lastY) <= 24;

    if (isDoubleTap) {
      touchTap.lastTime = 0;
      touchTap.lastPath = null;
      lastTouchActivateAt = now;
      suppressClickUntil = now + 260;
      const node = getNode(targetPath);
      if (node) {
        activateNode(node);
      }
      return;
    }

    touchTap.lastTime = now;
    touchTap.lastPath = targetPath;
    touchTap.lastX = e.clientX;
    touchTap.lastY = e.clientY;
  };

  const onContentPointerCancel = () => {
    clearLongPress();
    longPress.fired = false;
    touchTap.pointerId = null;
    touchTap.moved = true;
    touchTap.lastTime = 0;
    touchTap.lastPath = null;
  };

  const onContentScroll = () => {
    if (touchTap.pointerId !== null) {
      touchTap.moved = true;
    }
    clearLongPress();
  };

  const onCommandBarScroll = () => {
    if (state.openDropdown) {
      state.openDropdown = null;
      renderCommandBar();
      renderContextMenu();
    }
  };

  const onRootKeyDown = (e) => {
    if (state.modal) {
      if (e.key === 'Escape') {
        e.preventDefault();
        state.modal = null;
        renderModal();
      } else if (e.key === 'Enter' && e.target.classList.contains('exp-modal-input')) {
        e.preventDefault();
        submitModal();
      }
      return;
    }

    // Let inputs handle their own typing except Escape/Enter
    const inInput = e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA';
    if (inInput) {
      if (e.target === addressInputEl) {
        if (e.key === 'Enter') {
          e.preventDefault();
          exitAddressEdit(true);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          exitAddressEdit(false);
        }
      } else if (e.target.classList.contains('exp-rename-input')) {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitInlineRename(e.target.value);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          state.renamingPath = null;
          renderContent();
        }
      } else if (e.target === searchInputEl && e.key === 'Escape') {
        e.preventDefault();
        state.searchQuery = '';
        searchInputEl.value = '';
        render();
        rootEl.focus({ preventScroll: true });
      }
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      enterAddressEdit();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && state.selectedPath) {
      e.preventDefault();
      setClipboard('copy', state.selectedPath);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x' && state.selectedPath) {
      e.preventDefault();
      setClipboard('cut', state.selectedPath);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && state.clipboard) {
      e.preventDefault();
      pasteClipboard();
      return;
    }

    if (e.key === 'Escape') {
      if (state.openDropdown || state.contextMenu) {
        e.preventDefault();
        closeTransientUI();
        renderCommandBar();
        renderContextMenu();
      } else if (state.sidebarOpen) {
        e.preventDefault();
        state.sidebarOpen = false;
        syncSidebarDrawer();
      } else if (isSearching()) {
        e.preventDefault();
        state.searchQuery = '';
        searchInputEl.value = '';
        render();
      }
      return;
    }

    if (e.key === 'F5') {
      e.preventDefault();
      render();
      return;
    }
    if (e.key === 'F2' && state.selectedPath) {
      e.preventDefault();
      startInlineRename(state.selectedPath);
      return;
    }
    if (e.key === 'Delete' && state.selectedPath) {
      e.preventDefault();
      openDeleteModal(state.selectedPath);
      return;
    }
    if (e.key === 'Backspace') {
      e.preventDefault();
      goUp();
      return;
    }
    if (e.key === 'Enter' && state.selectedPath) {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) {
        pendingEnterPath = state.selectedPath;
      }
      return;
    }
    if (e.altKey && e.key === 'ArrowLeft') {
      e.preventDefault();
      goBack();
      return;
    }
    if (e.altKey && e.key === 'ArrowRight') {
      e.preventDefault();
      goForward();
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveSelection(state.viewMode === 'icons' ? getGridColumnCount() : 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveSelection(state.viewMode === 'icons' ? -getGridColumnCount() : -1);
    } else if (e.key === 'ArrowRight' && state.viewMode === 'icons') {
      e.preventDefault();
      moveSelection(1);
    } else if (e.key === 'ArrowLeft' && state.viewMode === 'icons') {
      e.preventDefault();
      moveSelection(-1);
    }
  };

  const onRootKeyUp = (e) => {
    if (e.key !== 'Enter' || !pendingEnterPath) return;
    const path = pendingEnterPath;
    pendingEnterPath = null;
    const inInput = e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA';
    if (destroyed || state.modal || inInput) return;
    e.preventDefault();
    e.stopPropagation();
    activateNode(getNode(path));
  };

  const onRootBlur = () => {
    pendingEnterPath = null;
  };

  const onAddressBlur = () => {
    if (state.editingPath) {
      exitAddressEdit(false);
    }
  };

  const onSearchInput = (e) => {
    state.searchQuery = e.target.value;
    state.selectedPath = null;
    state.renamingPath = null;
    closeTransientUI();
    renderNavRow();
    renderCommandBar();
    renderSidebar();
    renderContent();
    renderStatusBar();
    renderContextMenu();
  };

  const onFocusOut = (e) => {
    if (e.target.classList.contains('exp-rename-input') && state.renamingPath) {
      commitInlineRename(e.target.value);
    }
  };

  const onDocumentPointerDown = (e) => {
    if (!rootEl.contains(e.target) && (state.openDropdown || state.contextMenu)) {
      closeTransientUI();
      renderCommandBar();
      renderContextMenu();
    }
  };

  const onVfsChange = (e) => {
    if (destroyed) return;
    const detail = e?.detail || {};

    if (detail.type === 'rename' && detail.oldPath && detail.newPath) {
      const oldPrefix = `${detail.oldPath}/`;
      const remap = (p) => {
        if (!p) return p;
        if (p === detail.oldPath) return detail.newPath;
        if (p.startsWith(oldPrefix)) return `${detail.newPath}${p.slice(detail.oldPath.length)}`;
        return p;
      };
      for (const tab of state.tabs) {
        tab.path = remap(tab.path);
        tab.history = tab.history.map(remap);
      }
      state.selectedPath = remap(state.selectedPath);
      if (state.clipboard) {
        state.clipboard.path = remap(state.clipboard.path);
        state.clipboard.name = getBaseName(state.clipboard.path);
      }
    } else if (detail.type === 'delete') {
      for (const tab of state.tabs) {
        while (tab.path !== '/' && !getNode(tab.path)) {
          tab.path = getParentPath(tab.path) || '/';
        }
      }
      if (state.selectedPath && !getNode(state.selectedPath)) {
        state.selectedPath = null;
      }
      if (state.clipboard && !getNode(state.clipboard.path)) {
        state.clipboard = null;
      }
    } else if (detail.type === 'reset') {
      for (const tab of state.tabs) {
        if (!getNode(tab.path)) {
          tab.path = DEFAULT_PATH;
          tab.history = [DEFAULT_PATH];
          tab.historyIndex = 0;
        }
      }
      state.selectedPath = null;
      state.clipboard = null;
      state.renamingPath = null;
      state.modal = null;
      renderModal();
    }

    updateTitle();
    renderTabs();
    renderNavRow();
    renderCommandBar();
    renderSidebar();
    renderContent();
    renderStatusBar();
    renderContextMenu();
  };

  rootEl.addEventListener('click', onRootClick);
  rootEl.addEventListener('dblclick', onRootDblClick);
  rootEl.addEventListener('contextmenu', onContextMenu);
  rootEl.addEventListener('keydown', onRootKeyDown);
  rootEl.addEventListener('keyup', onRootKeyUp);
  rootEl.addEventListener('blur', onRootBlur);
  rootEl.addEventListener('focusout', onFocusOut);
  contentScrollEl.addEventListener('pointerdown', onContentPointerDown);
  contentScrollEl.addEventListener('pointermove', onContentPointerMove);
  contentScrollEl.addEventListener('pointerup', onContentPointerUp);
  contentScrollEl.addEventListener('pointercancel', onContentPointerCancel);
  contentScrollEl.addEventListener('scroll', onContentScroll, { passive: true });
  commandBarEl.addEventListener('scroll', onCommandBarScroll, { passive: true });
  addressInputEl.addEventListener('blur', onAddressBlur);
  searchInputEl.addEventListener('input', onSearchInput);
  document.addEventListener('pointerdown', onDocumentPointerDown);
  window.addEventListener(VFS_EVENTS, onVfsChange);

  updateTitle();
  render();

  return {
    navigate(dirPath) {
      if (destroyed) return;
      navigate(dirPath);
    },
    refresh() {
      if (destroyed) return;
      render();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      pendingEnterPath = null;
      clearLongPress();
      rootEl.removeEventListener('click', onRootClick);
      rootEl.removeEventListener('dblclick', onRootDblClick);
      rootEl.removeEventListener('contextmenu', onContextMenu);
      rootEl.removeEventListener('keydown', onRootKeyDown);
      rootEl.removeEventListener('keyup', onRootKeyUp);
      rootEl.removeEventListener('blur', onRootBlur);
      rootEl.removeEventListener('focusout', onFocusOut);
      contentScrollEl.removeEventListener('pointerdown', onContentPointerDown);
      contentScrollEl.removeEventListener('pointermove', onContentPointerMove);
      contentScrollEl.removeEventListener('pointerup', onContentPointerUp);
      contentScrollEl.removeEventListener('pointercancel', onContentPointerCancel);
      contentScrollEl.removeEventListener('scroll', onContentScroll);
      commandBarEl.removeEventListener('scroll', onCommandBarScroll);
      addressInputEl.removeEventListener('blur', onAddressBlur);
      searchInputEl.removeEventListener('input', onSearchInput);
      document.removeEventListener('pointerdown', onDocumentPointerDown);
      window.removeEventListener(VFS_EVENTS, onVfsChange);
      containerEl.innerHTML = '';
    },
  };
}
