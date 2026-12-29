/* Windows 11 Window Manager
 * Supports multi-window cascading, pointer dragging, 8-direction resizing,
 * z-index focus management, WinUI 3 open/close/minimize/restore/maximize transitions,
 * drag-to-edge snap ghost previews, and hover Snap Layouts flyout.
 */

const CTRL_MIN_SVG = `<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><path d="M1 5.5H9"/></svg>`;
const CTRL_MAX_SVG = `<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><rect x="1.5" y="1.5" width="7" height="7" rx="0.8"/></svg>`;
const CTRL_RESTORE_SVG = `<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><rect x="1.5" y="3" width="5.5" height="5.5" rx="0.6"/><path d="M3.2 3V1.8C3.2 1.5 3.4 1.3 3.7 1.3H8.2C8.5 1.3 8.7 1.5 8.7 1.8V6.3C8.7 6.6 8.5 6.8 8.2 6.8H7"/></svg>`;
const CTRL_CLOSE_SVG = `<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" aria-hidden="true"><path d="M1.8 1.8L8.2 8.2M8.2 1.8L1.8 8.2"/></svg>`;

const SNAP_PRESETS = [
  {
    id: '50-50',
    cls: 'win-snap-group-50-50',
    label: '左右对半贴靠',
    zones: [
      { key: 'left-half', label: '左半屏', rx: 0, ry: 0, rw: 0.5, rh: 1 },
      { key: 'right-half', label: '右半屏', rx: 0.5, ry: 0, rw: 0.5, rh: 1 },
    ],
  },
  {
    id: '66-34',
    cls: 'win-snap-group-66-34',
    label: '左宽右窄贴靠',
    zones: [
      { key: 'left-two-thirds', label: '左侧宽屏', rx: 0, ry: 0, rw: 0.66, rh: 1 },
      { key: 'right-one-third', label: '右侧窄栏', rx: 0.66, ry: 0, rw: 0.34, rh: 1 },
    ],
  },
  {
    id: '3col',
    cls: 'win-snap-group-3col',
    label: '三栏并列贴靠',
    zones: [
      { key: 'col-1', label: '左栏', rx: 0, ry: 0, rw: 1 / 3, rh: 1 },
      { key: 'col-2', label: '中栏', rx: 1 / 3, ry: 0, rw: 1 / 3, rh: 1 },
      { key: 'col-3', label: '右栏', rx: 2 / 3, ry: 0, rw: 1 / 3, rh: 1 },
    ],
  },
  {
    id: 'left-quad',
    cls: 'win-snap-group-left-quad',
    label: '左半屏与右侧上下分区',
    zones: [
      { key: 'left-tall', label: '左半屏', rx: 0, ry: 0, rw: 0.5, rh: 1 },
      { key: 'right-top', label: '右上角', rx: 0.5, ry: 0, rw: 0.5, rh: 0.5 },
      { key: 'right-bottom', label: '右下角', rx: 0.5, ry: 0.5, rw: 0.5, rh: 0.5 },
    ],
  },
  {
    id: 'quad',
    cls: 'win-snap-group-quad',
    label: '四宫格贴靠',
    zones: [
      { key: 'q-tl', label: '左上角', rx: 0, ry: 0, rw: 0.5, rh: 0.5 },
      { key: 'q-tr', label: '右上角', rx: 0.5, ry: 0, rw: 0.5, rh: 0.5 },
      { key: 'q-bl', label: '左下角', rx: 0, ry: 0.5, rw: 0.5, rh: 0.5 },
      { key: 'q-br', label: '右下角', rx: 0.5, ry: 0.5, rw: 0.5, rh: 0.5 },
    ],
  },
  {
    id: '34-66',
    cls: 'win-snap-group-34-66',
    label: '左窄右宽贴靠',
    zones: [
      { key: 'left-narrow', label: '左侧窄栏', rx: 0, ry: 0, rw: 0.34, rh: 1 },
      { key: 'right-wide', label: '右侧宽屏', rx: 0.34, ry: 0, rw: 0.66, rh: 1 },
    ],
  },
];

const RESIZE_DIRS = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

