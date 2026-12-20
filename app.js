/* The cloud has a floor: a symbolic-realism webmap of cobalt mining at Kolwezi, DR Congo.
 *
 * Realism: Sentinel-2 true-colour rasters (2017 and 2025) draped on terrain.
 * Symbols: a small set of outlines and fills that each carry one meaning.
 *   orange = extraction (mined ground), red = homes lost, cyan = water, white dashed = tailings.
 * No API key is needed: the imagery is in img/, the terrain comes from the public AWS Terrain Tiles.
 */

// Corner coordinates of the two image overlays (top-left, top-right, bottom-right, bottom-left).
const FRAME = [[25.33, -10.65], [25.56, -10.65], [25.56, -10.80], [25.33, -10.80]];
const CONTEXT = [[25.25, -10.58], [25.65, -10.58], [25.65, -10.82], [25.25, -10.82]];

const COLORS = { extract: '#f0b36e', loss: '#ff4d3d', water: '#49e0ff' };

// The raster is evidence, so it stays readable, but it is toned down so the symbols lead.
const IMAGE_PAINT = {
  'raster-saturation': -0.45,
  'raster-brightness-max': 0.78,
  'raster-contrast': 0.06,
  'raster-fade-duration': 0,
};

function baseStyle(year) {
  return {
    version: 8,
    sources: {
      context: { type: 'image', url: 'img/context-2025.jpg', coordinates: CONTEXT },
      s2: { type: 'image', url: `img/s2-${year}.jpg`, coordinates: FRAME },
      dem: {
        type: 'raster-dem',
        tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        encoding: 'terrarium', tileSize: 256, maxzoom: 14,
        attribution: 'Terrain: <a href="https://registry.opendata.aws/terrain-tiles/">AWS Terrain Tiles</a>',
      },
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#14110f' } },
      // The wider 40 m context sits darker, so the 10 m study frame reads as the subject.
      { id: 'context', type: 'raster', source: 'context',
        paint: { ...IMAGE_PAINT, 'raster-saturation': -0.7, 'raster-brightness-max': 0.45 } },
      { id: 's2', type: 'raster', source: 's2', paint: { ...IMAGE_PAINT } },
    ],
    terrain: { source: 'dem', exaggeration: 1.6 },
  };
}

const START = { center: [25.445, -10.725], zoom: 11.9, pitch: 35, bearing: 0 };

const map = new maplibregl.Map({
  container: 'map', style: baseStyle(2025), ...START,
  maxBounds: [[25.18, -10.9], [25.72, -10.5]], maxPitch: 70, attributionControl: false,
  scrollZoom: false, // the mouse wheel scrolls the story, not the map
});
map.addControl(new maplibregl.AttributionControl({
  compact: true,
  customAttribution: 'Contains modified Copernicus Sentinel data 2017, 2025',
}));
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');

// The 2017 map sits underneath and follows the main map; the swipe reveals it on the left.
const before = new maplibregl.Map({
  container: 'map-before', style: baseStyle(2017), ...START, interactive: false, attributionControl: false,
});
map.on('move', () => before.jumpTo({
  center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing(),
}));

/* ---------- symbols ---------- */

function hatchImage(color) {
  const s = 16, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,77,61,0.18)';
  g.fillRect(0, 0, s, s);
  g.strokeStyle = color; g.lineWidth = 3;
  for (const o of [-s, 0, s]) { g.beginPath(); g.moveTo(o, s); g.lineTo(o + s, 0); g.stroke(); }
  return g.getImageData(0, 0, s, s);
}

// A 300 m square of 10 m cells: one cell is roughly one Sentinel-2 pixel.
const GRID_CENTER = [25.4905, -10.7155];
function pixelGrid() {
  const [lon0, lat0] = GRID_CENTER, half = 150, step = 10;
  const dLat = 1 / 110574, dLon = 1 / (111320 * Math.cos(lat0 * Math.PI / 180));
  const lines = [];
  for (let m = -half; m <= half; m += step) {
    lines.push([[lon0 - half * dLon, lat0 + m * dLat], [lon0 + half * dLon, lat0 + m * dLat]]);
    lines.push([[lon0 + m * dLon, lat0 - half * dLat], [lon0 + m * dLon, lat0 + half * dLat]]);
  }
  const cell = [[lon0, lat0], [lon0 + step * dLon, lat0], [lon0 + step * dLon, lat0 + step * dLat],
    [lon0, lat0 + step * dLat], [lon0, lat0]];
  return {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: { kind: 'grid' }, geometry: { type: 'MultiLineString', coordinates: lines } },
      { type: 'Feature', properties: { kind: 'cell' }, geometry: { type: 'Polygon', coordinates: [cell] } },
    ],
  };
}

