/* Windows 11 OS Boot & App Integration Entrypoint */
import { searchFiles, listDir, getRoots, createFile, resetVFS, VFS_EVENTS } from './vfs.js';
import { mountExplorer } from './app-explorer.js';
import { mountPythonIDE } from './app-python-ide.js';
import { createWindowManager } from './window-manager.js';
import {
  createOsShell,
  getExplorerIconSvg,
  getPythonIdeIconSvg,
} from './os-shell.js';

function boot() {
  const layerEl = document.getElementById('win-window-layer');
  const snapGhostEl = document.getElementById('win-snap-ghost');
  if (!layerEl) return;

  const appHandles = new Map();
  let shell = null;

  const windowManager = createWindowManager({
    layerEl,
    snapGhostEl,
    getTaskbarAnchor: (appId) => shell?.getTaskbarAnchor(appId) || null,
    onStateChange: (allWindows) => shell?.syncTaskbarWindows(allWindows),
    onMinimizeEffect: (appId) => shell?.triggerTaskbarBounce(appId, 'down'),
    onRestoreEffect: (appId) => shell?.triggerTaskbarBounce(appId, 'up'),
    onPresentationChange: (active) => shell?.setPresenting(active),
  });

  function notify(msg, type = 'info') {
    shell?.notify(msg, type);
  }

  function launchExplorerWindow(initialPath = '/桌面') {
    let winId = null;
    let mountedHandle = null;
    return windowManager.openWindow({
      appId: 'explorer',
      title: '文件资源管理器',
      iconSvg: getExplorerIconSvg(),
      width: 900,
      height: 580,
      minWidth: 560,
      minHeight: 380,
      onMount: (bodyEl, winApi) => {
        winId = winApi.id;
        mountedHandle = mountExplorer(bodyEl, {
          openPythonFile: (filePath) => openPythonFile(filePath),
          notify,
          setWindowTitle: (title) => winApi.setTitle(title),
          initialPath,
        });
        if (mountedHandle) {
          appHandles.set(winId, mountedHandle);
        }
      },
      onClose: () => {
        if (winId) appHandles.delete(winId);
        if (mountedHandle?.destroy) {
          try {
            mountedHandle.destroy();
          } catch {
            /* ignore */
          }
        }
      },
    });
  }

  function openExplorer(initialPath = '/桌面') {
    if (windowManager.isPresenting()) {
      windowManager.exitPresentation();
    }
    const existing = windowManager.getWindowsByApp('explorer');
    if (existing.length > 0) {
      const top = existing[0];
      const handle = appHandles.get(top.id);
      if (initialPath && handle && typeof handle.navigate === 'function') {
        handle.navigate(initialPath);
      }
      windowManager.focusWindow(top.id);
      return top;
    }
    return launchExplorerWindow(initialPath);
  }

  function openPythonFile(filePath = null) {
    const existing = windowManager.getWindowsByApp('python-ide');
    if (existing.length > 0) {
      const top = existing[0];
      windowManager.focusWindow(top.id);
      const handle = appHandles.get(top.id);
      if (filePath && handle && typeof handle.openFile === 'function') {
        handle.openFile(filePath);
      }
      return top;
    }

    let winId = null;
    let mountedHandle = null;
    return windowManager.openWindow({
      appId: 'python-ide',
      title: 'Python 编辑器',
      iconSvg: getPythonIdeIconSvg(),
      width: 940,
      height: 620,
      minWidth: 580,
      minHeight: 400,
      onMount: (bodyEl, winApi) => {
        winId = winApi.id;
        mountedHandle = mountPythonIDE(bodyEl, {
          notify,
          setWindowTitle: (title) => winApi.setTitle(title),
          openExplorer: (dirPath) => openExplorer(dirPath || '/文档/Python项目'),
          setPresentationMode: (active) =>
            active ? windowManager.enterPresentation(winId) : windowManager.exitPresentation(winId),
          isPresentationMode: () => windowManager.isPresenting(),
          initialFilePath: filePath || undefined,
        });
        if (mountedHandle) {
          appHandles.set(winId, mountedHandle);
        }
      },
      onClose: () => {
        if (winId) appHandles.delete(winId);
        if (mountedHandle?.destroy) {
          try {
            mountedHandle.destroy();
          } catch {
            /* ignore */
          }
        }
      },
    });
  }

  function handleLaunchApp(appId, options = {}) {
    if (appId === 'explorer') {
      launchExplorerWindow(options.initialPath || '/桌面');
    } else if (appId === 'python-ide') {
      openPythonFile(options.initialFilePath || null);
    }
  }

  function handleResetDemo() {
    windowManager.closeAll();
    try {
      resetVFS();
    } catch {
      /* ignore */
    }
    shell?.resetVisualPrefs();
    notify('演示环境已恢复至初始状态', 'success', 2800);
  }

  shell = createOsShell({
    vfs: { searchFiles, listDir, getRoots, createFile, resetVFS },
    windowManager,
    onLaunchApp: handleLaunchApp,
    onOpenPythonFile: (filePath) => openPythonFile(filePath),
    onResetDemo: handleResetDemo,
  });

  // Live sync Start Menu recommended / search views when VFS changes
  window.addEventListener(VFS_EVENTS, () => {
    shell?.refreshRecommended();
  });

  // Clean subtle arrival hint without obstructing the iconic Bloom desktop
  setTimeout(() => {
    notify('已就绪 · 双击桌面图标打开文件管理器或 Python 编辑器', 'info', 4200);
  }, 550);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
