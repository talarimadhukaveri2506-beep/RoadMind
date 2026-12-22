/**
 * Reusable interactive Reviews section for Hotel Details modal and Place Details modal.
 * Supports:
 * - Average rating, large stars, total count, and 5->1 star distribution bars
 * - Seeded + localStorage user reviews
 * - Sort (newest, highest, lowest, most helpful) & filter by star rating
 * - Helpful vote toggle (one vote per user)
 * - Show more pagination
 * - Add / Edit / Delete user reviews (auto name & avatar initial from logged-in user)
 */

import { icon, escapeHtml } from './icons.js';
import { t, formatDate } from '../i18n.js';
import { state } from '../state.js';
import { showToast } from './toast.js';
import {
  getAllReviews,
  getReviewSummary,
  hasVotedHelpful,
  toggleHelpful,
  addUserReview,
  updateUserReview,
  deleteUserReview
} from '../services/reviewService.js';

const PAGE_SIZE = 4;

function getInitials(name) {
  return (name || 'T')
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function renderStars(count) {
  const full = Math.round(Number(count) || 0);
  return '★'.repeat(Math.max(0, Math.min(5, full))) + '☆'.repeat(Math.max(0, 5 - full));
}

function todayIso() {
  const d = new Date();
  const yy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function mountReviewsSection(container, { type, id, label = '', onStatsChange = null }) {
  if (!container) return;

  let sortBy = 'newest'; // 'newest' | 'highest' | 'lowest' | 'helpful'
  let filterRating = 0; // 0 = all, 1..5 = specific star rating
  let visibleCount = PAGE_SIZE;
  let formOpen = false;
  let editingId = null;
  let draftRating = 5;
  let draftTitle = '';
  let draftText = '';
  let draftDate = todayIso();
  let confirmDeleteId = null;

  function getFilteredSortedReviews() {
    let list = getAllReviews(type, id, label);
    if (filterRating > 0) {
      list = list.filter((r) => Math.round(Number(r.rating) || 0) === filterRating);
    }
    const copy = [...list];
    if (sortBy === 'highest') {
      copy.sort((a, b) => b.rating - a.rating || (b.visitDate || '').localeCompare(a.visitDate || ''));
    } else if (sortBy === 'lowest') {
      copy.sort((a, b) => a.rating - b.rating || (b.visitDate || '').localeCompare(a.visitDate || ''));
    } else if (sortBy === 'helpful') {
      copy.sort((a, b) => (b.helpfulCount || 0) - (a.helpfulCount || 0) || (b.visitDate || '').localeCompare(a.visitDate || ''));
    } else {
      // newest first; user reviews from same day stay above seeded
      copy.sort((a, b) => {
        const cmp = (b.visitDate || b.createdAt || '').localeCompare(a.visitDate || a.createdAt || '');
        if (cmp !== 0) return cmp;
        return (b.isUser ? 1 : 0) - (a.isUser ? 1 : 0);
      });
    }
    return copy;
  }

  function resetForm() {
    editingId = null;
    draftRating = 5;
    draftTitle = '';
    draftText = '';
    draftDate = todayIso();
  }

  function render() {
    const user = state.user;
    const userId = user?.id || null;
    const userName = user?.fullName || user?.username || t('reviews.guestName');
    const summary = getReviewSummary(type, id, label);
    const allFiltered = getFilteredSortedReviews();
    const visibleReviews = allFiltered.slice(0, visibleCount);
    const remaining = allFiltered.length - visibleReviews.length;

    if (onStatsChange) onStatsChange(summary);

    const barsHtml = [5, 4, 3, 2, 1]
      .map((star) => {
        const cnt = summary.distribution[star] || 0;
        const pct = summary.count ? Math.round((cnt / summary.count) * 100) : 0;
        const active = filterRating === star;
        return `
          <button type="button" class="rv-dist-row ${active ? 'active' : ''}" data-rv-bar-filter="${star}" aria-label="${t('reviews.filterStars', { n: star })}">
            <span class="rv-dist-label">${star} ★</span>
            <span class="rv-dist-track">
              <span class="rv-dist-fill" style="width:${pct}%"></span>
            </span>
            <span class="rv-dist-count">${cnt}</span>
          </button>
        `;
      })
      .join('');

    const formHtml = formOpen
      ? `
        <form class="rv-form" id="rv-form" novalidate>
          <div class="rv-form-head">
            <div class="rv-form-author">
              <span class="review-avatar rv-avatar-user">${escapeHtml(getInitials(userName))}</span>
              <div>
                <div class="rv-form-title">${editingId ? t('reviews.editReviewTitle') : t('reviews.addReviewTitle')}</div>
                <div class="rv-form-sub">${t('reviews.postingAs', { name: escapeHtml(userName) })}</div>
              </div>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="rv-form-cancel">${t('common.cancel')}</button>
          </div>

          <div class="rv-form-row">
            <div class="form-group">
              <label class="form-label">${t('reviews.ratingLabel')}</label>
              <div class="rv-star-picker" id="rv-star-picker" role="radiogroup" aria-label="${t('reviews.ratingLabel')}">
                ${[1, 2, 3, 4, 5]
                  .map(
                    (n) => `
                  <button type="button" class="rv-star-btn ${n <= draftRating ? 'active' : ''}" data-rv-star="${n}" aria-label="${n} ★" aria-checked="${n === draftRating}">★</button>
                `
                  )
                  .join('')}
                <span class="rv-star-value" id="rv-star-value">${draftRating}/5</span>
              </div>
              <span class="form-error" id="err-rv-rating"></span>
            </div>

            <div class="form-group">
              <label class="form-label" for="rv-visit-date">${t('reviews.visitDateLabel')}</label>
              <input id="rv-visit-date" type="date" class="form-control" max="${todayIso()}" value="${escapeHtml(draftDate)}" />
              <span class="form-error" id="err-rv-date"></span>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="rv-title">${t('reviews.titleLabel')}</label>
            <input id="rv-title" type="text" class="form-control" maxlength="100" placeholder="${escapeHtml(t('reviews.titlePlaceholder'))}" value="${escapeHtml(draftTitle)}" />
            <span class="form-error" id="err-rv-title"></span>
          </div>

          <div class="form-group">
            <label class="form-label" for="rv-text">${t('reviews.textLabel')}</label>
            <textarea id="rv-text" class="form-control rv-textarea" rows="3" maxlength="600" placeholder="${escapeHtml(t(type === 'hotel' ? 'reviews.textPlaceholderHotel' : 'reviews.textPlaceholderPlace'))}">${escapeHtml(draftText)}</textarea>
            <span class="form-error" id="err-rv-text"></span>
          </div>

          <div class="rv-form-actions">
            <button type="submit" class="btn btn-page btn-sm">
              ${icon('check', 15)} ${editingId ? t('reviews.updateBtn') : t('reviews.submitBtn')}
            </button>
          </div>
        </form>
      `
      : '';

    container.innerHTML = `
      <div class="reviews-block">
        <div class="reviews-header-row">
          <div>
            <h4 style="font-size:1.05rem;margin-bottom:0.12rem;">${t('reviews.sectionTitle')}</h4>
            <p style="font-size:0.8rem;color:var(--text-muted);">${t('reviews.sectionSubtitle')}</p>
          </div>
          <button type="button" class="btn btn-page btn-sm" id="rv-toggle-form">
            ${icon('plus', 15)} ${t('reviews.addReviewBtn')}
          </button>
        </div>

        <!-- Summary + Distribution Bars -->
        <div class="rv-summary-card">
          <div class="rv-score-col">
            <div class="rv-big-score">${summary.average.toFixed(1)}</div>
            <div class="rv-big-stars" aria-label="${summary.average.toFixed(1)} out of 5">${renderStars(summary.average)}</div>
            <div class="rv-total-count">${t('reviews.totalCount', { count: summary.count })}</div>
          </div>
          <div class="rv-dist-col">
            ${barsHtml}
          </div>
        </div>

        ${formHtml}

        <!-- Filters & Sort -->
        <div class="rv-controls-row">
          <div class="rv-filter-chips" role="group" aria-label="${t('reviews.filterLabel')}">
            <button type="button" class="rv-chip ${filterRating === 0 ? 'active' : ''}" data-rv-filter="0">${t('reviews.filterAll')}</button>
            ${[5, 4, 3, 2, 1]
              .map(
                (s) => `
              <button type="button" class="rv-chip ${filterRating === s ? 'active' : ''}" data-rv-filter="${s}">${s} ★</button>
            `
              )
              .join('')}
          </div>
          <label class="rv-sort-wrap">
            <span class="sr-only">${t('reviews.sortLabel')}</span>
            <select class="form-control rv-sort-select" id="rv-sort-select" aria-label="${t('reviews.sortLabel')}">
              <option value="newest" ${sortBy === 'newest' ? 'selected' : ''}>${t('reviews.sortNewest')}</option>
              <option value="highest" ${sortBy === 'highest' ? 'selected' : ''}>${t('reviews.sortHighest')}</option>
              <option value="lowest" ${sortBy === 'lowest' ? 'selected' : ''}>${t('reviews.sortLowest')}</option>
              <option value="helpful" ${sortBy === 'helpful' ? 'selected' : ''}>${t('reviews.sortHelpful')}</option>
            </select>
          </label>
        </div>

        <!-- Reviews List -->
        ${
          visibleReviews.length === 0
            ? `<div class="rv-empty">${t('reviews.noMatch')}</div>`
            : `
          <div class="reviews-grid">
            ${visibleReviews
              .map((rev) => {
                const isOwn = Boolean(rev.isUser && userId && rev.userId === userId);
                const voted = hasVotedHelpful(rev.id, userId || 'guest_session');
                const metaParts = [];
                if (rev.country) metaParts.push(escapeHtml(rev.country));
                if (rev.visitDate) metaParts.push(`${t('reviews.visitedLabel')} ${escapeHtml(formatDate(rev.visitDate))}`);

                return `
                  <article class="review-card ${isOwn ? 'is-own' : ''}">
                    <div class="review-card-top">
                      <div class="review-avatar ${isOwn ? 'rv-avatar-user' : ''}">${escapeHtml(getInitials(rev.name))}</div>
                      <div style="flex:1;min-width:0;">
                        <div class="rv-author-line">
                          <span class="rv-author-name">${escapeHtml(rev.name)}</span>
                          ${isOwn ? `<span class="badge badge-page rv-own-badge">${t('reviews.yourReviewBadge')}</span>` : ''}
                        </div>
                        <div class="rv-meta-line">${metaParts.join(' • ')}</div>
                      </div>
                      <div class="review-stars" style="font-size:0.85rem;white-space:nowrap;">${renderStars(rev.rating)}</div>
                    </div>

                    ${rev.title ? `<div class="rv-card-title">${escapeHtml(rev.title)}</div>` : ''}
                    <p class="review-text">${escapeHtml(rev.text)}</p>

                    <div class="rv-card-footer">
                      <button type="button" class="rv-helpful-btn ${voted ? 'active' : ''}" data-rv-helpful="${escapeHtml(rev.id)}" data-rv-base="${Number(rev.baseHelpful) || 0}" aria-pressed="${voted}">
                        ${icon('thumbsUp', 13)}
                        <span>${t('reviews.helpfulBtn')}</span>
                        <span class="rv-helpful-count">${rev.helpfulCount || 0}</span>
                      </button>

                      ${
                        isOwn
                          ? confirmDeleteId === rev.id
                            ? `
                          <div class="rv-own-actions">
                            <span style="font-size:0.74rem;color:var(--color-danger);font-weight:600;">${t('reviews.confirmDelete')}</span>
                            <button type="button" class="btn btn-danger btn-sm rv-action-btn" data-rv-delete-yes="${escapeHtml(rev.id)}">${t('reviews.deleteBtn')}</button>
                            <button type="button" class="btn btn-ghost btn-sm rv-action-btn" data-rv-delete-no>${t('common.cancel')}</button>
                          </div>
                        `
                            : `
                          <div class="rv-own-actions">
                            <button type="button" class="rv-icon-action" data-rv-edit="${escapeHtml(rev.id)}" title="${t('reviews.editBtn')}" aria-label="${t('reviews.editBtn')}">
                              ${icon('edit', 13)} <span>${t('reviews.editBtn')}</span>
                            </button>
                            <button type="button" class="rv-icon-action is-danger" data-rv-delete="${escapeHtml(rev.id)}" title="${t('reviews.deleteBtn')}" aria-label="${t('reviews.deleteBtn')}">
                              ${icon('trash', 13)} <span>${t('reviews.deleteBtn')}</span>
                            </button>
                          </div>
                        `
                          : ''
                      }
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>
        `
        }

        ${
          remaining > 0 || (allFiltered.length > PAGE_SIZE && visibleCount > PAGE_SIZE)
            ? `
          <div class="rv-pagination-row">
            ${
              remaining > 0
                ? `<button type="button" class="btn btn-outline btn-sm" id="rv-show-more">${t('reviews.showMoreBtn', { count: Math.min(PAGE_SIZE, remaining) })}</button>`
                : `<button type="button" class="btn btn-ghost btn-sm" id="rv-show-less">${t('reviews.showLessBtn')}</button>`
            }
          </div>
        `
            : ''
        }
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    container.querySelector('#rv-toggle-form')?.addEventListener('click', () => {
      if (formOpen && !editingId) {
        formOpen = false;
      } else {
        resetForm();
        formOpen = true;
      }
      render();
      if (formOpen) container.querySelector('#rv-title')?.focus();
    });

    container.querySelector('#rv-form-cancel')?.addEventListener('click', () => {
      formOpen = false;
      resetForm();
      render();
    });

    // Distribution bar filter
    container.querySelectorAll('[data-rv-bar-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const star = Number(btn.getAttribute('data-rv-bar-filter'));
        filterRating = filterRating === star ? 0 : star;
        visibleCount = PAGE_SIZE;
        render();
      });
    });

    // Chip filter
    container.querySelectorAll('[data-rv-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filterRating = Number(btn.getAttribute('data-rv-filter')) || 0;
        visibleCount = PAGE_SIZE;
        render();
      });
    });

    // Sort select
    container.querySelector('#rv-sort-select')?.addEventListener('change', (e) => {
      sortBy = e.target.value;
      visibleCount = PAGE_SIZE;
      render();
    });

    // Star selector in form
    const picker = container.querySelector('#rv-star-picker');
    if (picker) {
      const paintStars = (val) => {
        picker.querySelectorAll('[data-rv-star]').forEach((b) => {
          b.classList.toggle('active', Number(b.getAttribute('data-rv-star')) <= val);
        });
        const lbl = container.querySelector('#rv-star-value');
        if (lbl) lbl.textContent = `${val}/5`;
      };
      picker.querySelectorAll('[data-rv-star]').forEach((btn) => {
        const starVal = Number(btn.getAttribute('data-rv-star'));
        btn.addEventListener('mouseenter', () => paintStars(starVal));
        btn.addEventListener('click', () => {
          draftRating = starVal;
          paintStars(draftRating);
          btn.setAttribute('aria-checked', 'true');
        });
      });
      picker.addEventListener('mouseleave', () => paintStars(draftRating));
    }

    // Keep draft values synced if user re-renders accidentally
    container.querySelector('#rv-title')?.addEventListener('input', (e) => {
      draftTitle = e.target.value;
    });
    container.querySelector('#rv-text')?.addEventListener('input', (e) => {
      draftText = e.target.value;
    });
    container.querySelector('#rv-visit-date')?.addEventListener('change', (e) => {
      draftDate = e.target.value;
    });

    // Submit review (add or edit)
    container.querySelector('#rv-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      container.querySelectorAll('#rv-form .form-error').forEach((el) => (el.textContent = ''));

      const titleVal = (container.querySelector('#rv-title')?.value || '').trim();
      const textVal = (container.querySelector('#rv-text')?.value || '').trim();
      const dateVal = (container.querySelector('#rv-visit-date')?.value || '').trim();

      let valid = true;
      if (draftRating < 1 || draftRating > 5) {
        container.querySelector('#err-rv-rating').textContent = t('reviews.errRating');
        valid = false;
      }
      if (titleVal.length < 3) {
        container.querySelector('#err-rv-title').textContent = t('reviews.errTitle');
        valid = false;
      }
      if (textVal.length < 10) {
        container.querySelector('#err-rv-text').textContent = t('reviews.errText');
        valid = false;
      }
      if (!dateVal) {
        container.querySelector('#err-rv-date').textContent = t('reviews.errDate');
        valid = false;
      }
      if (!valid) return;

      const user = state.user;
      if (editingId) {
        const res = updateUserReview({
          type,
          id,
          label,
          reviewId: editingId,
          userId: user?.id,
          rating: draftRating,
          title: titleVal,
          text: textVal,
          visitDate: dateVal
        });
        if (res) showToast(t('reviews.toastUpdated'), 'success');
      } else {
        addUserReview({
          type,
          id,
          label,
          user,
          rating: draftRating,
          title: titleVal,
          text: textVal,
          visitDate: dateVal
        });
        showToast(t('reviews.toastAdded'), 'success');
      }

      formOpen = false;
      resetForm();
      render();
    });

    // Helpful vote toggle (one vote per user)
    container.querySelectorAll('[data-rv-helpful]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const reviewId = btn.getAttribute('data-rv-helpful');
        const baseHelpful = Number(btn.getAttribute('data-rv-base')) || 0;
        const userId = state.user?.id || 'guest_session';
        toggleHelpful(reviewId, userId, baseHelpful);
        render();
      });
    });

    // Edit own review
    container.querySelectorAll('[data-rv-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.getAttribute('data-rv-edit');
        const rev = getAllReviews(type, id, label).find((r) => r.id === rid);
        if (!rev || rev.userId !== state.user?.id) return;
        editingId = rev.id;
        draftRating = rev.rating;
        draftTitle = rev.title || '';
        draftText = rev.text || '';
        draftDate = rev.visitDate || todayIso();
        confirmDeleteId = null;
        formOpen = true;
        render();
        container.querySelector('#rv-title')?.focus();
      });
    });

    // Delete own review (inline confirm)
    container.querySelectorAll('[data-rv-delete]').forEach((btn) => {
      btn.addEventListener('click', () => {
        confirmDeleteId = btn.getAttribute('data-rv-delete');
        render();
      });
    });
    container.querySelector('[data-rv-delete-no]')?.addEventListener('click', () => {
      confirmDeleteId = null;
      render();
    });
    container.querySelectorAll('[data-rv-delete-yes]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.getAttribute('data-rv-delete-yes');
        const res = deleteUserReview({
          type,
          id,
          label,
          reviewId: rid,
          userId: state.user?.id
        });
        confirmDeleteId = null;
        if (editingId === rid) {
          formOpen = false;
          resetForm();
        }
        if (res) showToast(t('reviews.toastDeleted'), 'success');
        render();
      });
    });

    // Pagination
    container.querySelector('#rv-show-more')?.addEventListener('click', () => {
      visibleCount += PAGE_SIZE;
      render();
    });
    container.querySelector('#rv-show-less')?.addEventListener('click', () => {
      visibleCount = PAGE_SIZE;
      render();
    });
  }

  render();
}
