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

  const INSTALLED_KEY = 'nexgrade_installed';
  const SNOOZE_KEY = 'nexgrade_install_snoozed';
  const SEEN_KEY = 'nexgrade_install_seen';
  const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;
  const SHOW_AFTER_MS = 2000;

  // If storage is blocked, the popup may return on the next page
  function remember(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (e) { /* storage blocked */ }
  }

  // Never after an install, not for 14 days after "Not now", and only once per visit
  function shouldStayHidden() {
    try {
      return localStorage.getItem(INSTALLED_KEY) !== null
        || Date.now() - Number(localStorage.getItem(SNOOZE_KEY)) < SNOOZE_MS
        || sessionStorage.getItem(SEEN_KEY) !== null;
    } catch (e) {
      return false;
    }
  }

  // On Android the app shares this storage with the browser, so opening it is enough
  if (document.documentElement.classList.contains('is-app')) {
    remember(INSTALLED_KEY, '1');
    return;
  }
  if (!window.matchMedia('(max-width: 1099.98px) and (pointer: coarse)').matches) return;

  let popup = null;
  let showTimer = null;

  function hidePopup() {
    clearTimeout(showTimer);
    if (popup) popup.remove();
    popup = null;
  }

  function markInstalled() {
    remember(INSTALLED_KEY, '1');
    hidePopup();
  }

  function schedulePopup(text, buttons, onClose, onInstall) {
    if (shouldStayHidden()) return;
    hidePopup();
    showTimer = setTimeout(function () {
      if (shouldStayHidden()) return;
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
      try {
        sessionStorage.setItem(SEEN_KEY, '1');
      } catch (e) { /* storage blocked */ }
      popup.querySelector('[data-close]').addEventListener('click', onClose);
      if (onInstall) popup.querySelector('[data-install]').addEventListener('click', onInstall);
    }, SHOW_AFTER_MS);
  }

  function snooze() {
    remember(SNOOZE_KEY, Date.now());
    hidePopup();
  }

  // Chrome on Android can say whether the app is installed (uses "related_applications"
  // in the manifest)
  if (navigator.getInstalledRelatedApps) {
    navigator.getInstalledRelatedApps().then(function (apps) {
      if (apps.length > 0) markInstalled();
    }).catch(function () { /* not available here */ });
  }

  // Chrome and other Android browsers offer an install prompt that a button can open
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault(); // Also stops Chrome from showing a banner of its own
    schedulePopup(
      'Open it from your home screen, even without internet.',
      `<button type="button" class="button" data-close>Not now</button>
       <button type="button" class="button button-primary" data-install>Install</button>`,
      snooze,
      async function () {
        hidePopup();
        event.prompt();
        const choice = await event.userChoice;
        // Installing takes a while, so don't wait for "appinstalled" to remember it
        if (choice.outcome === 'accepted') markInstalled();
        else snooze();
      }
    );
  });
  window.addEventListener('appinstalled', markInstalled);

  // iPhone and iPad have no install prompt, only the Share menu. iPads report as Macs.
  // They can't tell the site about an install, so "Got it" hides the popup for good.
  // Browsers inside other apps, such as Instagram's, leave out "Safari/" and can't install.
  const agent = navigator.userAgent;
  const isApple = /iPhone|iPad|iPod/.test(agent)
    || (agent.includes('Macintosh') && navigator.maxTouchPoints > 1);
  if (isApple && agent.includes('Safari/')) {
    schedulePopup(
      `Tap <i class="bi bi-box-arrow-up" aria-hidden="true"></i> <strong>Share</strong>, then
       <strong>Add to Home Screen</strong>. It works without internet too.`,
      '<button type="button" class="button" data-close>Got it</button>',
      markInstalled
    );
  }
})();