// Out of frame: two dashed routes leaving the study area toward export ports.
const ROUTES = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { name: 'east' },
      geometry: { type: 'LineString', coordinates: [[25.475, -10.728], [25.63, -10.705]] } },
    { type: 'Feature', properties: { name: 'south' },
      geometry: { type: 'LineString', coordinates: [[25.475, -10.735], [25.60, -10.83]] } },
  ],
};

map.on('load', async () => {
  map.addImage('hatch', hatchImage(COLORS.loss), { pixelRatio: 2 });
  const [features, disturbed] = await Promise.all([
    fetch('data/features.geojson').then(r => r.json()),
    fetch('data/disturbed-2025.geojson').then(r => r.json()),
  ]);
  map.addSource('features', { type: 'geojson', data: features });
  map.addSource('disturbed', { type: 'geojson', data: disturbed });
  map.addSource('grid', { type: 'geojson', data: pixelGrid() });
  map.addSource('routes', { type: 'geojson', data: ROUTES });

  // Orange: bare, mined ground. A thin fill plus a soft glow line keeps the pit texture visible.
  map.addLayer({ id: 'disturbed-fill', type: 'fill', source: 'disturbed',
    paint: { 'fill-color': 'rgba(255,214,170,0.10)' } });
  map.addLayer({ id: 'disturbed-glow', type: 'line', source: 'disturbed',
    paint: { 'line-color': COLORS.extract, 'line-width': 6, 'line-opacity': 0.18, 'line-blur': 4 } });
  map.addLayer({ id: 'disturbed-line', type: 'line', source: 'disturbed',
    paint: { 'line-color': COLORS.extract, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1.2, 15, 2.4] } });

  // Red hatch: land that looked built-up in 2017 and is pit in 2025. The only red on the map.
  map.addLayer({ id: 'taken-fill', type: 'fill', source: 'features', filter: ['==', ['get', 'kind'], 'taken'],
    paint: { 'fill-pattern': 'hatch' } });
  map.addLayer({ id: 'taken-line', type: 'line', source: 'features', filter: ['==', ['get', 'kind'], 'taken'],
    paint: { 'line-color': COLORS.loss, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1.5, 15, 3] } });

  // Cyan: water, and nothing else.
  map.addLayer({ id: 'pond-fill', type: 'fill', source: 'features', filter: ['==', ['get', 'kind'], 'pond'],
    paint: { 'fill-color': COLORS.water, 'fill-opacity': 0.16 } });
  map.addLayer({ id: 'pond-line', type: 'line', source: 'features', filter: ['==', ['get', 'kind'], 'pond'],
    paint: { 'line-color': COLORS.water, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1.5, 15, 3] } });

  map.addLayer({ id: 'tailings-line', type: 'line', source: 'features', filter: ['==', ['get', 'kind'], 'tailings'],
    paint: { 'line-color': '#ffffff', 'line-width': 1.6, 'line-dasharray': [3, 2] } });

  map.addLayer({ id: 'routes', type: 'line', source: 'routes', layout: { visibility: 'none', 'line-cap': 'round' },
    paint: { 'line-color': COLORS.extract, 'line-width': 3, 'line-dasharray': [2, 1.5] } });

  map.addLayer({ id: 'grid-cell', type: 'fill', source: 'grid', filter: ['==', ['get', 'kind'], 'cell'],
    layout: { visibility: 'none' }, paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.75 } });
  map.addLayer({ id: 'grid-line', type: 'line', source: 'grid', filter: ['==', ['get', 'kind'], 'grid'],
    layout: { visibility: 'none' }, paint: { 'line-color': '#ffffff', 'line-width': 0.6, 'line-opacity': 0.55 } });

  addLabels(features);
  addPopups();
  document.body.classList.add('cover-on');
  go(0, true);
  startScroll();
});

