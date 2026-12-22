/**
 * Animated "AI Agents at Work" Screen.
 * Displays the node-pulsing RoamMind logo and sequentially updates all 5 agents
 * with status messages and green checkmarks before launching the Trip Dashboard.
 */

import { renderLogo } from '../components/logo.js';
import { icon } from '../components/icons.js';
import { t, pickLocalized } from '../i18n.js';
import { placesService } from '../services/placesService.js';
import { orchestrateTripPlan } from '../agents/orchestrator.js';

export async function renderAgentsScreen(container, query, { onComplete }) {
  const fromObj = placesService.getOriginById(query.fromCity);
  const toObj = placesService.getDestinationById(query.toCity);
  const routeLabel = `${pickLocalized(fromObj)} → ${pickLocalized(toObj)}`;

  const agents = [
    { key: 'flight', iconName: 'plane', title: t('agents.flightName'), working: t('agents.flightWorking') },
    {
      key: 'hotel',
      iconName: 'hotel',
      title: t('agents.hotelName'),
      working: t('agents.hotelWorking', { style: t(`styles.${query.travelStyle}`) })
    },
    { key: 'places', iconName: 'mapPin', title: t('agents.placesName'), working: t('agents.placesWorking') },
    { key: 'itinerary', iconName: 'calendar', title: t('agents.itineraryName'), working: t('agents.itineraryWorking', { days: '...' }) },
    { key: 'budget', iconName: 'wallet', title: t('agents.budgetName'), working: t('agents.budgetWorking') }
  ];

  container.innerHTML = `
    <section class="agents-stage">
      <div class="card agents-panel">
        <div style="display:flex;justify-content:center;margin-bottom:1rem;">
          ${renderLogo({ size: 64, withWordmark: true, variant: 'auto', animated: true })}
        </div>
        <h1 style="font-size:1.55rem;">${t('agents.title')}</h1>
        <p style="color:var(--text-muted);margin-top:0.35rem;">${t('agents.subtitle', { route: routeLabel })}</p>

        <div class="agent-steps-list">
          ${agents
            .map(
              (ag) => `
            <div class="agent-step-row" id="agent-row-${ag.key}">
              <div class="agent-step-icon" id="agent-icon-${ag.key}">
                ${icon(ag.iconName, 18)}
              </div>
              <div style="flex:1;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                  <strong style="font-size:0.96rem;">${ag.title}</strong>
                  <span class="badge badge-muted" id="agent-badge-${ag.key}">${t('agents.statusWaiting')}</span>
                </div>
                <p style="font-size:0.84rem;color:var(--text-secondary);margin-top:0.2rem;" id="agent-msg-${ag.key}">
                  ${t('agents.waitingDesc')}
                </p>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    </section>
  `;

  const trip = await orchestrateTripPlan(query, ({ step, status, args }) => {
    const row = container.querySelector(`#agent-row-${step}`);
    const iconBox = container.querySelector(`#agent-icon-${step}`);
    const badge = container.querySelector(`#agent-badge-${step}`);
    const msg = container.querySelector(`#agent-msg-${step}`);
    if (!row) return;

    if (status === 'running') {
      row.classList.add('running');
      badge.className = 'badge badge-orange';
      badge.textContent = '...';
      const ag = agents.find((a) => a.key === step);
      msg.textContent = ag ? ag.working : '';
    } else if (status === 'done') {
      row.classList.remove('running');
      row.classList.add('done');
      iconBox.innerHTML = icon('check', 18);
      badge.className = 'badge badge-success';
      badge.textContent = t('agents.statusDone');
      msg.textContent = t(`agents.${step}Done`, args || {});
    }
  });

  onComplete(trip);
}
