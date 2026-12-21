/**
 * NexGrade - Shared page behaviour: theme toggle and card tilt.
 */
(function () {
  'use strict';

  const root = document.documentElement;

  /* --- Dark / light theme. The saved theme is applied by the inline script in
         <head>, before first paint. --- */
  const themeButton = document.getElementById('theme-toggle-btn');

  function updateThemeButton() {
    const isLight = root.dataset.theme === 'light';
    const label = `Switch to ${isLight ? 'dark' : 'light'} mode`;
    themeButton.querySelector('i').className = `bi ${isLight ? 'bi-moon-stars-fill' : 'bi-sun-fill'}`;
    themeButton.title = label;
    themeButton.setAttribute('aria-label', label);
    // Colours the phone's status bar; matches --page in styles.css
    document.querySelector('meta[name="theme-color"]').content = isLight ? '#f5f4ff' : '#080a18';
  }

  updateThemeButton();
  themeButton.addEventListener('click', function () {
    const theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = theme;
    try {
      localStorage.setItem('nexgrade_theme', theme);
    } catch (e) {
      // Storage is blocked: the theme still applies to this page.
    }
    updateThemeButton();
    window.switch3DTheme(theme);
  });

  /* --- Card tilt, for mouse users who have not asked for reduced motion --- */
  if (window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
    document.querySelectorAll('.tool-card').forEach(function (card) {
      card.addEventListener('mousemove', function (event) {
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        card.style.transform = `perspective(1000px) rotateX(${y * -8}deg) rotateY(${x * 8}deg) translateY(-4px)`;
      });
      card.addEventListener('mouseleave', function () {
        card.style.transform = '';
      });
    });
  }
})();
