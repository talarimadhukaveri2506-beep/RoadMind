/**
 * Toast notification manager for RoamMind.
 */

import { icon } from './icons.js';

export function showToast(message, type = 'info', duration = 3200) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }

  // Cap stack to 2 visible toasts to avoid cluttering the screen
  while (container.children.length >= 2) {
    container.firstElementChild.remove();
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  const ic = type === 'success' ? 'check' : type === 'error' ? 'alert' : 'sparkles';
  const iconColor =
    type === 'success'
      ? 'var(--color-success)'
      : type === 'error'
      ? 'var(--color-danger)'
      : type === 'warning'
      ? 'var(--color-warning)'
      : 'var(--rm-teal)';

  const iconSpan = document.createElement('span');
  iconSpan.style.cssText = `color:${iconColor};flex-shrink:0;margin-top:2px;`;
  iconSpan.innerHTML = icon(ic, 18);

  const msgSpan = document.createElement('span');
  msgSpan.style.flex = '1';
  msgSpan.textContent = message;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast-close-btn';
  closeBtn.setAttribute('aria-label', 'Dismiss');
  closeBtn.innerHTML = icon('close', 14);

  const dismiss = () => {
    if (!toast.isConnected) return;
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(16px)';
    toast.style.transition = 'all 200ms ease';
    setTimeout(() => toast.remove(), 220);
  };

  closeBtn.addEventListener('click', dismiss);

  toast.appendChild(iconSpan);
  toast.appendChild(msgSpan);
  toast.appendChild(closeBtn);
  container.appendChild(toast);

  setTimeout(dismiss, duration);
}
