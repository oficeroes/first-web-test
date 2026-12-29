/* Windows 11 Shell UI: Verified SVGs (#6), Desktop, Taskbar, Start Menu,
 * Quick Settings, Context Menus, Hover Previews, Toast Notifications & Modals.
 */

let svgUid = 1;
const nextUid = (prefix) => `${prefix}-${svgUid++}`;

export function getWin11LogoSvg() {
  const gradId = nextUid('win11-logo-grad');
  return `<svg viewBox="0 0 24 24" aria-hidden="true">
    <defs>
      <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#4DD2FF"/>
        <stop offset="50%" stop-color="#1E9CE6"/>
        <stop offset="100%" stop-color="#0078D4"/>
      </linearGradient>
    </defs>
    <path class="start-pane p-tl" fill="url(#${gradId})" d="M3.5 2H11V11H2V3.5C2 2.672 2.672 2 3.5 2Z"/>
    <path class="start-pane p-tr" fill="url(#${gradId})" d="M13 2H20.5C21.328 2 22 2.672 22 3.5V11H13V2Z"/>
    <path class="start-pane p-bl" fill="url(#${gradId})" d="M2 13H11V22H3.5C2.672 22 2 21.328 2 20.5V13Z"/>
    <path class="start-pane p-br" fill="url(#${gradId})" d="M13 13H22V20.5C22 21.328 21.328 22 20.5 22H13V13Z"/>
  </svg>`;
}

export function getExplorerIconSvg() {
  const backId = nextUid('exp-folder-back');
  const frontId = nextUid('exp-folder-front');
  return `<svg viewBox="0 0 24 24" aria-hidden="true">
    <defs>
      <linearGradient id="${backId}" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#E3A018"/>
        <stop offset="100%" stop-color="#C98500"/>
      </linearGradient>
      <linearGradient id="${frontId}" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#FCE181"/>
        <stop offset="55%" stop-color="#F5C242"/>
        <stop offset="100%" stop-color="#E8A817"/>
      </linearGradient>
    </defs>
    <path fill="url(#${backId})" d="M2 6C2 4.895 2.895 4 4 4H8.6C9.13 4 9.639 4.211 10.014 4.586L11.414 5.986C11.789 6.361 12.298 6.571 12.828 6.571H20C21.105 6.571 22 7.467 22 8.571V18C22 19.105 21.105 20 20 20H4C2.895 20 2 19.105 2 18V6Z"/>
    <path fill="url(#${frontId})" d="M2 9.5C2 8.672 2.672 8 3.5 8H20.5C21.328 8 22 8.672 22 9.5V18C22 19.105 21.105 20 20 20H4C2.895 20 2 19.105 2 18V9.5Z"/>
    <path stroke="#FFFFFF" stroke-opacity="0.5" stroke-width="0.7" d="M2.5 8.8H21.5"/>
  </svg>`;
}

export function getPythonIdeIconSvg() {
  const blueId = nextUid('py-blue');
  const yellowId = nextUid('py-yellow');
  return `<svg viewBox="0 0 24 24" aria-hidden="true">
    <defs>
      <linearGradient id="${blueId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#387EB8"/>
        <stop offset="100%" stop-color="#366994"/>
      </linearGradient>
      <linearGradient id="${yellowId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFE052"/>
        <stop offset="100%" stop-color="#FFC331"/>
      </linearGradient>
    </defs>
    <path fill="url(#${blueId})" d="M11.9 2C7.4 2 7.7 3.9 7.7 3.9V6H12V6.7H6.1C6.1 6.7 3 6.35 3 11.2C3 16.05 5.7 15.85 5.7 15.85H7.3V13.6C7.3 13.6 7.2 10.9 9.95 10.9H14.2C14.2 10.9 16.7 10.94 16.7 8.45V4.45C16.7 4.45 17.08 2 11.9 2ZM9.45 3.45A0.85 0.85 0 1 1 9.45 5.15A0.85 0.85 0 1 1 9.45 3.45Z"/>
    <path fill="url(#${yellowId})" d="M12.1 22C16.6 22 16.3 20.1 16.3 20.1V18H12V17.3H17.9C17.9 17.3 21 17.65 21 12.8C21 7.95 18.3 8.15 18.3 8.15H16.7V10.4C16.7 10.4 16.8 13.1 14.05 13.1H9.8C9.8 13.1 7.3 13.06 7.3 15.55V19.55C7.3 19.55 6.92 22 12.1 22ZM14.55 20.55A0.85 0.85 0 1 1 14.55 18.85A0.85 0.85 0 1 1 14.55 20.55Z"/>
  </svg>`;
}

export function getPythonFileIconSvg() {
  const bId = nextUid('pyf-b');
  const yId = nextUid('pyf-y');
  return `<svg viewBox="0 0 24 24" aria-hidden="true">
    <defs>
      <linearGradient id="${bId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#387EB8"/>
        <stop offset="100%" stop-color="#2B5B84"/>
      </linearGradient>
      <linearGradient id="${yId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFE052"/>
        <stop offset="100%" stop-color="#FFC331"/>
      </linearGradient>
    </defs>
    <path fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1" d="M5 2.5H14.5L19 7V20.5C19 21.05 18.55 21.5 18 21.5H5C4.45 21.5 4 21.05 4 20.5V3.5C4 2.95 4.45 2.5 5 2.5Z"/>
    <path fill="#E2E8F0" d="M14.5 2.5V6.2C14.5 6.64 14.86 7 15.3 7H19L14.5 2.5Z"/>
    <g transform="translate(6.6 8.4) scale(0.45)">
      <path fill="url(#${bId})" d="M11.9 2C7.4 2 7.7 3.9 7.7 3.9V6H12V6.7H6.1C6.1 6.7 3 6.35 3 11.2C3 16.05 5.7 15.85 5.7 15.85H7.3V13.6C7.3 13.6 7.2 10.9 9.95 10.9H14.2C14.2 10.9 16.7 10.94 16.7 8.45V4.45C16.7 4.45 17.08 2 11.9 2Z"/>
      <path fill="url(#${yId})" d="M12.1 22C16.6 22 16.3 20.1 16.3 20.1V18H12V17.3H17.9C17.9 17.3 21 17.65 21 12.8C21 7.95 18.3 8.15 18.3 8.15H16.7V10.4C16.7 10.4 16.8 13.1 14.05 13.1H9.8C9.8 13.1 7.3 13.06 7.3 15.55V19.55C7.3 19.55 6.92 22 12.1 22Z"/>
    </g>
  </svg>`;
}

