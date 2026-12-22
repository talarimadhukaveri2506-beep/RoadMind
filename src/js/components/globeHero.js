/**
 * Interactive 3D Earth Globe Hero Component for RoamMind Home Page.
 * - Lazy-initializes Three.js WebGL when hero enters viewport
 * - Pauses rendering when off-screen or tab is hidden
 * - Caps device pixel ratio at 2
 * - Styled dark procedural globe fallback if Earth texture fails to load
 * - Full interactive 2D Canvas fallback if WebGL or Three.js is unavailable
 * - Glowing pins for all destinations with hover tooltip (image, city, starting price)
 * - Clicking a pin sets the trip planner "To" city
 * - Animated glowing flight arcs + small 3D aeroplane + starfield
 * - "Surprise Me" button spins globe to a random destination
 * - Personalized headline typewriter cycling localized destination names
 */

import { t, pickLocalized, formatINR } from '../i18n.js';
import { getFlightsForRoute } from '../../data/flightsData.js';
import { escapeHtml, icon } from './icons.js';

const THREE_CDN_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
const JSDELIVR_PLANETS_BASE =
  'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r150/examples/textures/planets';

const EARTH_COLOR_URLS = [
  `${JSDELIVR_PLANETS_BASE}/earth_atmos_2048.jpg`,
  'https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg',
  'https://raw.githubusercontent.com/mrdoob/three.js/r150/examples/textures/planets/earth_atmos_2048.jpg'
];
const EARTH_NORMAL_URL = `${JSDELIVR_PLANETS_BASE}/earth_normal_2048.jpg`;
const EARTH_SPECULAR_URL = `${JSDELIVR_PLANETS_BASE}/earth_specular_2048.jpg`;
const EARTH_CLOUDS_URL = `${JSDELIVR_PLANETS_BASE}/earth_clouds_1024.png`;
const EARTH_NIGHT_URLS = [
  'https://unpkg.com/three-globe/example/img/earth-night.jpg',
  `${JSDELIVR_PLANETS_BASE}/earth_lights_2048.png`
];

const BRAND_TEAL = 0x14b8a6;
const BRAND_ORANGE = 0xf97316;

const ORIGIN_COORDS = {
  hyderabad: { lat: 17.385, lon: 78.4867 },
  delhi: { lat: 28.6139, lon: 77.209 },
  mumbai: { lat: 19.076, lon: 72.8777 },
  bengaluru: { lat: 12.9716, lon: 77.5946 },
  chennai: { lat: 13.0827, lon: 80.2707 },
  kolkata: { lat: 22.5726, lon: 88.3639 }
};

function isInternational(dest) {
  return dest?.region === 'international';
}

function getFromCoords(getFromCity, destinations) {
  const fromId = typeof getFromCity === 'function' ? getFromCity() : 'hyderabad';
  if (fromId && ORIGIN_COORDS[fromId]) return ORIGIN_COORDS[fromId];
  const fromDest = destinations.find((d) => d.id === fromId);
  if (fromDest?.coords) return fromDest.coords;
  return ORIGIN_COORDS.hyderabad;
}

function loadTextureFromUrls(loader, urls, label) {
  return new Promise((resolve) => {
    const attempt = (idx) => {
      if (idx >= urls.length) {
        resolve(null);
        return;
      }
      const url = urls[idx];
      loader.load(
        url,
        (texture) => {
          console.info(`[RoamMind Earth] Loaded ${label}: ${url}`);
          resolve({ texture, url });
        },
        undefined,
        () => attempt(idx + 1)
      );
    };
    attempt(0);
  });
}

function computeNeuralEdges(destinations, maxNeighbors = 2, maxEdges = 28) {
  const unitPts = destinations.map((d) => latLonToVec3(d.coords.lat, d.coords.lon, 1));
  const edgeKeys = new Set();
  const edges = [];

  for (let i = 0; i < destinations.length; i++) {
    const dists = [];
    for (let j = 0; j < destinations.length; j++) {
      if (i === j) continue;
      const dx = unitPts[i].x - unitPts[j].x;
      const dy = unitPts[i].y - unitPts[j].y;
      const dz = unitPts[i].z - unitPts[j].z;
      dists.push({ j, d2: dx * dx + dy * dy + dz * dz });
    }
    dists.sort((a, b) => a.d2 - b.d2);

    let added = 0;
    for (const item of dists) {
      if (added >= maxNeighbors || edges.length >= maxEdges) break;
      const a = Math.min(i, item.j);
      const b = Math.max(i, item.j);
      const key = `${a}-${b}`;
      if (!edgeKeys.has(key)) {
        edgeKeys.add(key);
        edges.push([destinations[a], destinations[b]]);
        added += 1;
      }
    }
  }
  return edges;
}

// Simplified continent polygons (lon, lat) for the stylized dark procedural globe fallback
const STYLIZED_CONTINENTS = [
  // North America
  [[-168, 70], [-140, 72], [-100, 72], [-78, 62], [-56, 52], [-66, 44], [-80, 26], [-96, 20], [-84, 9], [-92, 14], [-110, 24], [-125, 48], [-150, 60]],
  // South America
  [[-80, 9], [-62, 10], [-36, -6], [-40, -22], [-56, -38], [-68, -55], [-74, -44], [-72, -18], [-81, -4]],
  // Europe
  [[-10, 36], [4, 44], [14, 40], [26, 40], [42, 48], [60, 66], [30, 71], [8, 60], [-8, 52], [-10, 42]],
  // Africa
  [[-16, 14], [-12, 30], [10, 36], [32, 31], [44, 12], [50, 2], [40, -14], [32, -28], [20, -35], [14, -22], [8, 4], [-4, 5]],
  // Asia
  [[28, 40], [44, 40], [50, 14], [60, 22], [68, 24], [72, 18], [76, 8], [80, 14], [88, 22], [96, 16], [104, 2], [108, 12], [116, 22], [126, 36], [140, 46], [160, 64], [120, 72], [72, 72], [48, 62], [38, 48]],
  // Australia
  [[114, -22], [128, -14], [142, -12], [154, -26], [148, -38], [132, -34], [115, -34]],
  // Greenland
  [[-46, 60], [-20, 70], [-22, 82], [-56, 80], [-60, 68]]
];

// Detailed India silhouette for extra visual clarity on the fallback globe
const INDIA_OUTLINE = [
  [68.2, 23.6], [70.2, 28.0], [74.4, 32.5], [76.0, 35.4], [79.5, 34.0],
  [82.5, 29.0], [86.0, 27.2], [89.0, 27.4], [92.5, 27.8], [96.5, 28.0],
  [94.8, 23.0], [92.0, 22.0], [88.8, 21.8], [85.0, 19.6], [80.4, 15.8],
  [80.2, 13.0], [77.6, 8.1], [75.8, 11.2], [73.8, 15.5], [72.7, 19.2],
  [71.5, 21.0], [69.0, 22.2]
];

