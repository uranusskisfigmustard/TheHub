// Keyboard behavior only. Owners keep their own busy, cancel, preview and commit policies.
(() => {
  'use strict';
  let active;
  const focusable = 'a[href], button, input, select, textarea, summary, [tabindex]';

  function onKey(event) {
    if (!active || event.defaultPrevented || event.isComposing) return;
    const { dialog, cancel } = active;
    if (event.key === 'Escape') {
      event.preventDefault();
      cancel.click(); // Disabled controls stay disabled, including during submission.
      return;
    }
    if (event.key !== 'Tab') return;
    const stops = [...dialog.querySelectorAll(focusable)].filter(
      (el) =>
        el.tabIndex >= 0 &&
        !el.matches(':disabled') &&
        !el.closest('[inert]') &&
        el.getClientRects().length &&
        getComputedStyle(el).visibility !== 'hidden',
    );
    const index = stops.indexOf(document.activeElement);
    if (index < 0 || (event.shiftKey ? index === 0 : index === stops.length - 1)) {
      event.preventDefault();
      (stops[event.shiftKey ? stops.length - 1 : 0] || dialog).focus();
    }
  }

  function open(root, cancel) {
    const dialog = root.querySelector('[role="dialog"]') || root;
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    if (!dialog.hasAttribute('aria-label') && !dialog.hasAttribute('aria-labelledby')) {
      const title = dialog.querySelector('h2');
      if (!title.id) title.id = root.id + 'Heading';
      dialog.setAttribute('aria-labelledby', title.id);
    }
    if (cancel.textContent.trim() === '×' && !cancel.hasAttribute('aria-label'))
      cancel.setAttribute('aria-label', 'Close');
    active = { root, dialog, cancel, trigger: document.activeElement };
    document.addEventListener('keydown', onKey);
    // Start at the title, never a transaction button. Reopening starts at the top.
    dialog.tabIndex = -1;
    dialog.scrollTop = 0;
    const shell = dialog.querySelector('.mhead')?.parentElement;
    if (shell) shell.scrollTop = 0;
    dialog.focus({ preventScroll: true });
  }

  function close(root) {
    if (active?.root !== root) return;
    const { trigger } = active;
    active = null;
    document.removeEventListener('keydown', onKey);
    if (trigger?.isConnected && trigger.getClientRects().length) trigger.focus();
  }

  window.HubDialog = Object.freeze({ open, close });
})();