export function getTextFileIconSvg() {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1" d="M5 2.5H14.5L19 7V20.5C19 21.05 18.55 21.5 18 21.5H5C4.45 21.5 4 21.05 4 20.5V3.5C4 2.95 4.45 2.5 5 2.5Z"/>
    <path fill="#E2E8F0" d="M14.5 2.5V6.2C14.5 6.64 14.86 7 15.3 7H19L14.5 2.5Z"/>
    <line x1="7" y1="10" x2="15.8" y2="10" stroke="#94A3B8" stroke-width="1.3" stroke-linecap="round"/>
    <line x1="7" y1="13" x2="16.5" y2="13" stroke="#94A3B8" stroke-width="1.3" stroke-linecap="round"/>
    <line x1="7" y1="16" x2="12.8" y2="16" stroke="#94A3B8" stroke-width="1.3" stroke-linecap="round"/>
    <rect x="6.5" y="17.8" width="11" height="2.4" rx="0.8" fill="#475569"/>
    <text x="12" y="19.6" text-anchor="middle" fill="#FFFFFF" font-size="2.1" font-family="system-ui, sans-serif" font-weight="700" letter-spacing="0.2">TXT</text>
  </svg>`;
}

const ICONS = {
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.6"/><path d="M15.8 15.8L20.5 20.5"/></svg>`,
  searchTaskbar: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.6" stroke="#1E293B" stroke-width="1.9"/><path d="M15.8 15.8L20.5 20.5" stroke="#0067C0" stroke-width="2.1" stroke-linecap="round"/></svg>`,
  wifi: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M2.6 7.4C6.9 3.6 13.1 3.6 17.4 7.4"/><path d="M5.4 10.6C8.1 8.2 11.9 8.2 14.6 10.6"/><path d="M8.1 13.6C9.2 12.7 10.8 12.7 11.9 13.6"/><circle cx="10" cy="16.1" r="1" fill="currentColor" stroke="none"/></svg>`,
  wifiOff: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M2.6 7.4C6.9 3.6 13.1 3.6 17.4 7.4" opacity="0.4"/><path d="M5.4 10.6C8.1 8.2 11.9 8.2 14.6 10.6" opacity="0.4"/><path d="M3 3L17 17"/><circle cx="10" cy="16.1" r="1" fill="currentColor" stroke="none" opacity="0.45"/></svg>`,
  volumeHigh: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8H6.3L10.3 4.6V15.4L6.3 12H3V8Z"/><path d="M13.2 7.2C14.6 8.7 14.6 11.3 13.2 12.8"/><path d="M15.6 4.9C18.2 7.7 18.2 12.3 15.6 15.1"/></svg>`,
  volumeMute: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8H6.3L10.3 4.6V15.4L6.3 12H3V8Z"/><path d="M13.3 7.5L17.3 12.5M17.3 7.5L13.3 12.5"/></svg>`,
  battery: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2" y="5.5" width="14" height="9" rx="1.6"/><rect x="4" y="7.5" width="9.2" height="5" rx="0.7" fill="currentColor" stroke="none"/><path d="M17.8 8.3V11.7" stroke-linecap="round"/></svg>`,
  brightness: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="3.4"/><path d="M10 2.5V4.2M10 15.8V17.5M2.5 10H4.2M15.8 10H17.5M4.7 4.7L5.9 5.9M14.1 14.1L15.3 15.3M15.3 4.7L14.1 5.9M5.9 14.1L4.7 15.3"/></svg>`,
  moon: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" aria-hidden="true"><path d="M15.6 12.4A6.4 6.4 0 0 1 7.6 4.4A6.4 6.4 0 1 0 15.6 12.4Z"/></svg>`,
  power: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M10 3V9.5"/><path d="M5.6 5.4A6.6 6.6 0 1 0 14.4 5.4"/></svg>`,
  refresh: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 8A5.5 5.5 0 1 1 11.9 4.1"/><path d="M12.5 2V4.8H9.7"/></svg>`,
  sort: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M2.5 4.2H13.5M4.5 8H11.5M6.5 11.8H9.5"/></svg>`,
  view: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="2.2" y="2.2" width="4.6" height="4.6" rx="0.8"/><rect x="9.2" y="2.2" width="4.6" height="4.6" rx="0.8"/><rect x="2.2" y="9.2" width="4.6" height="4.6" rx="0.8"/><rect x="9.2" y="9.2" width="4.6" height="4.6" rx="0.8"/></svg>`,
  newFile: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 2H9.5L12.5 5V13.5C12.5 14 12.1 14.3 11.6 14.3H3.5C3 14.3 2.7 14 2.7 13.5V2.8C2.7 2.3 3 2 3.5 2Z"/><path d="M8 7V11.2M5.9 9.1H10.1"/></svg>`,
  close: `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M2.5 2.5L9.5 9.5M9.5 2.5L2.5 9.5"/></svg>`,
  reset: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 8A5.5 5.5 0 1 0 4.2 4"/><path d="M2.5 2.5V5.5H5.5"/></svg>`,
};

export const APP_CATALOG = [
  {
    id: 'explorer',
    name: '文件资源管理器',
    desc: '浏览文件夹与 Python 脚本',
    getIcon: () => getExplorerIconSvg(),
  },
  {
    id: 'python-ide',
    name: 'Python 编辑器',
    desc: '浅色语法高亮代码编辑器',
    getIcon: () => getPythonIdeIconSvg(),
  },
];