/* ---------- labels (HTML markers, so no glyph server is needed) ---------- */

const labels = [];
function label(lnglat, text, cls, stops) {
  const el = document.createElement('div');
  el.className = 'lbl ' + (cls || '');
  el.textContent = text;
  const m = new maplibregl.Marker({ element: el }).setLngLat(lnglat).addTo(map);
  labels.push({ el, stops });
  return m;
}
function addLabels(features) {
  const taken = features.features.find(f => f.properties.kind === 'taken');
  const tc = centroid(taken.geometry);
  label([25.505, -10.71], 'KOLWEZI', 'city', [0, 1, 2, 3, 5]);
  label([25.40, -10.70], 'Industrial mine belt', '', [0, 1, 3]);
  label([tc[0], tc[1] + 0.006], 'Homes → pit', 'loss', [0, 2]);
  label([25.452, -10.7005], 'Turquoise process ponds', 'water', [3]);
  label([25.395, -10.764], 'Tailings dam, green water', 'water', [3]);
  label([GRID_CENTER[0] + 0.0004, GRID_CENTER[1] + 0.0018], '1 pixel = 10 × 10 m', 'note', [4]);
  label([25.505, -10.765], 'Airport', '', [0, 5]);
  label([25.60, -10.698], 'to Dar es Salaam →', 'note', [5]);
  label([25.585, -10.83], 'to Durban ↘', 'note', [5]);
}
function centroid(g) {
  const rings = g.type === 'Polygon' ? [g.coordinates[0]] : g.coordinates.map(p => p[0]);
  let x = 0, y = 0, n = 0;
  rings.forEach(r => r.forEach(([a, b]) => { x += a; y += b; n++; }));
  return [x / n, y / n];
}

function addPopups() {
  const text = {
    taken: 'Built-up in July 2017, inside an open pit by July 2025. Hand-digitised from Sentinel-2, about 10 m accuracy.',
    pond: 'Bright turquoise or green water inside a mine footprint. Probably process or tailings water. This is judged by colour, not by sampling.',
    tailings: 'White deposit, probably tailings or stockpiled material.',
  };
  for (const id of ['taken-fill', 'pond-fill']) {
    map.on('click', id, e => {
      const k = e.features[0].properties.kind;
      new maplibregl.Popup({ closeButton: false }).setLngLat(e.lngLat)
        .setHTML(`<b>${e.features[0].properties.name}</b><br>${text[k]}`).addTo(map);
    });
    map.on('mouseenter', id, () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; });
  }
}

/* ---------- swipe ---------- */

const swipe = document.getElementById('swipe');
const stage = document.getElementById('stage');
const mapEl = document.getElementById('map');
let swipeX = 0.5;
function setSwipe(x) {
  swipeX = Math.min(0.95, Math.max(0.05, x));
  swipe.style.left = (swipeX * 100) + '%';
  mapEl.style.clipPath = `inset(0 0 0 ${swipeX * stage.clientWidth}px)`;
}
function showSwipe(on) {
  swipe.hidden = !on;
  document.getElementById('map-before').classList.toggle('show', on);
  if (on) { before.resize(); setSwipe(swipeX); } else { mapEl.style.clipPath = ''; }
}
let dragging = false;
swipe.querySelector('.handle').addEventListener('pointerdown', e => { dragging = true; e.target.setPointerCapture(e.pointerId); });
window.addEventListener('pointerup', () => { dragging = false; });
window.addEventListener('pointermove', e => {
  if (!dragging) return;
  const r = stage.getBoundingClientRect();
  setSwipe((e.clientX - r.left) / r.width);
});
swipe.querySelector('.handle').addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') setSwipe(swipeX - 0.05);
  if (e.key === 'ArrowRight') setSwipe(swipeX + 0.05);
});
window.addEventListener('resize', () => { if (!swipe.hidden) setSwipe(swipeX); });

/* ---------- story ---------- */

const figure = '<svg viewBox="0 0 12 22"><circle cx="6" cy="3.2" r="2.8" fill="#e8a15a"/><path d="M1.5 8.5h9l-1.2 6.5H8.2L7.6 21.5H4.4L3.8 15H2.7z" fill="#e8a15a"/></svg>';