function computeStartingPrice(destId, origins, getFromCity) {
  let fromId = typeof getFromCity === 'function' ? getFromCity() : 'hyderabad';
  if (!fromId || fromId === destId) {
    const alt = origins.find((o) => o.id !== destId);
    fromId = alt ? alt.id : 'hyderabad';
  }
  const flights = getFlightsForRoute(fromId, destId);
  if (!flights.length) return 4500;
  return Math.min(...flights.map((f) => f.pricePerPerson));
}

function latLonToVec3(lat, lon, radius) {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lon + 180) * Math.PI) / 180;
  return {
    x: -radius * Math.sin(phi) * Math.cos(theta),
    y: radius * Math.cos(phi),
    z: radius * Math.sin(phi) * Math.sin(theta)
  };
}

function getTargetRotation(lat, lon) {
  const v = latLonToVec3(lat, lon, 1);
  const rotY = Math.atan2(-v.x, v.z);
  const horiz = Math.sqrt(v.x * v.x + v.z * v.z);
  const rotX = Math.max(-0.85, Math.min(0.85, Math.atan2(v.y, horiz)));
  return { rotX, rotY };
}

function shortestAngleDelta(from, to) {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function hasWebGLSupport() {
  try {
    const testCanvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (testCanvas.getContext('webgl2') || testCanvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

/**
 * Generates a stylized dark deep-space navy + cyan procedural Earth CanvasTexture
 * so the globe looks sharp even if external Earth textures fail to load.
 */
function createStylizedEarthCanvas(width = 1024, height = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Deep ocean gradient
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#040C1E');
  grad.addColorStop(0.5, '#071734');
  grad.addColorStop(1, '#030816');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle lat/lon graticule lines
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.12)';
  ctx.lineWidth = 1;
  for (let lat = -60; lat <= 60; lat += 30) {
    const y = ((90 - lat) / 180) * height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  for (let lon = -180; lon <= 180; lon += 30) {
    const x = ((lon + 180) / 360) * width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  const project = (lon, lat) => [
    ((lon + 180) / 360) * width,
    ((90 - lat) / 180) * height
  ];

  // Continents
  STYLIZED_CONTINENTS.forEach((poly) => {
    ctx.beginPath();
    poly.forEach(([lon, lat], i) => {
      const [px, py] = project(lon, lat);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = '#0D2547';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  // Subtle glowing dot texture on continents
  ctx.fillStyle = 'rgba(103, 232, 249, 0.18)';
  for (let y = 16; y < height - 16; y += 12) {
    for (let x = 8; x < width; x += 12) {
      const pixel = ctx.getImageData(x, y, 1, 1).data;
      if (pixel[2] > 58 && pixel[0] > 9) {
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }
    }
  }

  // Highlight India with soft cyan glow
  ctx.beginPath();
  INDIA_OUTLINE.forEach(([lon, lat], i) => {
    const [px, py] = project(lon, lat);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(6, 182, 212, 0.28)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();

  return canvas;
}

/**
 * Starts the typewriter animation cycling localized destination names.
 */
function startTypewriter(el, destinations) {
  if (!el || !destinations.length) return () => {};
  let idx = 0;
  let charPos = 0;
  let deleting = false;
  let timer = null;
  let stopped = false;

  const getWord = () => {
    const d = destinations[idx % destinations.length];
    return pickLocalized(d).split('(')[0].trim();
  };

  const tick = () => {
    if (stopped || !el.isConnected) return;
    const word = getWord();

    if (!deleting) {
      charPos += 1;
      el.textContent = word.slice(0, charPos);
      if (charPos >= word.length) {
        deleting = true;
        timer = window.setTimeout(tick, 1750);
        return;
      }
      timer = window.setTimeout(tick, 85);
    } else {
      charPos -= 1;
      el.textContent = word.slice(0, Math.max(0, charPos));
      if (charPos <= 0) {
        deleting = false;
        idx = (idx + 1) % destinations.length;
        timer = window.setTimeout(tick, 320);
        return;
      }
      timer = window.setTimeout(tick, 45);
    }
  };

  tick();
  return () => {
    stopped = true;
    if (timer) window.clearTimeout(timer);
  };
}

function updateTooltipContent(tooltipEl, dest, origins, getFromCity) {
  const name = pickLocalized(dest);
  const price = computeStartingPrice(dest.id, origins, getFromCity);
  tooltipEl.innerHTML = `
    <div class="globe-tooltip-media">
      <img src="${escapeHtml(dest.image)}" alt="${escapeHtml(name)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'" />
      <div class="globe-tooltip-media-fallback" style="display:none;">
        ${icon('mapPin', 20)}
      </div>
      <span class="globe-tooltip-code">${escapeHtml(dest.code)}</span>
    </div>
    <div class="globe-tooltip-body">
      <div class="globe-tooltip-city">${escapeHtml(name)}</div>
      <div class="globe-tooltip-price">${t('home.startingFrom', { price: formatINR(price) })}</div>
      <div class="globe-tooltip-hint">${t('home.clickToSet')}</div>
    </div>
  `;
}

function positionTooltip(tooltipEl, stageEl, x, y) {
  const rect = stageEl.getBoundingClientRect();
  const tipW = 196;
  const tipH = 152;
  let left = x + 16;
  let top = y - tipH / 2;
  if (left + tipW > rect.width - 8) left = x - tipW - 16;
  if (left < 8) left = 8;
  if (top < 8) top = 8;
  if (top + tipH > rect.height - 8) top = rect.height - tipH - 8;
  tooltipEl.style.left = `${left}px`;
  tooltipEl.style.top = `${top}px`;
}

/**
 * Interactive 2D Canvas fallback rendered when WebGL is unavailable or Three.js fails to load.
 */
function init2DFallback({ stageEl, tooltipEl, badgeEl, destinations, origins, getFromCity, onSelectDestination }) {
  if (badgeEl) {
    badgeEl.textContent = t('home.globeFallbackBadge');
    badgeEl.style.display = 'inline-flex';
  }

  const canvas = document.createElement('canvas');
  canvas.className = 'globe-canvas';
  stageEl.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let width = 1;
  let height = 1;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const resize = () => {
    const r = stageEl.getBoundingClientRect();
    width = Math.max(240, r.width);
    height = Math.max(240, r.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const stars = Array.from({ length: 110 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: Math.random() * 1.4 + 0.4,
    phase: Math.random() * Math.PI * 2
  }));

  let rotLon = 78; // Center on India
  let rotLat = 20;
  let targetLon = null;
  let targetLat = null;
  let dragging = false;
  let moved = false;
  let lastX = 0;
  let lastY = 0;
  let hoveredDest = null;
  let activeDestId = destinations[0]?.id || 'goa';
  let isVisible = true;
  let isDocVisible = !document.hidden;
  let rafId = null;
  let elapsed = 0;
  let lastTime = performance.now();

  const project3D = (lat, lon, R, cx, cy) => {
    const phi = ((90 - lat) * Math.PI) / 180;
    const theta = ((lon - rotLon) * Math.PI) / 180;
    const latRad = (rotLat * Math.PI) / 180;
    let x = R * Math.sin(phi) * Math.sin(theta);
    let y0 = R * Math.cos(phi);
    let z0 = R * Math.sin(phi) * Math.cos(theta);
    const y = y0 * Math.cos(latRad) - z0 * Math.sin(latRad);
    const z = y0 * Math.sin(latRad) + z0 * Math.cos(latRad);
    return { x: cx + x, y: cy - y, z };
  };

  let pinPositions = [];

  const drawFrame = (now) => {
    rafId = null;
    if (!stageEl.isConnected) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    elapsed += dt;

    if (targetLon !== null && targetLat !== null) {
      let dLon = ((targetLon - rotLon + 540) % 360) - 180;
      let dLat = targetLat - rotLat;
      rotLon += dLon * Math.min(1, dt * 4.5);
      rotLat += dLat * Math.min(1, dt * 4.5);
      if (Math.abs(dLon) < 0.25 && Math.abs(dLat) < 0.25) {
        targetLon = null;
        targetLat = null;
      }
    } else if (!dragging && !hoveredDest) {
      rotLon = ((rotLon + dt * 5) % 360 + 360) % 360;
    }

    ctx.clearRect(0, 0, width, height);

    // Stars
    stars.forEach((s) => {
      const alpha = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 1.4 + s.phase));
      ctx.fillStyle = `rgba(186, 230, 253, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
      ctx.fill();
    });

    const cx = width / 2;
    const cy = height / 2;
    const R = Math.min(width, height) * 0.34;

    // Outer glow
    const glow = ctx.createRadialGradient(cx, cy, R * 0.72, cx, cy, R * 1.38);
    glow.addColorStop(0, 'rgba(34, 211, 238, 0.28)');
    glow.addColorStop(0.5, 'rgba(6, 182, 212, 0.12)');
    glow.addColorStop(1, 'rgba(3, 8, 22, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.38, 0, Math.PI * 2);
    ctx.fill();

    // Globe sphere
    const sphereGrad = ctx.createRadialGradient(cx - R * 0.28, cy - R * 0.32, R * 0.1, cx, cy, R);
    sphereGrad.addColorStop(0, '#0F2C59');
    sphereGrad.addColorStop(0.65, '#071630');
    sphereGrad.addColorStop(1, '#020612');
    ctx.fillStyle = sphereGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();

    // Lat/Lon grid
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
    ctx.lineWidth = 1;
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath();
      let started = false;
      for (let lon = -180; lon <= 180; lon += 6) {
        const p = project3D(lat, lon, R, cx, cy);
        if (p.z > 0) {
          if (!started) {
            ctx.moveTo(p.x, p.y);
            started = true;
          } else ctx.lineTo(p.x, p.y);
        } else started = false;
      }
      ctx.stroke();
    }
    for (let lon = -180; lon < 180; lon += 30) {
      ctx.beginPath();
      let started = false;
      for (let lat = -84; lat <= 84; lat += 6) {
        const p = project3D(lat, lon, R, cx, cy);
        if (p.z > 0) {
          if (!started) {
            ctx.moveTo(p.x, p.y);
            started = true;
          } else ctx.lineTo(p.x, p.y);
        } else started = false;
      }
      ctx.stroke();
    }

    // India highlight
    ctx.beginPath();
    INDIA_OUTLINE.forEach(([lon, lat], i) => {
      const p = project3D(lat, lon, R, cx, cy);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(6, 182, 212, 0.25)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();

    // Rim stroke
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    // Flight arcs & plane
    const hub = destinations.find((d) => d.id === 'hyderabad') || destinations[0];
    const hubP = project3D(hub.coords.lat, hub.coords.lon, R, cx, cy);
    if (hubP.z > 0) {
      destinations.forEach((d, idx) => {
        if (d.id === hub.id) return;
        const p = project3D(d.coords.lat, d.coords.lon, R, cx, cy);
        if (p.z <= 0) return;
        const mx = (hubP.x + p.x) / 2;
        const my = (hubP.y + p.y) / 2 - 36 - (idx % 3) * 12;
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.48)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(hubP.x, hubP.y);
        ctx.quadraticCurveTo(mx, my, p.x, p.y);
        ctx.stroke();

        // Flying pulse dot
        const tVal = (elapsed * 0.35 + idx * 0.19) % 1;
        const qx = (1 - tVal) * (1 - tVal) * hubP.x + 2 * (1 - tVal) * tVal * mx + tVal * tVal * p.x;
        const qy = (1 - tVal) * (1 - tVal) * hubP.y + 2 * (1 - tVal) * tVal * my + tVal * tVal * p.y;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(qx, qy, idx === 0 ? 3.5 : 2, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Pins
    pinPositions = [];
    destinations.forEach((d) => {
      const p = project3D(d.coords.lat, d.coords.lon, R, cx, cy);
      if (p.z < -0.1 * R) return;
      pinPositions.push({ dest: d, x: p.x, y: p.y });
      const isActive = d.id === activeDestId || (hoveredDest && hoveredDest.id === d.id);
      const intl = isInternational(d);
      const pinRgb = intl ? '249, 115, 22' : '20, 184, 166';
      const pinHex = intl ? '#F97316' : '#14B8A6';
      const pulse = (Math.sin(elapsed * 3.5 + d.coords.lat) + 1) * 0.5;
      ctx.strokeStyle = isActive ? 'rgba(255, 255, 255, 0.9)' : `rgba(${pinRgb}, 0.72)`;
      ctx.lineWidth = isActive ? 2 : 1.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (isActive ? 9 : 6) + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = isActive ? '#FFFFFF' : pinHex;
      ctx.beginPath();
      ctx.arc(p.x, p.y, isActive ? 5 : 3.8, 0, Math.PI * 2);
      ctx.fill();
    });

    if (isVisible && isDocVisible) {
      rafId = requestAnimationFrame(drawFrame);
    }
  };

  const startLoop = () => {
    if (!rafId && isVisible && isDocVisible && stageEl.isConnected) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(drawFrame);
    }
  };

  const findPin = (x, y) => {
    let best = null;
    let bestDist = 18;
    for (const p of pinPositions) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = p.dest;
      }
    }
    return best;
  };

  const onPointerDown = (e) => {
    dragging = true;
    moved = false;
    lastX = e.clientX;
    lastY = e.clientY;
    targetLon = null;
    targetLat = null;
  };

  const onPointerMove = (e) => {
    const r = stageEl.getBoundingClientRect();
    const lx = e.clientX - r.left;
    const ly = e.clientY - r.top;

    if (dragging) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.hypot(dx, dy) > 2) moved = true;
      rotLon -= dx * 0.35;
      rotLat = Math.max(-60, Math.min(60, rotLat + dy * 0.25));
      lastX = e.clientX;
      lastY = e.clientY;
      tooltipEl.classList.remove('visible');
      return;
    }

    const hit = findPin(lx, ly);
    if (hit) {
      if (!hoveredDest || hoveredDest.id !== hit.id) {
        hoveredDest = hit;
        updateTooltipContent(tooltipEl, hit, origins, getFromCity);
      }
      positionTooltip(tooltipEl, stageEl, lx, ly);
      tooltipEl.classList.add('visible');
      stageEl.style.cursor = 'pointer';
    } else {
      hoveredDest = null;
      tooltipEl.classList.remove('visible');
      stageEl.style.cursor = 'grab';
    }
  };

  const onPointerUp = (e) => {
    if (dragging && !moved) {
      const r = stageEl.getBoundingClientRect();
      const hit = findPin(e.clientX - r.left, e.clientY - r.top);
      if (hit) {
        activeDestId = hit.id;
        targetLon = hit.coords.lon;
        targetLat = hit.coords.lat;
        onSelectDestination?.(hit, 'pin');
      }
    }
    dragging = false;
  };

  const onPointerLeave = () => {
    dragging = false;
    hoveredDest = null;
    tooltipEl.classList.remove('visible');
  };

  const onVisibility = () => {
    isDocVisible = !document.hidden;
    if (isDocVisible && isVisible) startLoop();
  };

  stageEl.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  stageEl.addEventListener('pointerleave', onPointerLeave);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', onVisibility);

  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((en) => en.isIntersecting);
        if (isVisible) startLoop();
      },
      { threshold: 0.05 }
    );
    io.observe(stageEl);
  }

  startLoop();

  return {
    focusDestination(dest) {
      if (!dest) return;
      activeDestId = dest.id;
      targetLon = dest.coords.lon;
      targetLat = dest.coords.lat;
      startLoop();
    },
    destroy() {
      if (rafId) cancelAnimationFrame(rafId);
      io?.disconnect();
      stageEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      stageEl.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.remove();
    }
  };
}

/**
 * Initializes the photorealistic "RoamMind Neural Earth" Three.js WebGL globe.
 */
async function init3DGlobe({ stageEl, tooltipEl, destinations, origins, getFromCity, onSelectDestination }) {
  const THREE = await import(THREE_CDN_URL);
  if (!stageEl.isConnected) return null;

  const rect = stageEl.getBoundingClientRect();
  const width = Math.max(240, rect.width);
  const height = Math.max(240, rect.height);

  // Small loading indicator shown until the Earth colour map resolves
  const loaderEl = document.createElement('div');
  loaderEl.className = 'globe-loader';
  loaderEl.setAttribute('aria-live', 'polite');
  loaderEl.innerHTML = '<span class="globe-loader-spinner" aria-hidden="true"></span><span>Loading Earth…</span>';
  stageEl.appendChild(loaderEl);

  const hideLoader = () => {
    if (!loaderEl.isConnected) return;
    loaderEl.classList.add('hidden');
    window.setTimeout(() => loaderEl.remove(), 320);
  };

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    premultipliedAlpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.domElement.className = 'globe-canvas';
  renderer.domElement.style.background = 'transparent';
  stageEl.appendChild(renderer.domElement);

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 1);

  const scene = new THREE.Scene();
  scene.background = null;

  const GLOBE_RADIUS = 2.15;
  const CAMERA_FOV = 42;
  // Earth diameter ~70% of hero canvas height; keeps atmosphere & tilted orbit ring inside with margin
  const FIT_RADIUS = GLOBE_RADIUS / 0.7;
  const computeCameraZ = (aspect) => {
    const vHalf = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV * 0.5));
    const zVert = FIT_RADIUS / vHalf;
    const zHoriz = FIT_RADIUS / (vHalf * Math.max(aspect, 0.35));
    return Math.max(zVert, zHoriz);
  };

  let baseCameraZ = computeCameraZ(width / height);
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, width / height, 0.1, 100);
  camera.position.set(0, 0, baseCameraZ);

  // Directional Sun lighting + subtle night ambiance
  const sunDir = new THREE.Vector3(6, 3.2, 5.2).normalize();
  const sunLight = new THREE.DirectionalLight(0xfff7ea, 2.35);
  sunLight.position.copy(sunDir).multiplyScalar(12);
  scene.add(sunLight);

  const hemiLight = new THREE.HemisphereLight(0x8ec5ff, 0x0b1526, 0.38);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
  rimLight.position.set(-7, -2.5, -5);
  scene.add(rimLight);

  // Sparkling multi-size starfield
  const starCount = 950;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 11 + Math.random() * 15;
    const u = Math.random();
    const v = Math.random();
    const theta = u * 2 * Math.PI;
    const phi = Math.acos(2 * v - 1);
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const tint = Math.random();
    if (tint > 0.8) {
      starColors[i * 3] = 0.55;
      starColors[i * 3 + 1] = 0.88;
      starColors[i * 3 + 2] = 1.0;
    } else if (tint > 0.6) {
      starColors[i * 3] = 1.0;
      starColors[i * 3 + 1] = 0.93;
      starColors[i * 3 + 2] = 0.82;
    } else {
      starColors[i * 3] = 0.94;
      starColors[i * 3 + 1] = 0.97;
      starColors[i * 3 + 2] = 1.0;
    }
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starMat = new THREE.PointsMaterial({
    size: 0.088,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    depthWrite: false
  });
  const starfield = new THREE.Points(starGeo, starMat);
  scene.add(starfield);

  // Globe root group (receives drag / focus rotation)
  const globeGroup = new THREE.Group();
  const initialFocus = getTargetRotation(20.5, 78.9); // Centered on India
  globeGroup.rotation.y = initialFocus.rotY;
  globeGroup.rotation.x = initialFocus.rotX;
  scene.add(globeGroup);

  // Earth sphere (starts as clean deep-ocean base until real Earth texture loads)
  const earthGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 64, 64);
  const earthMat = new THREE.MeshPhongMaterial({
    color: new THREE.Color(0x0b2244),
    specular: new THREE.Color(0x2d5b88),
    shininess: 18
  });
  const earthMesh = new THREE.Mesh(earthGeo, earthMat);
  globeGroup.add(earthMesh);

  // Drifting cloud layer (uses real earth_clouds_1024.png when loaded)
  const cloudGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.016, 48, 48);
  const cloudMat = new THREE.MeshPhongMaterial({
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    shininess: 4
  });
  const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
  cloudMesh.visible = false;
  globeGroup.add(cloudMesh);

  // Night-side city lights shell (illuminated only on the dark side relative to sunDir)
  const nightGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.003, 64, 64);
  const nightMat = new THREE.ShaderMaterial({
    uniforms: {
      uNightMap: { value: null },
      uSunDir: { value: sunDir.clone() }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uNightMap;
      uniform vec3 uSunDir;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      void main() {
        float sunDot = dot(normalize(vWorldNormal), normalize(uSunDir));
        float nightMask = smoothstep(0.14, -0.24, sunDot);
        vec3 lights = texture2D(uNightMap, vUv).rgb;
        float lum = max(lights.r, max(lights.g, lights.b));
        vec3 warm = mix(lights, vec3(1.0, 0.78, 0.42) * lum, 0.45);
        gl_FragColor = vec4(warm * 1.35 * nightMask, nightMask * lum);
      }
    `,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false
  });
  const nightMesh = new THREE.Mesh(nightGeo, nightMat);
  nightMesh.visible = false;
  globeGroup.add(nightMesh);

  // Soft blue Fresnel atmosphere glow (outer halo + subtle inner horizon haze)
  const atmoGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.15, 48, 48);
  const atmoMat = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float rim = max(0.0, -dot(vNormal, vViewDir));
        float intensity = pow(rim, 3.2) * smoothstep(0.0, 0.3, rim);
        gl_FragColor = vec4(0.28, 0.68, 1.0, 0.85) * intensity * 1.12;
      }
    `,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false
  });
  const atmosphere = new THREE.Mesh(atmoGeo, atmoMat);
  scene.add(atmosphere);

  const rimGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.019, 48, 48);
  const rimMat = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float fresnel = pow(1.0 - max(0.0, dot(vNormal, vViewDir)), 3.6);
        gl_FragColor = vec4(0.32, 0.72, 1.0, 0.5) * fresnel;
      }
    `,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    transparent: true,
    depthWrite: false
  });
  const innerRim = new THREE.Mesh(rimGeo, rimMat);
  scene.add(innerRim);

  // Track loaded textures for clean disposal
  const loadedTextures = [];
  let fallbackTexture = null;
  let disposed = false;

  const textureLoader = new THREE.TextureLoader();
  textureLoader.setCrossOrigin('anonymous');

  // 1. Load real Earth colour map with ordered fallbacks
  loadTextureFromUrls(textureLoader, EARTH_COLOR_URLS, 'colour map').then((res) => {
    if (disposed || !stageEl.isConnected) {
      res?.texture?.dispose();
      return;
    }
    if (res?.texture) {
      const tex = res.texture;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAnisotropy;
      loadedTextures.push(tex);
      earthMat.map = tex;
      earthMat.color.setHex(0xffffff);
      earthMat.emissive.setHex(0x000000);
      earthMat.emissiveIntensity = 0;
      earthMat.needsUpdate = true;
    } else {
      // Last fallback only: existing stylized globe
      console.info('[RoamMind Earth] All colour map URLs failed; using stylized fallback globe.');
      const fallbackCanvas = createStylizedEarthCanvas(1024, 512);
      fallbackTexture = new THREE.CanvasTexture(fallbackCanvas);
      fallbackTexture.colorSpace = THREE.SRGBColorSpace;
      earthMat.map = fallbackTexture;
      earthMat.color.setHex(0xffffff);
      earthMat.emissive.setHex(0x041326);
      earthMat.emissiveIntensity = 0.65;
      earthMat.specular.setHex(0x22d3ee);
      earthMat.needsUpdate = true;
    }
    hideLoader();
  });

  // 2. Optional extras (Earth still renders cleanly if any fail)
  loadTextureFromUrls(textureLoader, [EARTH_NORMAL_URL], 'normal map').then((res) => {
    if (disposed || !stageEl.isConnected) {
      res?.texture?.dispose();
      return;
    }
    if (res?.texture) {
      res.texture.anisotropy = maxAnisotropy;
      loadedTextures.push(res.texture);
      earthMat.normalMap = res.texture;
      earthMat.normalScale.set(0.85, 0.85);
      earthMat.needsUpdate = true;
    }
  });

  loadTextureFromUrls(textureLoader, [EARTH_SPECULAR_URL], 'specular map').then((res) => {
    if (disposed || !stageEl.isConnected) {
      res?.texture?.dispose();
      return;
    }
    if (res?.texture) {
      res.texture.anisotropy = maxAnisotropy;
      loadedTextures.push(res.texture);
      earthMat.specularMap = res.texture;
      earthMat.specular.setHex(0x4b7cb0);
      earthMat.shininess = 24;
      earthMat.needsUpdate = true;
    }
  });

  loadTextureFromUrls(textureLoader, [EARTH_CLOUDS_URL], 'clouds').then((res) => {
    if (disposed || !stageEl.isConnected) {
      res?.texture?.dispose();
      return;
    }
    if (res?.texture) {
      res.texture.colorSpace = THREE.SRGBColorSpace;
      res.texture.anisotropy = maxAnisotropy;
      loadedTextures.push(res.texture);
      cloudMat.map = res.texture;
      cloudMat.needsUpdate = true;
      cloudMesh.visible = true;
    }
  });

  loadTextureFromUrls(textureLoader, EARTH_NIGHT_URLS, 'city lights').then((res) => {
    if (disposed || !stageEl.isConnected) {
      res?.texture?.dispose();
      return;
    }
    if (res?.texture) {
      res.texture.colorSpace = THREE.SRGBColorSpace;
      res.texture.anisotropy = maxAnisotropy;
      loadedTextures.push(res.texture);
      nightMat.uniforms.uNightMap.value = res.texture;
      nightMesh.visible = true;
    }
  });

  // ---------------- Brand Overlay 1: Destination Pins ----------------
  // Teal (#14B8A6) for India, Orange (#F97316) for International
  const pinGroup = new THREE.Group();
  globeGroup.add(pinGroup);

  const pinHitTargets = [];
  const pinVisuals = [];
  const coreGeo = new THREE.SphereGeometry(0.036, 14, 14);
  const hitGeo = new THREE.SphereGeometry(0.115, 10, 10);
  const ringGeo = new THREE.RingGeometry(0.052, 0.08, 24);
  const stemGeo = new THREE.CylinderGeometry(0.005, 0.01, 0.12, 8);
  const upVec = new THREE.Vector3(0, 1, 0);

  destinations.forEach((dest, idx) => {
    const baseHex = isInternational(dest) ? BRAND_ORANGE : BRAND_TEAL;
    const pos = latLonToVec3(dest.coords.lat, dest.coords.lon, GLOBE_RADIUS + 0.012);
    const normal = new THREE.Vector3(pos.x, pos.y, pos.z).normalize();

    const anchor = new THREE.Group();
    anchor.position.set(pos.x, pos.y, pos.z);
    anchor.quaternion.setFromUnitVectors(upVec, normal);

    const stemMat = new THREE.MeshBasicMaterial({ color: baseHex, transparent: true, opacity: 0.78 });
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.y = 0.052;
    anchor.add(stem);

    const coreMat = new THREE.MeshBasicMaterial({ color: baseHex });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.y = 0.105;
    anchor.add(core);

    const ringMat = new THREE.MeshBasicMaterial({
      color: baseHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    anchor.add(ring);

    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.y = 0.095;
    hitMesh.userData = { dest };
    anchor.add(hitMesh);

    pinGroup.add(anchor);
    pinHitTargets.push(hitMesh);
    pinVisuals.push({ dest, baseHex, core, coreMat, ring, ringMat, stemMat, phase: idx * 0.75 });
  });

  // ---------------- Brand Overlay 2: Neural Network Lines & Pulses ----------------
  const neuralEdges = computeNeuralEdges(destinations, 2, 26);
  const neuralPulses = [];
  const pulseGeo = new THREE.SphereGeometry(0.019, 8, 8);
  const MAX_PULSES = 12;

  neuralEdges.forEach(([a, b], idx) => {
    const startV = latLonToVec3(a.coords.lat, a.coords.lon, GLOBE_RADIUS + 0.018);
    const endV = latLonToVec3(b.coords.lat, b.coords.lon, GLOBE_RADIUS + 0.018);
    const p0 = new THREE.Vector3(startV.x, startV.y, startV.z);
    const p2 = new THREE.Vector3(endV.x, endV.y, endV.z);
    const chord = p0.distanceTo(p2);
    const lift = Math.min(0.45, Math.max(0.08, chord * 0.14));
    const mid = p0.clone().add(p2).multiplyScalar(0.5).normalize().multiplyScalar(GLOBE_RADIUS + lift);

    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
    const points = curve.getPoints(36);
    const geo = new THREE.BufferGeometry().setFromPoints(points);

    const isCrossOrIntl = isInternational(a) || isInternational(b);
    const lineColor = isCrossOrIntl ? BRAND_ORANGE : BRAND_TEAL;
    const mat = new THREE.LineBasicMaterial({
      color: lineColor,
      transparent: true,
      opacity: isCrossOrIntl ? 0.38 : 0.48,
      depthWrite: false
    });
    const line = new THREE.Line(geo, mat);
    globeGroup.add(line);

    if (neuralPulses.length < MAX_PULSES && idx % Math.max(1, Math.floor(neuralEdges.length / MAX_PULSES)) === 0) {
      const pulseMat = new THREE.MeshBasicMaterial({
        color: isCrossOrIntl ? 0xffedd5 : 0xccfbf1
      });
      const pulse = new THREE.Mesh(pulseGeo, pulseMat);
      globeGroup.add(pulse);
      neuralPulses.push({
        curve,
        mesh: pulse,
        speed: 0.2 + Math.random() * 0.18,
        offset: Math.random()
      });
    }
  });

  // ---------------- Brand Overlay 3: Orange Tilted Roaming Path + Comet Trail + 3D Plane ----------------
  const ORBIT_RADIUS = GLOBE_RADIUS * 1.24;
  const orbitGroup = new THREE.Group();
  orbitGroup.rotation.set(0.44, 0.22, -0.34);
  scene.add(orbitGroup);

  // Subtle full orange orbit ring
  const orbitSegs = 128;
  const orbitPts = [];
  for (let i = 0; i <= orbitSegs; i++) {
    const a = (i / orbitSegs) * Math.PI * 2;
    orbitPts.push(new THREE.Vector3(Math.cos(a) * ORBIT_RADIUS, 0, Math.sin(a) * ORBIT_RADIUS));
  }
  const orbitRingGeo = new THREE.BufferGeometry().setFromPoints(orbitPts);
  const orbitRingMat = new THREE.LineBasicMaterial({
    color: BRAND_ORANGE,
    transparent: true,
    opacity: 0.24,
    depthWrite: false
  });
  orbitGroup.add(new THREE.Line(orbitRingGeo, orbitRingMat));

  // Glowing comet trail behind the aeroplane
  const TRAIL_SEGS = 44;
  const TRAIL_ARC = Math.PI * 0.56; // ~100 deg comet tail
  const trailPositions = new Float32Array((TRAIL_SEGS + 1) * 3);
  const trailColors = new Float32Array((TRAIL_SEGS + 1) * 3);
  const trailHeadColor = new THREE.Color(0xfff1e0);
  const trailMidColor = new THREE.Color(BRAND_ORANGE);
  const trailTailColor = new THREE.Color(0x0b1526);
  const tmpColor = new THREE.Color();

  for (let i = 0; i <= TRAIL_SEGS; i++) {
    const f = i / TRAIL_SEGS; // 0 = tail, 1 = head
    if (f > 0.72) {
      tmpColor.lerpColors(trailMidColor, trailHeadColor, (f - 0.72) / 0.28);
    } else {
      tmpColor.lerpColors(trailTailColor, trailMidColor, Math.pow(f / 0.72, 1.35));
    }
    trailColors[i * 3] = tmpColor.r;
    trailColors[i * 3 + 1] = tmpColor.g;
    trailColors[i * 3 + 2] = tmpColor.b;
  }
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
  const trailMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const trailLine = new THREE.Line(trailGeo, trailMat);
  orbitGroup.add(trailLine);

  // Small 3D Aeroplane flying along the tilted roaming path
  const planeGroup = new THREE.Group();
  const planeBodyMat = new THREE.MeshPhongMaterial({
    color: 0xffffff,
    emissive: BRAND_ORANGE,
    emissiveIntensity: 0.35,
    shininess: 80
  });
  const planeAccentMat = new THREE.MeshBasicMaterial({ color: BRAND_ORANGE });

  const fuselage = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.16, 10), planeBodyMat);
  fuselage.rotation.x = Math.PI / 2;
  planeGroup.add(fuselage);

  const wings = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.008, 0.044), planeAccentMat);
  wings.position.set(0, 0, -0.006);
  planeGroup.add(wings);

  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.006, 0.024), planeAccentMat);
  tailWing.position.set(0, 0.004, -0.064);
  planeGroup.add(tailWing);

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.04, 0.03), planeAccentMat);
  tailFin.position.set(0, 0.02, -0.064);
  planeGroup.add(tailFin);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffedd5 }));
  beacon.position.set(0, 0, -0.082);
  planeGroup.add(beacon);

  planeGroup.scale.setScalar(1.15);
  orbitGroup.add(planeGroup);

  // ---------------- Brand Overlay 4: Hover Route Arc (From City -> Hovered Pin) ----------------
  const HOVER_ARC_SEGS = 48;
  const hoverArcGeo = new THREE.BufferGeometry().setFromPoints(
    Array.from({ length: HOVER_ARC_SEGS + 1 }, () => new THREE.Vector3())
  );
  const hoverArcMat = new THREE.LineBasicMaterial({
    color: BRAND_ORANGE,
    transparent: true,
    opacity: 0.95,
    depthWrite: false
  });
  const hoverArcLine = new THREE.Line(hoverArcGeo, hoverArcMat);
  hoverArcLine.visible = false;
  globeGroup.add(hoverArcLine);

  const hoverPulseMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.032, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff7ed })
  );
  hoverPulseMesh.visible = false;
  globeGroup.add(hoverPulseMesh);

  let hoverArcCurve = null;
  let hoverArcProgress = 0;

  const showHoverArc = (dest) => {
    const fromCoords = getFromCoords(getFromCity, destinations);
    const startV = latLonToVec3(fromCoords.lat, fromCoords.lon, GLOBE_RADIUS + 0.02);
    const endV = latLonToVec3(dest.coords.lat, dest.coords.lon, GLOBE_RADIUS + 0.02);
    const p0 = new THREE.Vector3(startV.x, startV.y, startV.z);
    const p2 = new THREE.Vector3(endV.x, endV.y, endV.z);
    const dist = p0.distanceTo(p2);
    if (dist < 0.05) {
      hoverArcCurve = null;
      hoverArcLine.visible = false;
      hoverPulseMesh.visible = false;
      return;
    }
    const altitude = Math.min(0.95, Math.max(0.24, dist * 0.28));
    const mid = p0.clone().add(p2).multiplyScalar(0.5).normalize().multiplyScalar(GLOBE_RADIUS + altitude);
    hoverArcCurve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
    const pts = hoverArcCurve.getPoints(HOVER_ARC_SEGS);
    const posAttr = hoverArcGeo.getAttribute('position');
    for (let i = 0; i <= HOVER_ARC_SEGS; i++) {
      posAttr.setXYZ(i, pts[i].x, pts[i].y, pts[i].z);
    }
    posAttr.needsUpdate = true;
    hoverArcMat.color.setHex(isInternational(dest) ? BRAND_ORANGE : BRAND_TEAL);
    hoverArcProgress = 0;
    hoverArcGeo.setDrawRange(0, 2);
    hoverArcLine.visible = true;
    hoverPulseMesh.visible = true;
  };

  const hideHoverArc = () => {
    hoverArcCurve = null;
    hoverArcLine.visible = false;
    hoverPulseMesh.visible = false;
  };

  // Interaction state
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let dragging = false;
  let moved = false;
  let prevX = 0;
  let prevY = 0;
  let parallaxX = 0;
  let parallaxY = 0;
  let targetRot = null;
  let hoveredDest = null;
  let activeDestId = destinations[0]?.id || 'goa';
  let orbitAngle = 0.6;
  let isVisible = true;
  let isDocVisible = !document.hidden;
  let rafId = null;
  let elapsed = 0;
  let lastTime = performance.now();

  const updatePinStyles = () => {
    pinVisuals.forEach((pv) => {
      const isSelected = pv.dest.id === activeDestId;
      const isHovered = hoveredDest && hoveredDest.id === pv.dest.id;
      const active = isSelected || isHovered;
      pv.coreMat.color.setHex(active ? 0xffffff : pv.baseHex);
      pv.ringMat.color.setHex(active ? 0xffffff : pv.baseHex);
      pv.stemMat.color.setHex(active ? 0xffffff : pv.baseHex);
      const scale = isHovered ? 1.5 : isSelected ? 1.28 : 1.0;
      pv.core.scale.setScalar(scale);
    });
  };
  updatePinStyles();

  // Pre-allocated vectors for orbiting plane orientation
  const orbitPos = new THREE.Vector3();
  const orbitTan = new THREE.Vector3();
  const orbitUp = new THREE.Vector3(0, 1, 0);
  const orbitRight = new THREE.Vector3();
  const orbitOrthoUp = new THREE.Vector3();
  const orbitBasis = new THREE.Matrix4();

  const renderLoop = (now) => {
    rafId = null;
    if (!stageEl.isConnected) return;

    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    elapsed += dt;

    // Spin globe to target destination or slow idle auto-rotation
    if (targetRot) {
      const dy = shortestAngleDelta(globeGroup.rotation.y, targetRot.rotY);
      const dx = targetRot.rotX - globeGroup.rotation.x;
      const ease = Math.min(1, dt * 4.8);
      globeGroup.rotation.y += dy * ease;
      globeGroup.rotation.x += dx * ease;
      if (Math.abs(dy) < 0.006 && Math.abs(dx) < 0.006) {
        targetRot = null;
      }
    } else if (!dragging && !hoveredDest) {
      globeGroup.rotation.y += dt * 0.085;
    }

    // Smooth mouse parallax on camera
    camera.position.x += (parallaxX * 0.36 - camera.position.x) * Math.min(1, dt * 4);
    camera.position.y += (-parallaxY * 0.24 - camera.position.y) * Math.min(1, dt * 4);
    camera.position.z += (baseCameraZ - camera.position.z) * Math.min(1, dt * 4);
    camera.lookAt(0, 0, 0);

    // Subtle floating motion & slowly drifting clouds
    const floatY = Math.sin(elapsed * 1.1) * 0.045;
    globeGroup.position.y = floatY;
    atmosphere.position.y = floatY;
    innerRim.position.y = floatY;
    orbitGroup.position.y = floatY;
    if (cloudMesh.visible) {
      cloudMesh.rotation.y += dt * 0.022;
    }

    // Starfield subtle twinkle & slow drift
    starfield.rotation.y += dt * 0.014;
    starMat.opacity = 0.74 + Math.sin(elapsed * 2.0) * 0.14;

    // Pulsing destination pin rings
    pinVisuals.forEach((pv) => {
      const wave = (Math.sin(elapsed * 3.0 + pv.phase) + 1) * 0.5;
      const isHot = pv.dest.id === activeDestId || (hoveredDest && hoveredDest.id === pv.dest.id);
      pv.ring.scale.setScalar((isHot ? 1.2 : 0.9) + wave * 0.9);
      pv.ringMat.opacity = (isHot ? 0.92 : 0.65) * (1 - wave * 0.68);
    });

    // Neural network light pulses
    neuralPulses.forEach((np) => {
      const u = (elapsed * np.speed + np.offset) % 1;
      np.curve.getPointAt(u, np.mesh.position);
    });

    // Orange roaming path comet trail + 3D aeroplane
    orbitAngle = (orbitAngle + dt * 0.42) % (Math.PI * 2);
    const trailPosAttr = trailGeo.getAttribute('position');
    for (let i = 0; i <= TRAIL_SEGS; i++) {
      const f = i / TRAIL_SEGS;
      const a = orbitAngle - (1 - f) * TRAIL_ARC;
      trailPosAttr.setXYZ(i, Math.cos(a) * ORBIT_RADIUS, 0, Math.sin(a) * ORBIT_RADIUS);
    }
    trailPosAttr.needsUpdate = true;

    orbitPos.set(Math.cos(orbitAngle) * ORBIT_RADIUS, 0, Math.sin(orbitAngle) * ORBIT_RADIUS);
    orbitTan.set(-Math.sin(orbitAngle), 0, Math.cos(orbitAngle)).normalize();
    orbitRight.crossVectors(orbitUp, orbitTan).normalize();
    orbitOrthoUp.crossVectors(orbitTan, orbitRight).normalize();
    orbitBasis.makeBasis(orbitRight, orbitOrthoUp, orbitTan);
    planeGroup.position.copy(orbitPos);
    planeGroup.quaternion.setFromRotationMatrix(orbitBasis);

    // Animated hover arc from user's From city to hovered destination
    if (hoverArcCurve && hoverArcLine.visible) {
      hoverArcProgress = Math.min(1, hoverArcProgress + dt * 2.2);
      const count = Math.max(2, Math.floor(hoverArcProgress * (HOVER_ARC_SEGS + 1)));
      hoverArcGeo.setDrawRange(0, count);
      const pulseT = (elapsed * 0.9) % 1;
      const clampedT = hoverArcProgress < 1 ? hoverArcProgress : pulseT;
      hoverArcCurve.getPointAt(clampedT, hoverPulseMesh.position);
    }

    renderer.render(scene, camera);

    if (isVisible && isDocVisible) {
      rafId = requestAnimationFrame(renderLoop);
    }
  };

  const startLoop = () => {
    if (!rafId && isVisible && isDocVisible && stageEl.isConnected) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(renderLoop);
    }
  };

  const raycastPins = (clientX, clientY) => {
    const r = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - r.left) / r.width) * 2 - 1;
    pointerNdc.y = -((clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(pinHitTargets, false);
    if (!hits.length) return null;

    // Ensure pin is on the camera-facing hemisphere
    const hitObj = hits[0].object;
    const worldPos = new THREE.Vector3();
    hitObj.getWorldPosition(worldPos);
    const camDir = camera.position.clone().normalize();
    if (worldPos.clone().normalize().dot(camDir) < -0.1) return null;
    return hitObj.userData.dest;
  };

  const onPointerDown = (e) => {
    dragging = true;
    moved = false;
    prevX = e.clientX;
    prevY = e.clientY;
    targetRot = null;
    stageEl.style.cursor = 'grabbing';
  };

  const onPointerMove = (e) => {
    const r = stageEl.getBoundingClientRect();
    const inside =
      e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;

    if (inside) {
      parallaxX = ((e.clientX - r.left) / r.width - 0.5) * 2;
      parallaxY = ((e.clientY - r.top) / r.height - 0.5) * 2;
    }

    if (dragging) {
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      if (Math.hypot(dx, dy) > 2) moved = true;
      globeGroup.rotation.y += dx * 0.0065;
      globeGroup.rotation.x = Math.max(-0.95, Math.min(0.95, globeGroup.rotation.x + dy * 0.0055));
      prevX = e.clientX;
      prevY = e.clientY;
      tooltipEl.classList.remove('visible');
      return;
    }

    if (!inside) {
      if (hoveredDest) {
        hoveredDest = null;
        tooltipEl.classList.remove('visible');
        hideHoverArc();
        updatePinStyles();
      }
      return;
    }

    const hitDest = raycastPins(e.clientX, e.clientY);
    if (hitDest) {
      if (!hoveredDest || hoveredDest.id !== hitDest.id) {
        hoveredDest = hitDest;
        updateTooltipContent(tooltipEl, hitDest, origins, getFromCity);
        showHoverArc(hitDest);
        updatePinStyles();
      }
      positionTooltip(tooltipEl, stageEl, e.clientX - r.left, e.clientY - r.top);
      tooltipEl.classList.add('visible');
      stageEl.style.cursor = 'pointer';
    } else if (hoveredDest) {
      hoveredDest = null;
      tooltipEl.classList.remove('visible');
      hideHoverArc();
      stageEl.style.cursor = 'grab';
      updatePinStyles();
    } else {
      stageEl.style.cursor = 'grab';
    }
  };

  const onPointerUp = (e) => {
    if (dragging && !moved) {
      const hitDest = raycastPins(e.clientX, e.clientY);
      if (hitDest) {
        activeDestId = hitDest.id;
        targetRot = getTargetRotation(hitDest.coords.lat, hitDest.coords.lon);
        updatePinStyles();
        onSelectDestination?.(hitDest, 'pin');
      }
    }
    dragging = false;
    stageEl.style.cursor = hoveredDest ? 'pointer' : 'grab';
  };

  const onPointerLeave = () => {
    hoveredDest = null;
    tooltipEl.classList.remove('visible');
    hideHoverArc();
    parallaxX = 0;
    parallaxY = 0;
    updatePinStyles();
  };

  const onResize = () => {
    if (!stageEl.isConnected) return;
    const r = stageEl.getBoundingClientRect();
    const w = Math.max(240, r.width);
    const h = Math.max(240, r.height);
    camera.aspect = w / h;
    baseCameraZ = computeCameraZ(camera.aspect);
    camera.position.z = baseCameraZ;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
  };

  const onVisibility = () => {
    isDocVisible = !document.hidden;
    if (isDocVisible && isVisible) startLoop();
  };

  stageEl.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  stageEl.addEventListener('pointerleave', onPointerLeave);
  document.addEventListener('visibilitychange', onVisibility);

  let ro = null;
  if ('ResizeObserver' in window) {
    ro = new ResizeObserver(() => onResize());
    ro.observe(stageEl);
  } else {
    window.addEventListener('resize', onResize);
  }

  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((en) => en.isIntersecting);
        if (isVisible) startLoop();
      },
      { threshold: 0.05 }
    );
    io.observe(stageEl);
  }

  startLoop();

  return {
    focusDestination(dest) {
      if (!dest) return;
      activeDestId = dest.id;
      targetRot = getTargetRotation(dest.coords.lat, dest.coords.lon);
      updatePinStyles();
      startLoop();
    },
    destroy() {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      io?.disconnect();
      ro?.disconnect();
      window.removeEventListener('resize', onResize);
      stageEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      stageEl.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);

      // Dispose GPU resources cleanly
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      loadedTextures.forEach((t) => t.dispose());
      fallbackTexture?.dispose();
      loaderEl.remove();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}