export function createOsShell({
  vfs,
  windowManager,
  onLaunchApp,
  onOpenPythonFile,
  onResetDemo,
}) {
  const desktopEl = document.getElementById('win-desktop');
  const dimOverlay = document.getElementById('win-dim-overlay');
  const iconsContainer = document.getElementById('win-desktop-icons');
  const marqueeEl = document.getElementById('win-marquee');

  const startBtn = document.getElementById('win-start-btn');
  const searchBtn = document.getElementById('win-search-btn');
  const tbAppsContainer = document.getElementById('win-taskbar-apps');
  const startMenu = document.getElementById('win-start-menu');
  const startSearchInput = document.getElementById('win-start-search');
  const startSearchClear = document.getElementById('win-start-search-clear');
  const startDefaultView = document.getElementById('win-start-default-view');
  const startSearchView = document.getElementById('win-start-search-view');
  const startPinnedEl = document.getElementById('win-start-pinned');
  const startRecEl = document.getElementById('win-start-recommended');
  const startSearchResultsEl = document.getElementById('win-start-search-results');
  const startOpenFolderBtn = document.getElementById('win-start-open-folder-btn');
  const startPowerBtn = document.getElementById('win-start-power-btn');
  const startProfileBtn = document.getElementById('win-start-profile-btn');
  const powerMenu = document.getElementById('win-power-menu');

  const trayQuickBtn = document.getElementById('win-tray-quick');
  const trayClockBtn = document.getElementById('win-tray-clock');
  const clockTimeEl = document.getElementById('win-clock-time');
  const clockDateEl = document.getElementById('win-clock-date');
  const showDesktopBtn = document.getElementById('win-show-desktop');

  const qsPanel = document.getElementById('win-quick-settings');
  const qsWifiBtn = document.getElementById('win-qs-wifi');
  const qsDimBtn = document.getElementById('win-qs-dim');
  const qsMuteBtn = document.getElementById('win-qs-mute');
  const qsBrightnessInput = document.getElementById('win-qs-brightness');
  const qsBrightnessVal = document.getElementById('win-qs-brightness-val');
  const qsVolumeInput = document.getElementById('win-qs-volume');
  const qsVolumeVal = document.getElementById('win-qs-volume-val');
  const qsResetBtn = document.getElementById('win-qs-reset-btn');

  const contextMenu = document.getElementById('win-context-menu');
  const previewEl = document.getElementById('win-taskbar-preview');
  const toastStack = document.getElementById('win-toast-stack');

  const newFileDialog = document.getElementById('win-new-file-dialog');
  const newFileForm = document.getElementById('win-new-file-form');
  const newFileInput = document.getElementById('win-new-file-input');
  const newFileError = document.getElementById('win-new-file-error');
  const newFileClose = document.getElementById('win-new-file-close');
  const newFileCancel = document.getElementById('win-new-file-cancel');

  // Shell State
  const state = {
    startOpen: false,
    qsOpen: false,
    powerOpen: false,
    ctxOpen: false,
    iconSize: 'medium',
    sortMode: 'default',
    selectedIcons: new Set(),
    wifiOn: true,
    softDim: false,
    muted: false,
    brightness: 100,
    volume: 68,
  };

  let previewCloseTimer = null;
  let previewOpenTimer = null;
  let previewAppId = null;
  let clockTimer = null;
  const tbButtons = new Map();

  // Populate static button icons
  startBtn.innerHTML = `<span class="win-tb-icon">${getWin11LogoSvg()}</span>`;
  searchBtn.innerHTML = `<span class="win-tb-icon">${ICONS.searchTaskbar}</span>`;
  startMenu.querySelector('.win-start-search-icon').innerHTML = ICONS.search;
  startSearchClear.innerHTML = ICONS.close;
  startPowerBtn.innerHTML = ICONS.power;
  qsWifiBtn.querySelector('.win-qs-tile-icon').innerHTML = ICONS.wifi;
  qsDimBtn.querySelector('.win-qs-tile-icon').innerHTML = ICONS.moon;
  qsMuteBtn.querySelector('.win-qs-tile-icon').innerHTML = ICONS.volumeMute;
  document.getElementById('win-qs-brightness-icon').innerHTML = ICONS.brightness;
  document.getElementById('win-qs-volume-icon').innerHTML = ICONS.volumeHigh;
  qsPanel.querySelector('.win-qs-battery-icon').innerHTML = ICONS.battery;
  newFileClose.innerHTML = ICONS.close;

  // Toast Notifications
  function notify(message, type = 'info', duration = 3200) {
    const toast = document.createElement('div');
    toast.className = `win-toast is-${type}`;
    toast.setAttribute('role', 'status');
    toast.innerHTML = `<span class="win-toast-dot" aria-hidden="true"></span><span class="win-toast-msg"></span>`;
    toast.querySelector('.win-toast-msg').textContent = String(message || '');
    toastStack.appendChild(toast);

    while (toastStack.children.length > 4) {
      toastStack.firstElementChild.remove();
    }

    setTimeout(() => {
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 190);
    }, duration);
  }

  // Tray Icons & Brightness / Dim Sync
  function updateTrayIcons() {
    const wifiSvg = state.wifiOn ? ICONS.wifi : ICONS.wifiOff;
    const volSvg = state.muted || state.volume === 0 ? ICONS.volumeMute : ICONS.volumeHigh;
    trayQuickBtn.innerHTML = `${wifiSvg}${volSvg}${ICONS.battery}`;
    document.getElementById('win-qs-volume-icon').innerHTML = volSvg;
    qsWifiBtn.classList.toggle('is-active', state.wifiOn);
    qsWifiBtn.setAttribute('aria-pressed', String(state.wifiOn));
    qsWifiBtn.querySelector('.win-qs-tile-icon').innerHTML = wifiSvg;
    qsMuteBtn.classList.toggle('is-active', state.muted);
    qsMuteBtn.setAttribute('aria-pressed', String(state.muted));
    qsDimBtn.classList.toggle('is-active', state.softDim);
    qsDimBtn.setAttribute('aria-pressed', String(state.softDim));
  }

  function applyBrightness() {
    const dimRatio = Math.max(0, (100 - state.brightness) / 100);
    const alpha = Math.min(0.55, dimRatio * 0.92);
    dimOverlay.style.backgroundColor = `rgba(10, 18, 32, ${alpha.toFixed(3)})`;
    dimOverlay.classList.toggle('is-soft-dim', state.softDim);
    desktopEl.classList.toggle('is-dimmed', state.brightness < 74);
    qsBrightnessInput.value = String(state.brightness);
    qsBrightnessInput.style.setProperty('--fill', `${((state.brightness - 45) / 55) * 100}%`);
    qsBrightnessVal.textContent = `${state.brightness}%`;
  }

  function applyVolume() {
    const effective = state.muted ? 0 : state.volume;
    qsVolumeInput.value = String(state.volume);
    qsVolumeInput.style.setProperty('--fill', `${effective}%`);
    qsVolumeVal.textContent = state.muted ? '静音' : `${state.volume}%`;
    updateTrayIcons();
  }

  // Live Clock (zh-CN)
  function updateClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    clockTimeEl.textContent = `${hh}:${mm}`;
    try {
      clockDateEl.textContent = now.toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
      });
    } catch {
      clockDateEl.textContent = `${now.getFullYear()}/${now.getMonth() + 1}/${now.getDate()}`;
    }
  }

  // Start Button Squeeze & Elastic Rebound Animation (#6 spec)
  function triggerStartPop() {
    startBtn.classList.remove('is-popping');
    void startBtn.offsetWidth;
    startBtn.classList.add('is-popping');
    setTimeout(() => startBtn.classList.remove('is-popping'), 350);
  }

  function triggerTaskbarBounce(appId, direction = 'up') {
    const btn = tbButtons.get(appId);
    if (!btn) return;
    const cls = direction === 'down' ? 'is-bouncing-down' : 'is-bouncing-up';
    btn.classList.remove('is-bouncing-down', 'is-bouncing-up', 'is-bouncing');
    void btn.offsetWidth;
    btn.classList.add(cls);
    setTimeout(() => btn.classList.remove(cls), 270);
  }

  // Desktop Icons
  function getSortedApps() {
    const list = [...APP_CATALOG];
    if (state.sortMode === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
    }
    return list;
  }

  function syncDesktopSelection() {
    for (const el of iconsContainer.querySelectorAll('.win-desktop-icon')) {
      const selected = state.selectedIcons.has(el.dataset.appId);
      el.classList.toggle('is-selected', selected);
      el.setAttribute('aria-selected', String(selected));
    }
  }

  let lastIconTap = { appId: null, time: 0, x: 0, y: 0 };
  const lastIconLaunchAt = Object.create(null);

  function renderDesktopIcons() {
    desktopEl.dataset.iconSize = state.iconSize;
    iconsContainer.innerHTML = '';
    for (const app of getSortedApps()) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'win-desktop-icon';
      btn.dataset.appId = app.id;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', String(state.selectedIcons.has(app.id)));
      btn.innerHTML = `
        <span class="win-desktop-icon-art">${app.getIcon()}</span>
        <span class="win-desktop-icon-label"></span>
      `;
      btn.querySelector('.win-desktop-icon-label').textContent = app.name;

      let touchOrigin = null;
      btn.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch' || e.pointerType === 'pen') {
          touchOrigin = { x: e.clientX, y: e.clientY };
        }
      });
      btn.addEventListener('pointermove', (e) => {
        if (touchOrigin && Math.hypot(e.clientX - touchOrigin.x, e.clientY - touchOrigin.y) > 14) {
          touchOrigin = null;
        }
      });
      btn.addEventListener('pointercancel', () => {
        touchOrigin = null;
      });
      btn.addEventListener('pointerup', (e) => {
        if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
        if (!touchOrigin) return;
        const distFromDown = Math.hypot(e.clientX - touchOrigin.x, e.clientY - touchOrigin.y);
        touchOrigin = null;
        if (distFromDown > 14) return;

        const now = Date.now();
        const sameApp = lastIconTap.appId === app.id;
        const dist = Math.hypot(e.clientX - lastIconTap.x, e.clientY - lastIconTap.y);
        if (sameApp && now - lastIconTap.time <= 420 && dist <= 24) {
          lastIconTap = { appId: null, time: 0, x: 0, y: 0 };
          lastIconLaunchAt[app.id] = now;
          closeOverlays();
          state.selectedIcons.clear();
          state.selectedIcons.add(app.id);
          syncDesktopSelection();
          triggerTaskbarBounce(app.id, 'up');
          onLaunchApp(app.id);
        } else {
          lastIconTap = { appId: app.id, time: now, x: e.clientX, y: e.clientY };
        }
      });

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeOverlays();
        if (e.ctrlKey || e.metaKey) {
          if (state.selectedIcons.has(app.id)) {
            state.selectedIcons.delete(app.id);
          } else {
            state.selectedIcons.add(app.id);
          }
        } else {
          state.selectedIcons.clear();
          state.selectedIcons.add(app.id);
        }
        syncDesktopSelection();
      });

      btn.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        if (Date.now() - (lastIconLaunchAt[app.id] || 0) < 550) return;
        state.selectedIcons.clear();
        state.selectedIcons.add(app.id);
        syncDesktopSelection();
        triggerTaskbarBounce(app.id, 'up');
        onLaunchApp(app.id);
      });

      btn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          triggerTaskbarBounce(app.id, 'up');
          onLaunchApp(app.id);
        }
      });

      iconsContainer.appendChild(btn);
    }
    syncDesktopSelection();
  }

  // Taskbar App Buttons (ONLY the 2 built-in apps)
  function renderTaskbarApps() {
    tbAppsContainer.innerHTML = '';
    tbButtons.clear();
    for (const app of APP_CATALOG) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `win-tb-app-${app.id}`;
      btn.className = 'win-tb-btn';
      btn.dataset.appId = app.id;
      btn.title = app.name;
      btn.setAttribute('aria-label', app.name);
      btn.innerHTML = `
        <span class="win-tb-icon">${app.getIcon()}</span>
        <span class="win-tb-pill" aria-hidden="true"></span>
      `;

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeOverlays();
        hidePreview(true);
        if (windowManager.isPresenting?.() && app.id !== 'python-ide') {
          windowManager.exitPresentation();
        }
        const existing = windowManager.getWindowsByApp(app.id);
        if (existing.length === 0) {
          triggerTaskbarBounce(app.id, 'up');
        }
        windowManager.toggleAppTaskbar(app.id, () => onLaunchApp(app.id));
      });

      btn.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') schedulePreview(app.id, btn);
      });
      btn.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse') scheduleHidePreview();
      });

      tbAppsContainer.appendChild(btn);
      tbButtons.set(app.id, btn);
    }
  }

  function syncTaskbarWindows(allWindows) {
    for (const app of APP_CATALOG) {
      const btn = tbButtons.get(app.id);
      if (!btn) continue;
      const appWins = allWindows.filter((w) => w.appId === app.id);
      const isRunning = appWins.length > 0;
      const isFocused = appWins.some((w) => w.focused);
      btn.classList.toggle('is-running', isRunning);
      btn.classList.toggle('is-focused', isFocused);
      btn.setAttribute('aria-pressed', String(isFocused));
    }
    if (previewAppId && previewEl.classList.contains('is-open')) {
      renderPreview(previewAppId);
    }
  }

  function getTaskbarAnchor(appId) {
    const btn = tbButtons.get(appId);
    return btn ? btn.getBoundingClientRect() : null;
  }

  // Taskbar Hover Thumbnail Preview
  function renderPreview(appId) {
    const appWins = windowManager.getWindowsByApp(appId);
    if (appWins.length === 0) {
      hidePreview(true);
      return;
    }
    previewEl.innerHTML = '';
    for (const w of appWins) {
      const card = document.createElement('div');
      card.className = 'win-preview-card';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');

      const header = document.createElement('div');
      header.className = 'win-preview-header';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'win-preview-title-wrap';
      const iconSpan = document.createElement('span');
      iconSpan.className = 'win-preview-icon';
      iconSpan.innerHTML = appId === 'python-ide' ? getPythonIdeIconSvg() : getExplorerIconSvg();
      const titleSpan = document.createElement('span');
      titleSpan.className = 'win-preview-title';
      titleSpan.textContent = w.title;
      titleWrap.append(iconSpan, titleSpan);

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'win-preview-close';
      closeBtn.setAttribute('aria-label', `关闭 ${w.title}`);
      closeBtn.innerHTML = ICONS.close;
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        windowManager.closeWindow(w.id);
      });

      header.append(titleWrap, closeBtn);

      const thumb = document.createElement('div');
      thumb.className = 'win-preview-thumb';
      thumb.innerHTML = `
        <div class="win-preview-bar ${appId === 'python-ide' ? 'is-py' : ''}"></div>
        <div class="win-preview-line is-mid"></div>
        <div class="win-preview-line is-short"></div>
        <span class="win-preview-thumb-label">${w.minimized ? '已最小化 · 点击恢复' : '点击切换至此窗口'}</span>
      `;

      card.append(header, thumb);
      card.addEventListener('click', () => {
        hidePreview(true);
        windowManager.focusWindow(w.id);
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          hidePreview(true);
          windowManager.focusWindow(w.id);
        }
      });
      previewEl.appendChild(card);
    }

    const btn = tbButtons.get(appId);
    if (btn) {
      const r = btn.getBoundingClientRect();
      const halfW = Math.max(96, Math.ceil((previewEl.offsetWidth || 192) / 2));
      const pad = 8;
      const minX = halfW + pad;
      const maxX = Math.max(minX, window.innerWidth - halfW - pad);
      const centerX = Math.min(Math.max(minX, r.left + r.width / 2), maxX);
      previewEl.style.left = `${Math.round(centerX)}px`;
    }
    previewEl.classList.add('is-open');
    previewEl.setAttribute('aria-hidden', 'false');
  }

  function schedulePreview(appId, btn) {
    clearTimeout(previewCloseTimer);
    clearTimeout(previewOpenTimer);
    if (windowManager.getWindowsByApp(appId).length === 0) return;
    previewOpenTimer = setTimeout(() => {
      previewAppId = appId;
      renderPreview(appId);
    }, 240);
  }

  function scheduleHidePreview() {
    clearTimeout(previewOpenTimer);
    clearTimeout(previewCloseTimer);
    previewCloseTimer = setTimeout(() => hidePreview(false), 180);
  }

  function hidePreview(immediate = false) {
    clearTimeout(previewOpenTimer);
    clearTimeout(previewCloseTimer);
    if (immediate) previewAppId = null;
    previewEl.classList.remove('is-open');
    previewEl.setAttribute('aria-hidden', 'true');
  }

  previewEl.addEventListener('pointerenter', () => clearTimeout(previewCloseTimer));
  previewEl.addEventListener('pointerleave', () => scheduleHidePreview());

  // Start Menu Rendering (Pinned = ONLY 2 apps; Recommended = live .py files from VFS)
  function renderStartPinned() {
    startPinnedEl.innerHTML = '';
    for (const app of APP_CATALOG) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'win-start-app-card';
      card.setAttribute('role', 'listitem');
      card.innerHTML = `
        <span class="win-start-app-icon">${app.getIcon()}</span>
        <span class="win-start-app-info">
          <span class="win-start-app-name"></span>
          <span class="win-start-app-desc"></span>
        </span>
      `;
      card.querySelector('.win-start-app-name').textContent = app.name;
      card.querySelector('.win-start-app-desc').textContent = app.desc;
      card.addEventListener('click', () => {
        setStartOpen(false);
        if (windowManager.isPresenting?.() && app.id !== 'python-ide') {
          windowManager.exitPresentation();
        }
        triggerTaskbarBounce(app.id, 'up');
        onLaunchApp(app.id);
      });
      startPinnedEl.appendChild(card);
    }
  }

  function isSupportedFile(node) {
    if (!node || node.type !== 'file') return false;
    const lower = String(node.name || '').toLowerCase();
    return lower.endsWith('.py') || lower.endsWith('.txt');
  }

  function getFileIconSvgForNode(node) {
    return String(node?.name || '').toLowerCase().endsWith('.txt')
      ? getTextFileIconSvg()
      : getPythonFileIconSvg();
  }

  function getRecommendedPyFiles() {
    if (!vfs?.searchFiles) return [];
    try {
      const py = vfs.searchFiles('.py') || [];
      const txt = vfs.searchFiles('.txt') || [];
      const seen = new Set();
      const merged = [];
      for (const n of [...txt, ...py]) {
        if (isSupportedFile(n) && !seen.has(n.path)) {
          seen.add(n.path);
          merged.push(n);
        }
      }
      return merged.slice(0, 6);
    } catch {
      return [];
    }
  }

  function renderStartRecommended() {
    startRecEl.innerHTML = '';
    const files = getRecommendedPyFiles();
    if (files.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'win-start-search-empty';
      empty.style.gridColumn = '1 / -1';
      empty.style.padding = '16px';
      empty.textContent = '暂无文件，点击右键或“新建”开始创建';
      startRecEl.appendChild(empty);
      return;
    }

    for (const file of files) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'win-start-rec-item';
      item.setAttribute('role', 'listitem');
      item.title = file.path;
      const parentDir = file.path.slice(0, file.path.lastIndexOf('/')) || '/';
      item.innerHTML = `
        <span class="win-start-rec-icon">${getFileIconSvgForNode(file)}</span>
        <span class="win-start-rec-text">
          <span class="win-start-rec-name"></span>
          <span class="win-start-rec-path"></span>
        </span>
      `;
      item.querySelector('.win-start-rec-name').textContent = file.name;
      item.querySelector('.win-start-rec-path').textContent = parentDir;
      item.addEventListener('click', () => {
        setStartOpen(false);
        triggerTaskbarBounce('python-ide', 'up');
        onOpenPythonFile(file.path);
      });
      startRecEl.appendChild(item);
    }
  }

  function renderStartSearch() {
    const query = startSearchInput.value.trim();
    startSearchClear.hidden = query.length === 0;
    if (!query) {
      startDefaultView.hidden = false;
      startSearchView.hidden = true;
      return;
    }

    startDefaultView.hidden = true;
    startSearchView.hidden = false;
    startSearchResultsEl.innerHTML = '';

    const q = query.toLowerCase();
    const matchedApps = APP_CATALOG.filter(
      (a) => a.name.toLowerCase().includes(q) || a.desc.toLowerCase().includes(q) || a.id.includes(q)
    );
    let matchedFiles = [];
    try {
      matchedFiles = (vfs?.searchFiles?.(query) || []).filter(isSupportedFile);
    } catch {
      matchedFiles = [];
    }

    if (matchedApps.length === 0 && matchedFiles.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'win-start-search-empty';
      empty.textContent = `未找到与“${query}”匹配的应用或文件`;
      startSearchResultsEl.appendChild(empty);
      return;
    }

    if (matchedApps.length > 0) {
      const lbl = document.createElement('div');
      lbl.className = 'win-start-search-group-label';
      lbl.textContent = '应用';
      startSearchResultsEl.appendChild(lbl);
      for (const app of matchedApps) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'win-start-rec-item';
        row.setAttribute('role', 'listitem');
        row.innerHTML = `
          <span class="win-start-rec-icon">${app.getIcon()}</span>
          <span class="win-start-rec-text">
            <span class="win-start-rec-name"></span>
            <span class="win-start-rec-path"></span>
          </span>
        `;
        row.querySelector('.win-start-rec-name').textContent = app.name;
        row.querySelector('.win-start-rec-path').textContent = app.desc;
        row.addEventListener('click', () => {
          setStartOpen(false);
          if (windowManager.isPresenting?.() && app.id !== 'python-ide') {
            windowManager.exitPresentation();
          }
          triggerTaskbarBounce(app.id, 'up');
          onLaunchApp(app.id);
        });
        startSearchResultsEl.appendChild(row);
      }
    }

    if (matchedFiles.length > 0) {
      const lbl = document.createElement('div');
      lbl.className = 'win-start-search-group-label';
      lbl.textContent = '文件 (.py / .txt)';
      startSearchResultsEl.appendChild(lbl);
      for (const file of matchedFiles.slice(0, 10)) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'win-start-rec-item';
        row.setAttribute('role', 'listitem');
        const parentDir = file.path.slice(0, file.path.lastIndexOf('/')) || '/';
        row.innerHTML = `
          <span class="win-start-rec-icon">${getFileIconSvgForNode(file)}</span>
          <span class="win-start-rec-text">
            <span class="win-start-rec-name"></span>
            <span class="win-start-rec-path"></span>
          </span>
        `;
        row.querySelector('.win-start-rec-name').textContent = file.name;
        row.querySelector('.win-start-rec-path').textContent = parentDir;
        row.addEventListener('click', () => {
          setStartOpen(false);
          triggerTaskbarBounce('python-ide', 'up');
          onOpenPythonFile(file.path);
        });
        startSearchResultsEl.appendChild(row);
      }
    }
  }

  // Toggle Flyouts & Overlays
  function setStartOpen(open, focusSearch = false) {
    state.startOpen = open;
    if (open) {
      setQuickSettingsOpen(false);
      closeContextMenu();
      hidePreview(true);
      renderStartRecommended();
      startSearchInput.value = '';
      renderStartSearch();
    } else {
      setPowerMenuOpen(false);
    }
    startMenu.classList.toggle('is-open', open);
    startMenu.setAttribute('aria-hidden', String(!open));
    startBtn.classList.toggle('is-active-panel', open);
    startBtn.setAttribute('aria-expanded', String(open));
    if (open && focusSearch) {
      setTimeout(() => startSearchInput.focus(), 60);
    }
  }

  function setQuickSettingsOpen(open) {
    state.qsOpen = open;
    if (open) {
      setStartOpen(false);
      closeContextMenu();
      hidePreview(true);
    }
    qsPanel.classList.toggle('is-open', open);
    qsPanel.setAttribute('aria-hidden', String(!open));
    trayQuickBtn.classList.toggle('is-active', open);
    trayQuickBtn.setAttribute('aria-expanded', String(open));
  }

  function setPowerMenuOpen(open) {
    state.powerOpen = open;
    startPowerBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      powerMenu.innerHTML = '';
      const resetItem = createCtxItem(ICONS.reset, '重置演示状态', '', () => {
        setStartOpen(false);
        onResetDemo?.();
      });
      const reloadItem = createCtxItem(ICONS.refresh, '刷新桌面', '', () => {
        setStartOpen(false);
        renderDesktopIcons();
        renderStartRecommended();
        notify('桌面已刷新', 'info', 2000);
      });
      powerMenu.append(resetItem, reloadItem);
      const r = startPowerBtn.getBoundingClientRect();
      const pmW = Math.min(powerMenu.offsetWidth || 176, window.innerWidth - 16);
      const pmH = powerMenu.offsetHeight || 96;
      const pmLeft = Math.min(Math.max(8, Math.round(r.right - pmW)), window.innerWidth - pmW - 8);
      const pmTop = Math.min(Math.max(8, Math.round(r.top - pmH - 6)), window.innerHeight - pmH - 56);
      powerMenu.style.left = `${pmLeft}px`;
      powerMenu.style.top = `${pmTop}px`;
    }
    powerMenu.classList.toggle('is-open', open);
    powerMenu.setAttribute('aria-hidden', String(!open));
  }

  function createCtxItem(iconSvg, label, meta, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'win-ctx-item';
    btn.setAttribute('role', 'menuitem');
    btn.innerHTML = `
      <span class="win-ctx-item-left">
        <span class="win-ctx-icon">${iconSvg}</span>
        <span class="win-ctx-label"></span>
      </span>
      ${meta ? `<span class="win-ctx-meta"></span>` : ''}
    `;
    btn.querySelector('.win-ctx-label').textContent = label;
    if (meta) btn.querySelector('.win-ctx-meta').textContent = meta;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeContextMenu();
      setPowerMenuOpen(false);
      onClick();
    });
    return btn;
  }

  function openDesktopContextMenu(x, y) {
    setStartOpen(false);
    setQuickSettingsOpen(false);
    hidePreview(true);

    const nextSizeMap = { small: 'medium', medium: 'large', large: 'small' };
    const sizeLabelMap = { small: '小图标', medium: '中图标', large: '大图标' };

    contextMenu.innerHTML = '';
    contextMenu.append(
      createCtxItem(ICONS.view, '查看', sizeLabelMap[state.iconSize], () => {
        state.iconSize = nextSizeMap[state.iconSize];
        renderDesktopIcons();
        notify(`桌面图标已切换为${sizeLabelMap[state.iconSize]}`, 'info', 2000);
      }),
      createCtxItem(ICONS.sort, '排序方式', state.sortMode === 'name' ? '按名称' : '默认', () => {
        state.sortMode = state.sortMode === 'name' ? 'default' : 'name';
        renderDesktopIcons();
        notify(`已按${state.sortMode === 'name' ? '名称' : '默认顺序'}排列`, 'info', 2000);
      }),
      createCtxItem(ICONS.refresh, '刷新', '', () => {
        renderDesktopIcons();
        renderStartRecommended();
        notify('桌面已刷新', 'info', 1800);
      })
    );

    const sep = document.createElement('div');
    sep.className = 'win-ctx-sep';
    contextMenu.appendChild(sep);

    contextMenu.append(
      createCtxItem(ICONS.newFile, '新建 Python 文件', '.py', () => {
        openNewFileDialog('.py');
      }),
      createCtxItem(ICONS.newFile, '新建文本文档', '.txt', () => {
        openNewFileDialog('.txt');
      }),
      createCtxItem(
        state.softDim ? ICONS.brightness : ICONS.moon,
        '切换壁纸亮度',
        state.softDim ? '柔和' : '明亮',
        () => {
          state.softDim = !state.softDim;
          state.brightness = state.softDim ? 80 : 100;
          applyBrightness();
          updateTrayIcons();
          notify(state.softDim ? '已切换至柔光壁纸模式' : '已恢复明亮壁纸模式', 'info', 2200);
        }
      )
    );

    const menuW = Math.min(contextMenu.offsetWidth || 224, window.innerWidth - 16);
    const menuH = Math.min(contextMenu.offsetHeight || 256, window.innerHeight - 64);
    const tbEl = document.getElementById('win-taskbar');
    const tbH = tbEl ? Math.round(tbEl.getBoundingClientRect().height) : 48;
    const clampedX = Math.min(x, window.innerWidth - menuW - 8);
    const clampedY = Math.min(y, window.innerHeight - tbH - menuH - 8);
    contextMenu.style.left = `${Math.max(8, Math.round(clampedX))}px`;
    contextMenu.style.top = `${Math.max(8, Math.round(clampedY))}px`;
    contextMenu.classList.add('is-open');
    contextMenu.setAttribute('aria-hidden', 'false');
    state.ctxOpen = true;
  }

  function closeContextMenu() {
    state.ctxOpen = false;
    contextMenu.classList.remove('is-open');
    contextMenu.setAttribute('aria-hidden', 'true');
  }

  function closeOverlays() {
    if (state.startOpen) setStartOpen(false);
    if (state.qsOpen) setQuickSettingsOpen(false);
    if (state.ctxOpen) closeContextMenu();
    if (state.powerOpen) setPowerMenuOpen(false);
  }

  // New File Dialog (.py or .txt)
  let newFileDefaultExt = '.py';
  const newFileTitleEl = document.getElementById('win-new-file-title');

  function openNewFileDialog(ext = '.py') {
    newFileDefaultExt = ext === '.txt' ? '.txt' : '.py';
    if (newFileTitleEl) {
      newFileTitleEl.textContent = newFileDefaultExt === '.txt' ? '新建文本文档' : '新建 Python 文件';
    }
    newFileError.hidden = true;
    newFileError.textContent = '';
    newFileInput.value = newFileDefaultExt === '.txt' ? 'notes_new.txt' : 'demo_script.py';
    newFileDialog.hidden = false;
    setTimeout(() => {
      newFileInput.focus();
      const dotIdx = newFileInput.value.lastIndexOf('.');
      newFileInput.setSelectionRange(0, dotIdx > 0 ? dotIdx : newFileInput.value.length);
    }, 30);
  }

  function closeNewFileDialog() {
    newFileDialog.hidden = true;
  }

  newFileClose.addEventListener('click', closeNewFileDialog);
  newFileCancel.addEventListener('click', closeNewFileDialog);
  newFileDialog.addEventListener('click', (e) => {
    if (e.target === newFileDialog) closeNewFileDialog();
  });

  newFileForm.addEventListener('submit', (e) => {
    e.preventDefault();
    let rawName = newFileInput.value.trim();
    if (!rawName) {
      newFileError.textContent = '请输入文件名称。';
      newFileError.hidden = false;
      return;
    }
    if (!rawName.includes('.') && newFileDefaultExt === '.txt') {
      rawName += '.txt';
    }
    try {
      const isTxt = rawName.toLowerCase().endsWith('.txt');
      const template = isTxt
        ? '新建文本文档\n'
        : `# -*- coding: utf-8 -*-\n"""新建 Python 演示脚本"""\n\ndef main():\n    print("Hello from Windows 11 演示系统!")\n\nif __name__ == "__main__":\n    main()\n`;
      const created = vfs.createFile('/桌面', rawName, template);
      closeNewFileDialog();
      notify(`已创建 ${created.name}`, 'success');
      onOpenPythonFile(created.path);
    } catch (err) {
      newFileError.textContent = err?.message || '仅支持创建 .py 或 .txt 文件。';
      newFileError.hidden = false;
    }
  });

  // Desktop Marquee Selection (mouse/pen) & Long-Press Context Menu (touch/pen)
  let marqueeActive = false;
  let mqStartX = 0;
  let mqStartY = 0;
  let deskLongPressTimer = null;
  let deskLongPressOrigin = null;
  let lastLongPressCtxAt = 0;

  const clearDesktopLongPress = () => {
    clearTimeout(deskLongPressTimer);
    deskLongPressTimer = null;
    deskLongPressOrigin = null;
  };

  desktopEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (
      e.target.closest('.win-window') ||
      e.target.closest('.win-desktop-icon') ||
      e.target.closest('.win-taskbar') ||
      e.target.closest('.win-start-menu') ||
      e.target.closest('.win-quick-settings') ||
      e.target.closest('.win-context-menu') ||
      e.target.closest('.win-dialog-backdrop')
    ) {
      return;
    }
    closeOverlays();
    state.selectedIcons.clear();
    syncDesktopSelection();

    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      if (!e.isPrimary) return;
      clearDesktopLongPress();
      const cx = e.clientX;
      const cy = e.clientY;
      deskLongPressOrigin = { x: cx, y: cy };
      deskLongPressTimer = setTimeout(() => {
        lastLongPressCtxAt = Date.now();
        openDesktopContextMenu(cx, cy);
        clearDesktopLongPress();
      }, 500);
      if (e.pointerType === 'touch') {
        return;
      }
    }

    marqueeActive = true;
    mqStartX = e.clientX;
    mqStartY = e.clientY;
    marqueeEl.style.left = `${mqStartX}px`;
    marqueeEl.style.top = `${mqStartY}px`;
    marqueeEl.style.width = '0px';
    marqueeEl.style.height = '0px';
    marqueeEl.hidden = false;
  });

  window.addEventListener('pointermove', (e) => {
    if (deskLongPressOrigin && Math.hypot(e.clientX - deskLongPressOrigin.x, e.clientY - deskLongPressOrigin.y) > 10) {
      clearDesktopLongPress();
    }
    if (!marqueeActive) return;
    const x1 = Math.min(mqStartX, e.clientX);
    const y1 = Math.min(mqStartY, e.clientY);
    const x2 = Math.max(mqStartX, e.clientX);
    const y2 = Math.max(mqStartY, e.clientY);
    marqueeEl.style.left = `${x1}px`;
    marqueeEl.style.top = `${y1}px`;
    marqueeEl.style.width = `${x2 - x1}px`;
    marqueeEl.style.height = `${y2 - y1}px`;

    state.selectedIcons.clear();
    for (const el of iconsContainer.querySelectorAll('.win-desktop-icon')) {
      const r = el.getBoundingClientRect();
      const hits = !(r.right < x1 || r.left > x2 || r.bottom < y1 || r.top > y2);
      if (hits) state.selectedIcons.add(el.dataset.appId);
    }
    syncDesktopSelection();
  });

  const endDesktopPointer = () => {
    clearDesktopLongPress();
    if (!marqueeActive) return;
    marqueeActive = false;
    marqueeEl.hidden = true;
  };

  window.addEventListener('pointerup', endDesktopPointer);
  window.addEventListener('pointercancel', endDesktopPointer);

  // Desktop Context Menu Trigger
  desktopEl.addEventListener('contextmenu', (e) => {
    if (
      e.target.closest('.win-window') ||
      e.target.closest('.win-taskbar') ||
      e.target.closest('.win-start-menu') ||
      e.target.closest('.win-quick-settings') ||
      e.target.closest('.win-dialog-backdrop')
    ) {
      return;
    }
    e.preventDefault();
    if (Date.now() - lastLongPressCtxAt < 700) return;
    openDesktopContextMenu(e.clientX, e.clientY);
  });

  // Start / Search / Tray Button Events
  startBtn.addEventListener('pointerdown', () => startBtn.classList.add('is-pressing'));
  const clearStartPress = () => startBtn.classList.remove('is-pressing');
  window.addEventListener('pointerup', clearStartPress);
  window.addEventListener('pointercancel', clearStartPress);

  startBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerStartPop();
    setStartOpen(!state.startOpen, false);
  });

  searchBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setStartOpen(true, true);
  });

  startSearchInput.addEventListener('input', () => renderStartSearch());
  startSearchClear.addEventListener('click', () => {
    startSearchInput.value = '';
    renderStartSearch();
    startSearchInput.focus();
  });

  startOpenFolderBtn.addEventListener('click', () => {
    setStartOpen(false);
    if (windowManager.isPresenting?.()) {
      windowManager.exitPresentation();
    }
    triggerTaskbarBounce('explorer', 'up');
    onLaunchApp('explorer', { initialPath: '/文档/Python项目' });
  });

  startProfileBtn.addEventListener('click', () => {
    notify('当前演示账户：演示者（浅色纯净模式）', 'info', 2200);
  });

  startPowerBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setPowerMenuOpen(!state.powerOpen);
  });

  trayQuickBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setQuickSettingsOpen(!state.qsOpen);
  });

  trayClockBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setQuickSettingsOpen(!state.qsOpen);
  });

  showDesktopBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeOverlays();
    windowManager.toggleShowDesktop();
  });

  // Quick Settings Controls
  qsWifiBtn.addEventListener('click', () => {
    state.wifiOn = !state.wifiOn;
    updateTrayIcons();
    notify(state.wifiOn ? 'Wi-Fi 已连接' : 'Wi-Fi 已断开', 'info', 1800);
  });

  qsDimBtn.addEventListener('click', () => {
    state.softDim = !state.softDim;
    applyBrightness();
    updateTrayIcons();
  });

  qsMuteBtn.addEventListener('click', () => {
    state.muted = !state.muted;
    applyVolume();
  });

  qsBrightnessInput.addEventListener('input', () => {
    state.brightness = Number(qsBrightnessInput.value);
    applyBrightness();
  });

  qsVolumeInput.addEventListener('input', () => {
    state.volume = Number(qsVolumeInput.value);
    if (state.volume > 0 && state.muted) state.muted = false;
    applyVolume();
  });

  qsResetBtn.addEventListener('click', () => {
    setQuickSettingsOpen(false);
    onResetDemo?.();
  });

  // Outside Click & Escape Dismissal
  document.addEventListener('pointerdown', (e) => {
    if (state.startOpen && !e.target.closest('.win-start-menu') && !e.target.closest('#win-start-btn') && !e.target.closest('#win-search-btn') && !e.target.closest('#win-power-menu')) {
      setStartOpen(false);
    }
    if (state.qsOpen && !e.target.closest('.win-quick-settings') && !e.target.closest('#win-tray-quick') && !e.target.closest('#win-tray-clock')) {
      setQuickSettingsOpen(false);
    }
    if (state.ctxOpen && !e.target.closest('#win-context-menu')) {
      closeContextMenu();
    }
    if (state.powerOpen && !e.target.closest('#win-power-menu') && !e.target.closest('#win-start-power-btn')) {
      setPowerMenuOpen(false);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!newFileDialog.hidden) {
        closeNewFileDialog();
      } else {
        closeOverlays();
      }
    }
  });

  function resetVisualPrefs() {
    state.iconSize = 'medium';
    state.sortMode = 'default';
    state.wifiOn = true;
    state.softDim = false;
    state.muted = false;
    state.brightness = 100;
    state.volume = 68;
    state.selectedIcons.clear();
    applyBrightness();
    applyVolume();
    renderDesktopIcons();
    renderStartRecommended();
  }

  // Initial Mount
  renderDesktopIcons();
  renderTaskbarApps();
  renderStartPinned();
  renderStartRecommended();
  applyBrightness();
  applyVolume();
  updateClock();
  clockTimer = setInterval(updateClock, 1000 * 15);

  return {
    notify,
    syncTaskbarWindows,
    getTaskbarAnchor,
    triggerTaskbarBounce,
    setPresenting: (active) => {
      desktopEl.classList.toggle('is-presenting', Boolean(active));
    },
    refreshRecommended: () => {
      renderStartRecommended();
      if (!startSearchView.hidden) renderStartSearch();
    },
    resetVisualPrefs,
    destroy: () => {
      clearInterval(clockTimer);
      clearDesktopLongPress();
      desktopEl.classList.remove('is-presenting');
    },
  };
}