export function createWindowManager({
  layerEl,
  snapGhostEl,
  getTaskbarAnchor,
  onStateChange,
  onMinimizeEffect,
  onRestoreEffect,
  onPresentationChange,
}) {
  const windows = new Map();
  let nextZ = 20;
  let seqId = 1;
  let cascadeIndex = 0;
  let focusedId = null;
  let desktopRestoreIds = null;

  // Presentation / Focus Stage state
  let presentingWinId = null;
  let savedPresentationState = null;

  const presentationScrim = document.createElement('div');
  presentationScrim.className = 'win-presentation-scrim';
  presentationScrim.setAttribute('aria-hidden', 'true');
  layerEl.appendChild(presentationScrim);

  // Shared Snap Layouts Flyout
  const snapFlyout = document.createElement('div');
  snapFlyout.className = 'win-snap-flyout';
  snapFlyout.setAttribute('role', 'menu');
  snapFlyout.setAttribute('aria-label', '贴靠布局');
  snapFlyout.setAttribute('aria-hidden', 'true');

  let snapTargetWinId = null;
  let snapOpenTimer = null;
  let snapCloseTimer = null;

  for (const preset of SNAP_PRESETS) {
    const groupEl = document.createElement('div');
    groupEl.className = `win-snap-group ${preset.cls}`;
    groupEl.setAttribute('title', preset.label);
    for (const zone of preset.zones) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'win-snap-zone';
      btn.setAttribute('role', 'menuitem');
      btn.setAttribute('aria-label', `${preset.label} - ${zone.label}`);
      btn.title = zone.label;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (snapTargetWinId) {
          snapWindowToZone(snapTargetWinId, zone);
        }
        hideSnapFlyout(true);
      });
      groupEl.appendChild(btn);
    }
    snapFlyout.appendChild(groupEl);
  }
  document.body.appendChild(snapFlyout);

  snapFlyout.addEventListener('pointerenter', () => {
    clearTimeout(snapCloseTimer);
  });
  snapFlyout.addEventListener('pointerleave', () => {
    scheduleHideSnapFlyout();
  });

  function getWorkArea() {
    const rect = layerEl.getBoundingClientRect();
    return {
      width: Math.max(320, Math.round(rect.width || window.innerWidth)),
      height: Math.max(240, Math.round(rect.height || (window.innerHeight - 48))),
    };
  }

  function clampRect(rect, minW = 380, minH = 260) {
    const wa = getWorkArea();
    const width = Math.min(Math.max(rect.width, Math.min(minW, wa.width)), wa.width);
    const height = Math.min(Math.max(rect.height, Math.min(minH, wa.height)), wa.height);
    const maxLeft = Math.max(0, wa.width - 80);
    const maxTop = Math.max(0, wa.height - 40);
    const left = Math.min(Math.max(rect.left, -width + 80), maxLeft);
    const top = Math.min(Math.max(rect.top, 0), maxTop);
    return { left: Math.round(left), top: Math.round(top), width: Math.round(width), height: Math.round(height) };
  }

  function clampInitialRect(width, height, minW, minH) {
    const wa = getWorkArea();
    const w = Math.min(Math.max(width, minW), Math.max(minW, wa.width - 36));
    const h = Math.min(Math.max(height, minH), Math.max(minH, wa.height - 36));
    const step = (cascadeIndex % 6) * 28;
    cascadeIndex += 1;
    const baseLeft = Math.max(16, Math.round((wa.width - w) * 0.5 - 40 + step));
    const baseTop = Math.max(14, Math.round((wa.height - h) * 0.42 - 36 + step));
    return clampRect({ left: baseLeft, top: baseTop, width: w, height: h }, minW, minH);
  }

  function applyRect(win, rect, withAnim = false, animMode = 'default') {
    const el = win.el;
    clearTimeout(win.geomTimer);
    el.classList.remove('is-geometry-animating', 'is-cinema-animating', 'is-cinema-exiting');
    if (withAnim) {
      const cls =
        animMode === 'cinema'
          ? 'is-cinema-animating'
          : animMode === 'cinema-exit'
            ? 'is-cinema-exiting'
            : 'is-geometry-animating';
      const dur = animMode === 'cinema' ? 520 : animMode === 'cinema-exit' ? 460 : 280;
      el.classList.add(cls);
      win.geomTimer = setTimeout(() => {
        el.classList.remove(cls);
      }, dur);
    }
    el.style.left = `${Math.round(rect.left)}px`;
    el.style.top = `${Math.round(rect.top)}px`;
    el.style.width = `${Math.round(rect.width)}px`;
    el.style.height = `${Math.round(rect.height)}px`;
    win.rect = { ...rect };
  }

  function getPresentationRect() {
    const wa = getWorkArea();
    if (window.innerWidth <= 768) {
      return {
        isMobileMax: true,
        rect: { left: 0, top: 0, width: wa.width, height: wa.height },
      };
    }
    const width = Math.round(Math.min(1260, Math.max(380, window.innerWidth - 56), Math.max(320, wa.width - 28)));
    const height = Math.round(Math.min(780, Math.max(300, wa.height - 36)));
    const left = Math.round((wa.width - width) / 2);
    const top = Math.round((wa.height - height) / 2);
    return {
      isMobileMax: false,
      rect: { left, top, width, height },
    };
  }

  function syncPresentationBackground() {
    for (const w of windows.values()) {
      const isBg = presentingWinId !== null && w.id !== presentingWinId && !w.closing;
      w.el.classList.toggle('is-presenting-bg', isBg);
      w.el.classList.toggle('is-presenting-stage', w.id === presentingWinId && !w.closing);
    }
  }

  function enterPresentation(winId) {
    const win = windows.get(winId);
    if (!win || win.closing) return false;
    hideSnapFlyout(true);

    if (presentingWinId && presentingWinId !== winId) {
      exitPresentation(presentingWinId);
    }

    if (win.minimized) {
      restoreWindow(winId);
    }

    if (presentingWinId !== winId) {
      savedPresentationState = {
        rect: { ...win.rect },
        restoreRect: win.restoreRect ? { ...win.restoreRect } : { ...win.rect },
        isMaximized: win.maximized,
        isSnapped: Boolean(win.snapped),
        snapZone: win.snapped ? { ...win.snapped } : null,
      };
      presentingWinId = winId;
    }

    // Guarantee strict layering: all bg windows <= nextZ - 2 < scrim (nextZ - 1) < presenting win (nextZ)
    nextZ += 2;
    presentationScrim.style.zIndex = String(nextZ - 1);
    win.zIndex = nextZ;
    win.el.style.zIndex = String(win.zIndex);
    focusedId = win.id;
    desktopRestoreIds = null;

    const stage = getPresentationRect();
    win.snapped = null;
    win.el.classList.remove('is-snapped');
    if (stage.isMobileMax) {
      win.maximized = true;
      win.el.classList.add('is-maximized');
    } else {
      win.maximized = false;
      win.el.classList.remove('is-maximized');
    }
    updateMaximizeButton(win);
    applyRect(win, stage.rect, true, 'cinema');

    presentationScrim.classList.add('is-open');
    syncPresentationBackground();
    updateFocusStyles();
    onPresentationChange?.(true, win.id);
    emitState();
    return true;
  }

  function exitPresentation(winId = null, opts = {}) {
    if (!presentingWinId) return false;
    if (winId && winId !== presentingWinId) return false;

    const prevId = presentingWinId;
    const saved = savedPresentationState;
    presentingWinId = null;
    savedPresentationState = null;

    presentationScrim.classList.remove('is-open');
    const win = windows.get(prevId);
    if (win && !win.closing && !opts.skipRestoreGeom && saved) {
      const wa = getWorkArea();
      win.restoreRect = saved.restoreRect ? { ...saved.restoreRect } : { ...saved.rect };
      if (saved.isMaximized || window.innerWidth <= 768) {
        win.maximized = true;
        win.snapped = null;
        win.el.classList.add('is-maximized');
        win.el.classList.remove('is-snapped');
        applyRect(win, { left: 0, top: 0, width: wa.width, height: wa.height }, true, 'cinema-exit');
      } else if (saved.isSnapped && saved.snapZone) {
        win.maximized = false;
        win.snapped = { ...saved.snapZone };
        win.el.classList.remove('is-maximized');
        win.el.classList.add('is-snapped');
        applyRect(win, {
          left: Math.round(saved.snapZone.rx * wa.width),
          top: Math.round(saved.snapZone.ry * wa.height),
          width: Math.round(saved.snapZone.rw * wa.width),
          height: Math.round(saved.snapZone.rh * wa.height),
        }, true, 'cinema-exit');
      } else {
        win.maximized = false;
        win.snapped = null;
        win.el.classList.remove('is-maximized', 'is-snapped');
        applyRect(win, clampRect(saved.rect, win.minW, win.minH), true, 'cinema-exit');
      }
      updateMaximizeButton(win);
    }

    syncPresentationBackground();
    onPresentationChange?.(false, prevId);
    emitState();
    return true;
  }

  function isPresenting() {
    return presentingWinId !== null;
  }

  function emitState() {
    onStateChange?.(getAllWindows(), focusedId);
  }

  function showSnapFlyoutFor(win, anchorBtn) {
    if (win.minimized || win.closing) return;
    snapTargetWinId = win.id;
    const btnRect = anchorBtn.getBoundingClientRect();
    const flyW = Math.min(snapFlyout.offsetWidth || 248, window.innerWidth - 16);
    const flyH = snapFlyout.offsetHeight || 116;
    const maxBottom = window.innerHeight - (window.innerWidth <= 768 ? 60 : 58);
    const left = Math.min(Math.max(8, btnRect.right - flyW), window.innerWidth - flyW - 8);
    const top = Math.min(Math.max(8, btnRect.bottom + 6), Math.max(8, maxBottom - flyH));
    snapFlyout.style.left = `${Math.round(left)}px`;
    snapFlyout.style.top = `${Math.round(top)}px`;
    snapFlyout.classList.add('is-open');
    snapFlyout.setAttribute('aria-hidden', 'false');
  }

  function scheduleShowSnapFlyout(win, anchorBtn, delay = 360) {
    clearTimeout(snapCloseTimer);
    clearTimeout(snapOpenTimer);
    snapOpenTimer = setTimeout(() => {
      showSnapFlyoutFor(win, anchorBtn);
    }, delay);
  }

  function scheduleHideSnapFlyout() {
    clearTimeout(snapOpenTimer);
    clearTimeout(snapCloseTimer);
    snapCloseTimer = setTimeout(() => {
      hideSnapFlyout(false);
    }, 170);
  }

  function hideSnapFlyout(immediate = false) {
    clearTimeout(snapOpenTimer);
    clearTimeout(snapCloseTimer);
    if (immediate) {
      snapTargetWinId = null;
    }
    snapFlyout.classList.remove('is-open');
    snapFlyout.setAttribute('aria-hidden', 'true');
  }

  function updateMaximizeButton(win) {
    if (win.maximized) {
      win.maxBtn.innerHTML = CTRL_RESTORE_SVG;
      win.maxBtn.title = '向下还原';
      win.maxBtn.setAttribute('aria-label', '向下还原');
    } else {
      win.maxBtn.innerHTML = CTRL_MAX_SVG;
      win.maxBtn.title = '最大化（悬停查看贴靠布局）';
      win.maxBtn.setAttribute('aria-label', '最大化');
    }
  }

  function showSnapGhost(zone) {
    if (!snapGhostEl) return;
    if (!zone) {
      snapGhostEl.classList.remove('is-visible');
      return;
    }
    const wa = getWorkArea();
    const pad = 6;
    snapGhostEl.style.left = `${Math.round(zone.rx * wa.width + pad)}px`;
    snapGhostEl.style.top = `${Math.round(zone.ry * wa.height + pad)}px`;
    snapGhostEl.style.width = `${Math.round(zone.rw * wa.width - pad * 2)}px`;
    snapGhostEl.style.height = `${Math.round(zone.rh * wa.height - pad * 2)}px`;
    snapGhostEl.classList.add('is-visible');
  }

  function computeMinimizeDelta(win) {
    const anchor = getTaskbarAnchor?.(win.appId);
    const layerRect = layerEl.getBoundingClientRect();
    const cx = layerRect.left + win.rect.left + win.rect.width / 2;
    const cy = layerRect.top + win.rect.top + win.rect.height / 2;
    const tx = anchor ? anchor.left + anchor.width / 2 : window.innerWidth / 2;
    const ty = anchor ? anchor.top + anchor.height / 2 : window.innerHeight - 24;
    return { dx: Math.round(tx - cx), dy: Math.round(ty - cy) };
  }

  function updateFocusStyles() {
    for (const w of windows.values()) {
      const isFocused = w.id === focusedId && !w.minimized && !w.closing;
      w.el.classList.toggle('is-focused', isFocused);
    }
  }

  function focusWindow(winId) {
    const win = windows.get(winId);
    if (!win || win.closing) return null;
    if (win.minimized) {
      restoreWindow(winId);
      return win;
    }
    nextZ += 1;
    win.zIndex = nextZ;
    win.el.style.zIndex = String(win.zIndex);
    focusedId = win.id;
    desktopRestoreIds = null;
    updateFocusStyles();
    win.onFocus?.();
    emitState();
    return win;
  }

  function focusTopVisibleWindow() {
    let topWin = null;
    for (const w of windows.values()) {
      if (w.minimized || w.closing) continue;
      if (!topWin || w.zIndex > topWin.zIndex) {
        topWin = w;
      }
    }
    focusedId = topWin ? topWin.id : null;
    updateFocusStyles();
    emitState();
  }

  function minimizeWindow(winId) {
    const win = windows.get(winId);
    if (!win || win.minimized || win.closing) return;
    if (presentingWinId === winId) {
      exitPresentation(winId, { skipRestoreGeom: true });
    }
    hideSnapFlyout(true);
    const { dx, dy } = computeMinimizeDelta(win);
    win.minimized = true;
    win.el.classList.remove('is-restoring', 'is-opening', 'is-geometry-animating');
    win.el.classList.add('is-minimizing');
    win.el.style.transform = `translate(${dx}px, ${dy}px) scale(0.18)`;
    win.el.style.opacity = '0';
    onMinimizeEffect?.(win.appId);
    if (focusedId === win.id) {
      focusTopVisibleWindow();
    } else {
      emitState();
    }
    clearTimeout(win.stateTimer);
    win.stateTimer = setTimeout(() => {
      if (win.minimized && !win.closing) {
        win.el.classList.add('is-minimized');
        win.el.classList.remove('is-minimizing');
      }
    }, 230);
  }

  function restoreWindow(winId) {
    const win = windows.get(winId);
    if (!win || win.closing) return;
    if (!win.minimized) {
      focusWindow(winId);
      return;
    }
    clearTimeout(win.stateTimer);
    const { dx, dy } = computeMinimizeDelta(win);
    win.minimized = false;
    desktopRestoreIds = null;
    nextZ += 1;
    win.zIndex = nextZ;
    win.el.style.zIndex = String(win.zIndex);
    focusedId = win.id;
    updateFocusStyles();

    win.el.classList.remove('is-minimized', 'is-minimizing');
    win.el.style.transition = 'none';
    win.el.style.transform = `translate(${dx}px, ${dy}px) scale(0.18)`;
    win.el.style.opacity = '0';
    void win.el.offsetWidth;
    win.el.style.transition = '';
    win.el.classList.add('is-restoring');
    win.el.style.transform = 'translate(0, 0) scale(1)';
    win.el.style.opacity = '1';
    onRestoreEffect?.(win.appId);
    emitState();

    win.stateTimer = setTimeout(() => {
      win.el.classList.remove('is-restoring');
      win.el.style.transform = '';
      win.el.style.opacity = '';
    }, 270);
  }

  function maximizeWindow(winId) {
    const win = windows.get(winId);
    if (!win || win.closing) return;
    if (presentingWinId === winId) {
      exitPresentation(winId, { skipRestoreGeom: true });
    }
    hideSnapFlyout(true);
    if (!win.maximized && !win.snapped) {
      win.restoreRect = { ...win.rect };
    }
    win.maximized = true;
    win.snapped = null;
    const wa = getWorkArea();
    win.el.classList.add('is-maximized');
    win.el.classList.remove('is-snapped');
    applyRect(win, { left: 0, top: 0, width: wa.width, height: wa.height }, true);
    updateMaximizeButton(win);
    focusWindow(winId);
  }

  function unmaximizeWindow(winId, targetRect = null) {
    const win = windows.get(winId);
    if (!win || win.closing) return;
    win.maximized = false;
    win.snapped = null;
    win.el.classList.remove('is-maximized', 'is-snapped');
    const next = targetRect || win.restoreRect || clampInitialRect(win.defaultW, win.defaultH, win.minW, win.minH);
    applyRect(win, clampRect(next, win.minW, win.minH), !targetRect);
    updateMaximizeButton(win);
    emitState();
  }

  function toggleMaximize(winId) {
    const win = windows.get(winId);
    if (!win || win.closing) return;
    if (win.maximized) {
      unmaximizeWindow(winId);
    } else {
      maximizeWindow(winId);
    }
  }

  function snapWindowToZone(winId, zone) {
    const win = windows.get(winId);
    if (!win || win.closing) return;
    if (presentingWinId === winId) {
      exitPresentation(winId, { skipRestoreGeom: true });
    }
    if (!win.maximized && !win.snapped) {
      win.restoreRect = { ...win.rect };
    }
    win.maximized = false;
    win.snapped = { ...zone };
    const wa = getWorkArea();
    const target = {
      left: Math.round(zone.rx * wa.width),
      top: Math.round(zone.ry * wa.height),
      width: Math.round(zone.rw * wa.width),
      height: Math.round(zone.rh * wa.height),
    };
    win.el.classList.remove('is-maximized');
    win.el.classList.add('is-snapped');
    applyRect(win, target, true);
    updateMaximizeButton(win);
    focusWindow(winId);
  }

  function closeWindow(winId) {
    const win = windows.get(winId);
    if (!win || win.closing) return;
    if (presentingWinId === winId) {
      exitPresentation(winId, { skipRestoreGeom: true });
    }
    hideSnapFlyout(true);
    win.closing = true;
    clearTimeout(win.geomTimer);
    clearTimeout(win.stateTimer);
    win.el.classList.remove('is-opening', 'is-restoring', 'is-minimizing');
    win.el.classList.add('is-closing');

    const cleanup = () => {
      win.onClose?.();
      win.el.remove();
      windows.delete(winId);
      if (focusedId === winId) {
        focusTopVisibleWindow();
      } else {
        emitState();
      }
    };
    setTimeout(cleanup, 160);
  }

  function setWindowTitle(winId, title) {
    const win = windows.get(winId);
    if (!win) return;
    const safeTitle = String(title || '').trim() || win.title;
    win.title = safeTitle;
    win.titleEl.textContent = safeTitle;
    win.el.setAttribute('aria-label', safeTitle);
    emitState();
  }

  function attachTitlebarDrag(win) {
    let dragging = false;
    let didMove = false;
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let origLeft = 0;
    let origTop = 0;
    let activeGhostZone = null;
    let lastTouchTap = { time: 0, x: 0, y: 0 };

    win.titlebarEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (e.target.closest('.win-titlebar-controls')) return;
      hideSnapFlyout(true);
      focusWindow(win.id);

      dragging = true;
      didMove = false;
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      origLeft = win.rect.left;
      origTop = win.rect.top;
      try {
        win.titlebarEl.setPointerCapture(pointerId);
      } catch {
        /* ignore */
      }
    });

    win.titlebarEl.addEventListener('pointermove', (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!win.el.classList.contains('is-dragging') && Math.hypot(dx, dy) < (e.pointerType === 'touch' ? 8 : 4)) {
        return;
      }

      didMove = true;
      if (presentingWinId === win.id) {
        exitPresentation(win.id, { skipRestoreGeom: true });
      }
      if (!win.el.classList.contains('is-dragging')) {
        win.el.classList.add('is-dragging');
        if (win.maximized || win.snapped) {
          const prev = win.restoreRect || { width: win.defaultW, height: win.defaultH };
          const ratio = Math.min(0.85, Math.max(0.15, (e.clientX - win.rect.left) / Math.max(1, win.rect.width)));
          const newLeft = Math.round(e.clientX - prev.width * ratio);
          const newTop = Math.max(0, Math.round(e.clientY - 16));
          win.maximized = false;
          win.snapped = null;
          win.el.classList.remove('is-maximized', 'is-snapped');
          origLeft = newLeft;
          origTop = newTop;
          startX = e.clientX;
          startY = e.clientY;
          applyRect(win, { left: newLeft, top: newTop, width: prev.width, height: prev.height }, false);
          updateMaximizeButton(win);
        }
      }

      const wa = getWorkArea();
      const nextLeft = Math.min(Math.max(origLeft + (e.clientX - startX), -win.rect.width + 90), wa.width - 90);
      const nextTop = Math.min(Math.max(origTop + (e.clientY - startY), 0), wa.height - 36);
      applyRect(win, { left: nextLeft, top: nextTop, width: win.rect.width, height: win.rect.height }, false);

      // Edge-snap hint detection (mouse/pen only so touch dragging near edges doesn't snap accidentally)
      if (e.pointerType !== 'touch' && wa.width > 768) {
        if (e.clientY <= 6) {
          activeGhostZone = { key: 'maximize', rx: 0, ry: 0, rw: 1, rh: 1, isMaximize: true };
        } else if (e.clientX <= 8) {
          activeGhostZone = { key: 'left-half', rx: 0, ry: 0, rw: 0.5, rh: 1 };
        } else if (e.clientX >= window.innerWidth - 8) {
          activeGhostZone = { key: 'right-half', rx: 0.5, ry: 0, rw: 0.5, rh: 1 };
        } else {
          activeGhostZone = null;
        }
        showSnapGhost(activeGhostZone);
      }
    });

    const endDrag = (e, cancelled = false) => {
      if (!dragging || (pointerId !== null && e.pointerId !== pointerId)) return;
      const wasMove = didMove;
      dragging = false;
      didMove = false;
      try {
        if (win.titlebarEl.hasPointerCapture(pointerId)) {
          win.titlebarEl.releasePointerCapture(pointerId);
        }
      } catch {
        /* ignore */
      }
      pointerId = null;
      win.el.classList.remove('is-dragging');
      if (cancelled) {
        activeGhostZone = null;
        showSnapGhost(null);
        return;
      }
      if (activeGhostZone) {
        if (activeGhostZone.isMaximize) {
          maximizeWindow(win.id);
        } else {
          snapWindowToZone(win.id, activeGhostZone);
        }
        activeGhostZone = null;
        showSnapGhost(null);
        return;
      }
      if (!wasMove && (e.pointerType === 'touch' || e.pointerType === 'pen') && !e.target.closest('.win-titlebar-controls')) {
        const now = Date.now();
        const dist = Math.hypot(e.clientX - lastTouchTap.x, e.clientY - lastTouchTap.y);
        if (now - lastTouchTap.time <= 400 && dist <= 16) {
          lastTouchTap = { time: 0, x: 0, y: 0 };
          win.lastTouchToggleAt = now;
          toggleMaximize(win.id);
        } else {
          lastTouchTap = { time: now, x: e.clientX, y: e.clientY };
        }
      }
    };

    win.titlebarEl.addEventListener('pointerup', (e) => endDrag(e, false));
    win.titlebarEl.addEventListener('pointercancel', (e) => endDrag(e, true));
  }

  function attachResizeHandles(win) {
    for (const dir of RESIZE_DIRS) {
      const handle = document.createElement('div');
      handle.className = `win-resize-handle win-resize-${dir}`;
      handle.setAttribute('aria-hidden', 'true');

      let resizing = false;
      let pointerId = null;
      let startX = 0;
      let startY = 0;
      let startRect = null;

      handle.addEventListener('pointerdown', (e) => {
        if ((e.button !== 0 && e.pointerType === 'mouse') || win.maximized) return;
        e.stopPropagation();
        hideSnapFlyout(true);
        focusWindow(win.id);
        resizing = true;
        pointerId = e.pointerId;
        startX = e.clientX;
        startY = e.clientY;
        startRect = { ...win.rect };
        if (win.snapped) {
          win.snapped = null;
          win.el.classList.remove('is-snapped');
        }
        win.el.classList.add('is-resizing');
        try {
          handle.setPointerCapture(pointerId);
        } catch {
          /* ignore */
        }
      });

      handle.addEventListener('pointermove', (e) => {
        if (!resizing || e.pointerId !== pointerId) return;
        const wa = getWorkArea();
        const effMinW = Math.min(win.minW, wa.width);
        const effMinH = Math.min(win.minH, wa.height);
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        let { left, top, width, height } = startRect;

        if (dir.includes('e')) {
          width = Math.min(Math.max(startRect.width + dx, effMinW), wa.width - startRect.left);
        }
        if (dir.includes('s')) {
          height = Math.min(Math.max(startRect.height + dy, effMinH), wa.height - startRect.top);
        }
        if (dir.includes('w')) {
          const maxLeft = startRect.left + startRect.width - effMinW;
          const nextLeft = Math.min(Math.max(startRect.left + dx, 0), maxLeft);
          width = startRect.left + startRect.width - nextLeft;
          left = nextLeft;
        }
        if (dir.includes('n')) {
          const maxTop = startRect.top + startRect.height - effMinH;
          const nextTop = Math.min(Math.max(startRect.top + dy, 0), maxTop);
          height = startRect.top + startRect.height - nextTop;
          top = nextTop;
        }

        applyRect(win, { left, top, width, height }, false);
      });

      const endResize = (e) => {
        if (!resizing || (pointerId !== null && e.pointerId !== pointerId)) return;
        resizing = false;
        try {
          if (handle.hasPointerCapture(pointerId)) {
            handle.releasePointerCapture(pointerId);
          }
        } catch {
          /* ignore */
        }
        pointerId = null;
        win.el.classList.remove('is-resizing');
      };

      handle.addEventListener('pointerup', endResize);
      handle.addEventListener('pointercancel', endResize);
      win.el.appendChild(handle);
    }
  }

  function openWindow(opts) {
    if (presentingWinId) {
      exitPresentation();
    }
    const id = opts.id || `win-${seqId++}`;
    const appId = opts.appId || 'app';
    const minW = opts.minWidth || 420;
    const minH = opts.minHeight || 300;
    const defaultW = opts.width || 880;
    const defaultH = opts.height || 580;

    const el = document.createElement('section');
    el.className = `win-window is-opening`;
    el.id = `window-${id}`;
    el.dataset.winId = id;
    el.dataset.appId = appId;
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', opts.title || '窗口');

    const titlebarEl = document.createElement('header');
    titlebarEl.className = 'win-titlebar';

    const leftEl = document.createElement('div');
    leftEl.className = 'win-titlebar-left';

    const iconEl = document.createElement('span');
    iconEl.className = 'win-titlebar-icon';
    iconEl.innerHTML = opts.iconSvg || '';

    const titleEl = document.createElement('span');
    titleEl.className = 'win-titlebar-title';
    titleEl.textContent = opts.title || '窗口';

    leftEl.append(iconEl, titleEl);

    const ctrlsEl = document.createElement('div');
    ctrlsEl.className = 'win-titlebar-controls';

    const minBtn = document.createElement('button');
    minBtn.type = 'button';
    minBtn.className = 'win-ctrl-btn win-ctrl-min';
    minBtn.title = '最小化';
    minBtn.setAttribute('aria-label', '最小化');
    minBtn.innerHTML = CTRL_MIN_SVG;

    const maxBtn = document.createElement('button');
    maxBtn.type = 'button';
    maxBtn.className = 'win-ctrl-btn win-ctrl-max';
    maxBtn.title = '最大化（悬停查看贴靠布局）';
    maxBtn.setAttribute('aria-label', '最大化');
    maxBtn.innerHTML = CTRL_MAX_SVG;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'win-ctrl-btn win-ctrl-close';
    closeBtn.title = '关闭';
    closeBtn.setAttribute('aria-label', '关闭');
    closeBtn.innerHTML = CTRL_CLOSE_SVG;

    ctrlsEl.append(minBtn, maxBtn, closeBtn);
    titlebarEl.append(leftEl, ctrlsEl);

    const bodyEl = document.createElement('div');
    bodyEl.className = 'win-window-body';

    el.append(titlebarEl, bodyEl);
    layerEl.appendChild(el);

    const initialRect = opts.rect
      ? clampRect(opts.rect, minW, minH)
      : clampInitialRect(defaultW, defaultH, minW, minH);

    const win = {
      id,
      appId,
      title: opts.title || '窗口',
      iconSvg: opts.iconSvg || '',
      el,
      titlebarEl,
      titleEl,
      maxBtn,
      bodyEl,
      rect: initialRect,
      restoreRect: { ...initialRect },
      defaultW,
      defaultH,
      minW,
      minH,
      zIndex: ++nextZ,
      maximized: false,
      minimized: false,
      closing: false,
      snapped: null,
      geomTimer: null,
      stateTimer: null,
      lastTouchToggleAt: 0,
      onClose: opts.onClose || null,
      onFocus: opts.onFocus || null,
    };

    el.style.zIndex = String(win.zIndex);
    if (window.innerWidth <= 768) {
      const wa = getWorkArea();
      win.maximized = true;
      win.el.classList.add('is-maximized');
      applyRect(win, { left: 0, top: 0, width: wa.width, height: wa.height }, false);
      updateMaximizeButton(win);
    } else {
      applyRect(win, initialRect, false);
    }
    windows.set(id, win);

    // Focus on pointerdown anywhere inside window
    el.addEventListener('pointerdown', () => {
      if (focusedId !== win.id) {
        focusWindow(win.id);
      }
    });

    // Double-click titlebar to maximize/restore (mouse)
    titlebarEl.addEventListener('dblclick', (e) => {
      if (e.target.closest('.win-titlebar-controls')) return;
      if (Date.now() - win.lastTouchToggleAt < 500) return;
      toggleMaximize(win.id);
    });

    // Window controls
    minBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      minimizeWindow(win.id);
    });

    let maxLongPressTimer = null;
    let maxPressOrigin = null;
    let suppressMaxClickUntil = 0;
    const clearMaxLongPress = () => {
      clearTimeout(maxLongPressTimer);
      maxLongPressTimer = null;
      maxPressOrigin = null;
    };

    maxBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (performance.now() < suppressMaxClickUntil) {
        suppressMaxClickUntil = 0;
        return;
      }
      hideSnapFlyout(true);
      toggleMaximize(win.id);
    });
    maxBtn.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') {
        scheduleShowSnapFlyout(win, maxBtn, 360);
      }
    });
    maxBtn.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') {
        scheduleHideSnapFlyout();
      }
    });
    maxBtn.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
      clearMaxLongPress();
      maxPressOrigin = { x: e.clientX, y: e.clientY };
      maxLongPressTimer = setTimeout(() => {
        suppressMaxClickUntil = performance.now() + 500;
        showSnapFlyoutFor(win, maxBtn);
        clearMaxLongPress();
      }, 450);
    });
    maxBtn.addEventListener('pointermove', (e) => {
      if (!maxPressOrigin) return;
      if (Math.hypot(e.clientX - maxPressOrigin.x, e.clientY - maxPressOrigin.y) > 10) {
        clearMaxLongPress();
      }
    });
    maxBtn.addEventListener('pointerup', clearMaxLongPress);
    maxBtn.addEventListener('pointercancel', clearMaxLongPress);
    maxBtn.addEventListener('contextmenu', (e) => {
      if (maxPressOrigin || performance.now() < suppressMaxClickUntil) e.preventDefault();
    });

    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeWindow(win.id);
    });

    attachTitlebarDrag(win);
    attachResizeHandles(win);

    setTimeout(() => {
      el.classList.remove('is-opening');
    }, 240);

    desktopRestoreIds = null;
    focusedId = win.id;
    updateFocusStyles();

    const api = {
      id: win.id,
      focus: () => focusWindow(win.id),
      restore: () => restoreWindow(win.id),
      minimize: () => minimizeWindow(win.id),
      maximize: () => maximizeWindow(win.id),
      toggleMaximize: () => toggleMaximize(win.id),
      snap: (zone) => snapWindowToZone(win.id, zone),
      close: () => closeWindow(win.id),
      setTitle: (t) => setWindowTitle(win.id, t),
    };

    if (typeof opts.onMount === 'function') {
      opts.onMount(bodyEl, api);
    }

    emitState();
    return api;
  }

  function getWindowsByApp(appId) {
    return Array.from(windows.values())
      .filter((w) => w.appId === appId && !w.closing)
      .sort((a, b) => b.zIndex - a.zIndex);
  }

  function getAllWindows() {
    return Array.from(windows.values())
      .filter((w) => !w.closing)
      .map((w) => ({
        id: w.id,
        appId: w.appId,
        title: w.title,
        iconSvg: w.iconSvg,
        minimized: w.minimized,
        maximized: w.maximized,
        focused: w.id === focusedId && !w.minimized,
        zIndex: w.zIndex,
      }))
      .sort((a, b) => b.zIndex - a.zIndex);
  }

  function toggleAppTaskbar(appId, onLaunch) {
    const appWins = getWindowsByApp(appId);
    if (appWins.length === 0) {
      onLaunch?.();
      return;
    }
    const top = appWins[0];
    if (appWins.length === 1) {
      if (top.minimized) {
        restoreWindow(top.id);
      } else if (focusedId === top.id) {
        minimizeWindow(top.id);
      } else {
        focusWindow(top.id);
      }
      return;
    }
    // Multiple windows for this app: restore/focus first minimized or non-focused top
    const nextUnfocused = appWins.find((w) => !w.minimized && w.id !== focusedId);
    if (nextUnfocused) {
      focusWindow(nextUnfocused.id);
    } else if (appWins.some((w) => w.minimized)) {
      const minWin = appWins.find((w) => w.minimized);
      restoreWindow(minWin.id);
    } else {
      minimizeWindow(top.id);
    }
  }

  function toggleShowDesktop() {
    const active = Array.from(windows.values()).filter((w) => !w.closing && !w.minimized);
    if (active.length > 0) {
      desktopRestoreIds = active.map((w) => w.id);
      for (const w of active) {
        minimizeWindow(w.id);
      }
    } else if (desktopRestoreIds && desktopRestoreIds.length > 0) {
      const toRestore = [...desktopRestoreIds];
      desktopRestoreIds = null;
      for (const id of toRestore) {
        if (windows.has(id)) {
          restoreWindow(id);
        }
      }
    }
  }

  function closeAll() {
    for (const id of Array.from(windows.keys())) {
      closeWindow(id);
    }
  }

  // Re-clamp windows on viewport resize / orientationchange
  const onResize = () => {
    hideSnapFlyout(true);
    const wa = getWorkArea();
    for (const win of windows.values()) {
      if (win.closing) continue;
      if (presentingWinId === win.id) {
        const stage = getPresentationRect();
        win.snapped = null;
        win.el.classList.remove('is-snapped');
        if (stage.isMobileMax) {
          win.maximized = true;
          win.el.classList.add('is-maximized');
        } else {
          win.maximized = false;
          win.el.classList.remove('is-maximized');
        }
        updateMaximizeButton(win);
        applyRect(win, stage.rect, false);
      } else if (win.maximized) {
        applyRect(win, { left: 0, top: 0, width: wa.width, height: wa.height }, false);
      } else if (win.snapped) {
        applyRect(win, {
          left: Math.round(win.snapped.rx * wa.width),
          top: Math.round(win.snapped.ry * wa.height),
          width: Math.round(win.snapped.rw * wa.width),
          height: Math.round(win.snapped.rh * wa.height),
        }, false);
      } else {
        applyRect(win, clampRect(win.rect, win.minW, win.minH), false);
      }
    }
  };
  let orientTimer = null;
  const onOrientationChange = () => {
    clearTimeout(orientTimer);
    orientTimer = setTimeout(onResize, 120);
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onOrientationChange);

  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.win-snap-flyout') && !e.target.closest('.win-ctrl-max')) {
      hideSnapFlyout(true);
    }
  });

  return {
    openWindow,
    focusWindow,
    minimizeWindow,
    restoreWindow,
    maximizeWindow,
    toggleMaximize,
    snapWindowToZone,
    closeWindow,
    setWindowTitle,
    getWindowsByApp,
    getAllWindows,
    toggleAppTaskbar,
    toggleShowDesktop,
    closeAll,
    hideSnapFlyout,
    enterPresentation,
    exitPresentation,
    isPresenting,
    destroy: () => {
      if (presentingWinId) {
        exitPresentation(presentingWinId, { skipRestoreGeom: true });
      }
      clearTimeout(orientTimer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onOrientationChange);
      presentationScrim.remove();
      snapFlyout.remove();
    },
  };
}