/**
 * Mounts the complete 3D Globe Hero (typewriter, Surprise Me, lazy WebGL + 2D fallback).
 * Returns a cleanup controller with `destroy()`.
 */
export function mountGlobeHero(heroEl, { destinations, origins, getFromCity, onSelectDestination }) {
  const typewriterEl = heroEl.querySelector('#hero-typewriter');
  const stageEl = heroEl.querySelector('#globe-stage');
  const tooltipEl = heroEl.querySelector('#globe-tooltip');
  const surpriseBtn = heroEl.querySelector('#surprise-me-btn');
  const badgeEl = heroEl.querySelector('#globe-mode-badge');

  const stopTypewriter = startTypewriter(typewriterEl, destinations);

  let controller = null;
  let destroyed = false;
  let initialized = false;
  let lazyObserver = null;
  let lastSurpriseId = null;

  const startEngine = async () => {
    if (initialized || destroyed || !stageEl || !stageEl.isConnected) return;
    initialized = true;

    const useWebGL = hasWebGLSupport();
    if (useWebGL) {
      try {
        controller = await init3DGlobe({
          stageEl,
          tooltipEl,
          destinations,
          origins,
          getFromCity,
          onSelectDestination
        });
      } catch {
        controller = null;
      }
    }

    if (!controller && !destroyed && stageEl.isConnected) {
      controller = init2DFallback({
        stageEl,
        tooltipEl,
        badgeEl,
        destinations,
        origins,
        getFromCity,
        onSelectDestination
      });
    }
  };

  // Lazy-init WebGL when hero enters viewport
  if ('IntersectionObserver' in window && stageEl) {
    lazyObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          lazyObserver.disconnect();
          lazyObserver = null;
          if ('requestIdleCallback' in window) {
            window.requestIdleCallback(() => startEngine(), { timeout: 250 });
          } else {
            window.setTimeout(startEngine, 0);
          }
        }
      },
      { rootMargin: '80px', threshold: 0.01 }
    );
    lazyObserver.observe(stageEl);
  } else {
    window.setTimeout(startEngine, 0);
  }

  // "Surprise Me" random destination spin
  const handleSurprise = () => {
    if (!destinations.length) return;
    const pool = destinations.filter((d) => d.id !== lastSurpriseId);
    const pick = pool[Math.floor(Math.random() * pool.length)] || destinations[0];
    lastSurpriseId = pick.id;
    controller?.focusDestination(pick);
    onSelectDestination?.(pick, 'surprise');
  };

  surpriseBtn?.addEventListener('click', handleSurprise);

  return {
    destroy() {
      destroyed = true;
      stopTypewriter();
      lazyObserver?.disconnect();
      surpriseBtn?.removeEventListener('click', handleSurprise);
      controller?.destroy();
    }
  };
}
