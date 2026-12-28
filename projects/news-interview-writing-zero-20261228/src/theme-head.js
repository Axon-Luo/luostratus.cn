(function () {
  var KEY = 'study-theme:news-interview-writing';
  window.__STUDY_THEME_KEY = KEY;
  var theme = 'light';
  try {
    var mode = localStorage.getItem(KEY);
    if (mode === 'light' || mode === 'dark') theme = mode;
    else if (mode === 'auto') theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch (e) { /* 默认明亮，仅读取本功能自己的主题键 */ }
  document.documentElement.dataset.theme = theme;
})();
