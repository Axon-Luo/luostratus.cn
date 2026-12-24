(function () {
  var theme = 'dark';
  try {
    var mode = localStorage.getItem('pref-theme');
    if (mode === 'light' || mode === 'dark') theme = mode;
    else if (mode === 'auto') theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch (e) { /* 默认跟随站点：未设置时为深色 */ }
  document.documentElement.dataset.theme = theme;
})();
