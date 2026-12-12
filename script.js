'use strict';

// Copy the email address, with a fallback that selects it when the clipboard is unavailable.
const status = document.querySelector('.copy-status');
let clearStatus;

document.querySelectorAll('[data-copy]').forEach((button) => {
  button.addEventListener('click', async () => {
    clearTimeout(clearStatus);
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      status.textContent = 'Email address copied.';
    } catch {
      const link = button.previousElementSibling;
      const range = document.createRange();
      range.selectNodeContents(link);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Press Ctrl+C (or ⌘C) to copy.';
    }
    clearStatus = setTimeout(() => { status.textContent = ''; }, 4000);
  });
});

document.querySelector('#year').textContent = new Date().getFullYear();

// Light/dark toggle. Without a saved choice, the page follows the visitor's system setting.
const root = document.documentElement;
const toggle = document.querySelector('.theme-toggle');
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
const themeColor = document.querySelector('meta[name="theme-color"]');

function currentTheme() {
  return root.dataset.theme || (systemDark.matches ? 'dark' : 'light');
}

function syncThemeUi() {
  const dark = currentTheme() === 'dark';
  toggle.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  themeColor.setAttribute('content', dark ? '#131614' : '#fbfbf8');
}

toggle.addEventListener('click', () => {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch {}
  syncThemeUi();
});

systemDark.addEventListener('change', syncThemeUi);
syncThemeUi();
