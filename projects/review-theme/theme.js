/* 学习页亮暗主题桥：每个功能页使用自己的 localStorage 键，独立于站点主题 */
(function () {
  'use strict';
  var KEY = window.__STUDY_THEME_KEY || 'study-theme';
  var root = document.documentElement;
  var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var button = null;

  function storedMode() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function systemDark() { return !!(media && media.matches); }
  function resolvedTheme() {
    var mode = storedMode();
    if (mode === 'light' || mode === 'dark') return mode;
    if (mode === 'auto') return systemDark() ? 'dark' : 'light';
    return 'light';
  }
  function updateButton(theme) {
    if (!button) return;
    var nextLabel = theme === 'dark' ? '切换到明亮模式' : '切换到黑暗模式';
    var icon = button.querySelector('.theme-ico');
    var text = button.querySelector('.theme-txt');
    if (icon) icon.textContent = theme === 'dark' ? '☀' : '☾';
    if (text) text.textContent = theme === 'dark' ? '明亮' : '黑暗';
    button.setAttribute('aria-label', nextLabel);
    button.title = nextLabel;
  }
  function apply(theme) {
    root.dataset.theme = theme;
    updateButton(theme);
  }
  function toggle() {
    var next = resolvedTheme() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, next); } catch (e) { /* 离线文件可能禁用存储，仍切换当前页 */ }
    apply(next);
  }
  function createButton(className) {
    var node = document.createElement('button');
    node.type = 'button';
    node.className = className;
    var icon = document.createElement('span');
    icon.className = 'theme-ico';
    icon.setAttribute('aria-hidden', 'true');
    var text = document.createElement('span');
    text.className = 'theme-txt';
    node.appendChild(icon);
    node.appendChild(text);
    node.addEventListener('click', toggle);
    return node;
  }
  function ensureButton() {
    var header = document.querySelector('.site-header .header-inner') || document.querySelector('.header-inner');
    if (header) {
      button = header.querySelector('.site-theme-switch');
      if (!button) {
        button = createButton('site-theme-switch');
        header.appendChild(button);
      }
      header.classList.add('has-theme-switch');
      return;
    }
    var strip = document.querySelector('.site-back-strip');
    if (strip) {
      button = strip.querySelector('.site-theme-switch');
      if (!button) {
        button = createButton('site-theme-switch');
        strip.appendChild(button);
      }
      return;
    }
    button = document.getElementById('study-theme-toggle');
    if (!button) {
      button = createButton('site-theme-toggle');
      button.id = 'study-theme-toggle';
      document.body.appendChild(button);
    }
  }
  function sync() { apply(resolvedTheme()); }

  ensureButton();
  apply(resolvedTheme());

  window.addEventListener('storage', function (event) {
    if (event.key === KEY || event.key === null) sync();
  });
  window.addEventListener('focus', sync);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) sync();
  });
  if (media) {
    if (media.addEventListener) media.addEventListener('change', function () {
      if (storedMode() === 'auto') sync();
    });
    else if (media.addListener) media.addListener(function () {
      if (storedMode() === 'auto') sync();
    });
  }
})();