// Each stop sets the camera, which symbol groups are emphasised, and the panel text.
// `show` lists the symbol groups at full strength; the others fade but stay visible.
const STOPS = [
  {
    camera: { center: [25.445, -10.725], zoom: 11.9, pitch: 35, bearing: 0 },
    show: ['disturbed', 'taken', 'pond', 'tailings'],
  },
  {
    camera: { center: [25.40, -10.72], zoom: 12.7, pitch: 55, bearing: -20 },
    show: ['disturbed'], swipe: true, side: 'right',
  },
  {
    camera: { center: [25.449, -10.727], zoom: 13.8, pitch: 25, bearing: 0 },
    swipeAt: 0.27,
    side: 'right',
    show: ['taken'], swipe: true,
  },
  {
    camera: { center: [25.418, -10.735], zoom: 12.5, pitch: 30, bearing: 0 },
    show: ['pond', 'tailings'],
  },
  {
    camera: { center: [GRID_CENTER[0] + 0.0004, GRID_CENTER[1]], zoom: 16.6, pitch: 0, bearing: 0 },
    show: ['grid'], grid: true,
  },
  {
    camera: { center: [25.48, -10.73], zoom: 11.2, pitch: 0, bearing: 0 },
    show: ['disturbed', 'routes'], routes: true,
  },
];

const GROUPS = {
  disturbed: ['disturbed-fill', 'disturbed-glow', 'disturbed-line'],
  taken: ['taken-fill', 'taken-line'],
  pond: ['pond-fill', 'pond-line'],
  tailings: ['tailings-line'],
};
const FULL = {
  'disturbed-fill': ['fill-opacity', 1], 'disturbed-glow': ['line-opacity', 0.18], 'disturbed-line': ['line-opacity', 1],
  'taken-fill': ['fill-opacity', 1], 'taken-line': ['line-opacity', 1],
  'pond-fill': ['fill-opacity', 0.16], 'pond-line': ['line-opacity', 1], 'tailings-line': ['line-opacity', 1],
};

let current = -1;
function go(i, instant) {
  if (i === current) return;
  current = i;
  const s = STOPS[current];

  // Emphasis: the active groups at full strength, the rest faded to about a quarter.
  for (const [g, ids] of Object.entries(GROUPS)) {
    const on = s.show.includes(g);
    for (const id of ids) {
      const [prop, full] = FULL[id];
      map.setPaintProperty(id, prop, on ? full : full * 0.25);
    }
  }
  map.setLayoutProperty('grid-line', 'visibility', s.grid ? 'visible' : 'none');
  map.setLayoutProperty('grid-cell', 'visibility', s.grid ? 'visible' : 'none');
  map.setLayoutProperty('routes', 'visibility', s.routes ? 'visible' : 'none');
  // Up close, show the pixels as square pixels: that is the point of the labour stop.
  map.setPaintProperty('s2', 'raster-resampling', s.grid ? 'nearest' : 'linear');
  labels.forEach(l => { l.el.style.display = l.stops.includes(current) ? '' : 'none'; });

  // Keep the subject clear of the floating card.
  const w = window.innerWidth > 720 ? Math.min(480, window.innerWidth * 0.4) : 0;
  // Put the swipe line through the subject, i.e. the middle of the area the card leaves free.
  if (s.swipeAt) swipeX = s.swipeAt;
  else if (s.swipe) swipeX = s.side === 'right' ? (window.innerWidth - w) / 2 / window.innerWidth
                                           : (window.innerWidth + w) / 2 / window.innerWidth;
  showSwipe(!!s.swipe);
  const padding = s.side === 'right' ? { right: w, left: 0, top: 0, bottom: 0 } : { left: w, right: 0, top: 0, bottom: 0 };
  const cam = { ...s.camera, padding };
  if (instant) map.jumpTo(cam); else map.flyTo({ ...cam, duration: 2000, essential: true });
}

// Scroll-driven: whichever story section is mostly in view sets the map.
function startScroll() {
  const steps = [...document.querySelectorAll('.step')];
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      document.body.classList.toggle('cover-on', e.target.classList.contains('cover'));
      go(+e.target.dataset.stop);
    });
  }, { rootMargin: '-45% 0px -45% 0px' });
  steps.forEach(st => io.observe(st));
}

document.getElementById('iso').innerHTML = figure.repeat(20);
