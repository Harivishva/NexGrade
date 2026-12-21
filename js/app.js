/**
 * NexGrade - Installable app: offline support and the "Install NexGrade" popup.
 * The popup only appears on phones and tablets that can install the site.
 */
(function () {
  'use strict';

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {
        // Private browsing or an unsupported address: the site still works online.
      });
    });
  }

  const SNOOZE_KEY = 'nexgrade_install_snoozed';
  const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;
  const SHOW_AFTER_MS = 2000;

  const isInstalled = document.documentElement.classList.contains('is-app');
  const isMobile = window.matchMedia('(max-width: 1099.98px) and (pointer: coarse)').matches;
  if (isInstalled || !isMobile) return;

  let popup = null;
  let showTimer = null;

  function isSnoozed() {
    try {
      return Date.now() - Number(localStorage.getItem(SNOOZE_KEY)) < SNOOZE_MS;
    } catch (e) {
      return false;
    }
  }

  function snooze() {
    try {
      localStorage.setItem(SNOOZE_KEY, Date.now());
    } catch (e) {
      // Storage is blocked: the popup returns on the next page.
    }
  }

  function hidePopup() {
    clearTimeout(showTimer);
    if (popup) popup.remove();
    popup = null;
  }

  function schedulePopup(text, buttons, onInstall) {
    hidePopup();
    if (isSnoozed()) return;
    showTimer = setTimeout(function () {
      popup = document.createElement('aside');
      popup.className = 'panel install-popup';
      popup.setAttribute('role', 'dialog');
      popup.setAttribute('aria-labelledby', 'install-title');
      popup.innerHTML = `
        <img src="assets/icon-192.png" alt="" width="52" height="52">
        <div>
          <h2 id="install-title">Install the NexGrade app</h2>
          <p>${text}</p>
        </div>
        <div class="install-actions">${buttons}</div>`;
      document.body.append(popup);
      popup.querySelector('[data-close]').addEventListener('click', function () {
        snooze();
        hidePopup();
      });
      if (onInstall) popup.querySelector('[data-install]').addEventListener('click', onInstall);
    }, SHOW_AFTER_MS);
  }

  // Chrome and other Android browsers offer an install prompt that a button can open
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    schedulePopup(
      'Open it from your home screen, even without internet.',
      `<button type="button" class="button" data-close>Not now</button>
       <button type="button" class="button button-primary" data-install>Install</button>`,
      async function () {
        hidePopup();
        event.prompt();
        const choice = await event.userChoice;
        if (choice.outcome === 'dismissed') snooze();
      }
    );
  });
  window.addEventListener('appinstalled', hidePopup);

  // iPhone and iPad have no install prompt, only the Share menu. iPads report as Macs.
  // Browsers inside other apps, such as Instagram's, leave out "Safari/" and can't install.
  const agent = navigator.userAgent;
  const isApple = /iPhone|iPad|iPod/.test(agent)
    || (agent.includes('Macintosh') && navigator.maxTouchPoints > 1);
  if (isApple && agent.includes('Safari/')) {
    schedulePopup(
      `Tap <i class="bi bi-box-arrow-up" aria-hidden="true"></i> <strong>Share</strong>, then
       <strong>Add to Home Screen</strong>. It works without internet too.`,
      '<button type="button" class="button" data-close>Got it</button>'
    );
  }
})();
