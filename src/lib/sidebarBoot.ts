/**
 * Runs in the page's first HTML (app/layout.tsx), before anything is painted: puts the sidebar back
 * the way it was, so a refresh doesn't show the default one first. Keys and limits: lib/sidebar.ts.
 */
export const SIDEBAR_BOOT_SCRIPT = `(function () {
  try {
    var root = document.documentElement;
    var width = parseInt(localStorage.getItem('zg-sidebar-width'), 10);
    if (width >= 208 && width <= 360) root.style.setProperty('--sidebar-width', width + 'px');
    if (localStorage.getItem('zg-sidebar-start') === '1') root.dataset.sidebar = 'collapsed';
  } catch (e) {}
})();`;
