// ==UserScript==
// @name         Chat by Default
// @namespace    chat-by-default
// @version      1.0.4
// @description  Opens chatgpt.com in Chat instead of Work, and closes the Google tools dialog.
// @match        https://chatgpt.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const TOGGLE = '[role="group"][aria-label="Composer mode"]';
  const TOGGLE_FALLBACK = '[role="group"]:has(> button[aria-pressed][class*="home-mode-toggle"])';
  const CONNECT_DIALOG =
    '[role="dialog"][data-state="open"]:has(form button[role="switch"]):has(img[src*="/images/ecosystem/apps/"]):has(a[href$="#settings/Connectors"])';
  const CHAT_LABEL = 'Chat';
  const MAX_CLICKS = 10;
  const CLICK_WINDOW_MS = 10000;

  let path = location.pathname;
  let group = null;
  let keepWork = false;
  let gaveUp = false;
  let clicks = [];
  const closedDialogs = new WeakSet();

  function findGroup(from) {
    if (from instanceof Element) {
      return from.closest(TOGGLE) || from.closest(TOGGLE_FALLBACK);
    }
    return from.querySelector(TOGGLE) || from.querySelector(TOGGLE_FALLBACK);
  }

  function chatButton(found) {
    const buttons = Array.from(found.querySelectorAll('button[aria-pressed]'));
    if (buttons.length !== 2) return null;
    return buttons.find((b) => b.textContent.trim() === CHAT_LABEL) || buttons[0] || null;
  }

  function check() {
    if (location.pathname !== path) {
      path = location.pathname;
      keepWork = false;
      gaveUp = false;
      clicks = [];
    }
    const found = path.includes('/c/') ? null : findGroup(document);
    const chat = found && chatButton(found);
    if (!found || !chat) return;
    if (found !== group) {
      group = found;
      keepWork = false;
    }
    if (chat.getAttribute('aria-pressed') === 'true' || keepWork || gaveUp || chat.disabled) return;

    const now = performance.now();
    clicks = clicks.filter((t) => now - t < CLICK_WINDOW_MS);
    if (clicks.length >= MAX_CLICKS) {
      gaveUp = true;
      return;
    }
    clicks.push(now);
    chat.click();
  }

  function closeConnectDialog() {
    const dialog = document.querySelector(CONNECT_DIALOG);
    const close = dialog && dialog.querySelector(':scope > button');
    if (!dialog || !close || closedDialogs.has(dialog)) return;
    closedDialogs.add(dialog);
    close.click();
  }

  function update() {
    closeConnectDialog();
    check();
  }

  // Real user clicks only (isTrusted): clicking Work yourself pins Work until page/new chat.
  document.addEventListener(
    'click',
    (event) => {
      if (!event.isTrusted || !(event.target instanceof Element)) return;
      const button = event.target.closest('button[aria-pressed]');
      const found = button && findGroup(button);
      const chat = found && chatButton(found);
      if (!button || !chat) return;
      keepWork = button !== chat;
    },
    true
  );

  new MutationObserver(update).observe(document, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['aria-pressed', 'disabled'],
  });
  update();
})();
