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
      geometry: { type: 'LineString', coordinates: [[25.475, -10.728], [25.66, -10.70]] } },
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
  go(0, true);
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
  label([25.625, -10.693], 'to Dar es Salaam →', 'note', [5]);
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
    html: `<h2>A city beside its pits</h2>
      <p>This frame is about 25 × 17 km. Kolwezi's streets fill the east. In the west, the orange line marks ground stripped bare by industrial copper and cobalt mining in July 2025: open pits, waste dumps and tailings.</p>
      <p>The satellite image is the realistic part of the map. It is evidence anyone can check. The coloured symbols are the argument: each colour means one thing.</p>
      <p class="policy">WG2 asks who keeps AI's material costs hidden. Step through the stops to see what this one place shows, and what it can't.</p>`,
  },
  {
    camera: { center: [25.40, -10.72], zoom: 12.7, pitch: 55, bearing: -20 },
    show: ['disturbed'], swipe: true,
    html: `<h2>The mine belt, 2017 → 2025</h2>
      <p>Drag the white handle. The left side shows July 2017 and the right side shows July 2025, so the same pixels show the change without any interpretation.</p>
      <p>Around Kolwezi, Kamoto Copper Company, a joint venture of Glencore's Katanga Mining (75%) and the state miner Gécamines (25%), mines Kamoto, KOV and Mashamba East. Other operators work nearby.</p>
      <p class="policy"><b>Developers:</b> AI and chip companies rarely say which mines their minerals come from. Disclosure down to mine sites like these is the first lever.</p>
      <p class="src">Sources: Copernicus Sentinel-2; Wikipedia, "Kamoto mine".</p>`,
  },
  {
    camera: { center: [25.462, -10.727], zoom: 13.8, pitch: 25, bearing: 0 },
    swipeAt: 0.42,
    show: ['taken'], swipe: true,
    html: `<h2>Where the pit meets the houses</h2>
      <p>The red hatching marks land that looked built-up in 2017 and is inside a pit in 2025, about 1.9 km² by a rough hand count. Swipe to compare.</p>
      <p>Amnesty International and IBGDH (2023) documented forced evictions in Cité Gécamines, a Kolwezi neighbourhood of about 39,000 people beside the COMMUS mine. Some residents found out their homes would be demolished when red crosses appeared on their walls.</p>
      <p class="src">The red area is a reading of the imagery, not a mapped concession boundary.</p>
      <p class="policy"><b>Deployers:</b> companies buying AI capacity can require suppliers to report resettlement and eviction records, not only emissions.</p>`,
  },
  {
    camera: { center: [25.418, -10.735], zoom: 12.5, pitch: 30, bearing: 0 },
    show: ['pond', 'tailings'],
    html: `<h2>Water that changes colour</h2>
      <p>Natural lakes here are dark. The ponds outlined in cyan are bright turquoise or green and sit inside mine footprints, so they are probably process or tailings water.</p>
      <p>The WG2 brief names ecosystem degradation, pollution and water stress as costs of the minerals AI depends on. This is what those words look like from orbit.</p>
      <p class="src">Judged by colour only. A water test would be needed to say what is in them.</p>
      <p class="policy"><b>All actors:</b> environmental reporting for AI should reach back to mine water, not stop at the data centre's own water use.</p>`,
  },
  {
    camera: { center: [GRID_CENTER[0] + 0.0004, GRID_CENTER[1]], zoom: 16.6, pitch: 0, bearing: 0 },
    show: ['grid'], grid: true,
    html: `<h2>Labour you cannot see from orbit</h2>
      <p>Each white square is one 10 × 10 m pixel. An artisanal shaft is often about a metre wide, and the person digging it does not appear in the image at all. So people need a symbol of their own.</p>
      <div class="iso">${figure.repeat(20)}</div>
      <p class="iso-cap">One figure = 100 people. About 2,000 artisanal miners work at Kasulo, a site inside a busy Kolwezi neighbourhood. This block is an ordinary part of the city, not the Kasulo site.</p>
      <p>The OECD estimated in 2020 that 18–30% of Congo's cobalt is mined by hand. In 2022 the US Department of Labor added lithium-ion batteries to its list of goods made with child labour, citing Congo's cobalt.</p>
      <p class="policy"><b>Consumers:</b> a label can only list what the supply chain records. Asking for worker-level traceability is how users put pressure on it.</p>
      <p class="src">Sources: Pact / EGC Kasulo baseline (2021), citing Carter & Sturmes (2020); ABC News (2023).</p>`,
  },
  {
    camera: { center: [25.48, -10.73], zoom: 11.2, pitch: 0, bearing: 0 },
    show: ['disturbed', 'routes'], routes: true,
    html: `<h2>Out of frame</h2>
      <p>The ore and hydroxide leave by road and rail to export ports such as Dar es Salaam and Durban. They are refined abroad and end up in batteries, chips and the backup power of data centres. By then, Kolwezi is invisible.</p>
      <div class="actors">
        <div><b>Developers and subsidiaries:</b> disclose mineral sources to the mine, and publish audits.</div>
        <div><b>Deployers:</b> make supplier labour and resettlement standards part of procurement.</div>
        <div><b>Consumers:</b> ask for, and reward, traceable products.</div>
      </div>
      <p class="src">The arrows show direction only, not exact routes.</p>`,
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

let current = 0;
function go(i, instant) {
  current = Math.max(0, Math.min(STOPS.length - 1, i));
  const s = STOPS[current];
  document.querySelectorAll('#stops li').forEach(li => li.classList.toggle('on', +li.dataset.stop === current));
  document.getElementById('story').innerHTML = s.html;
  document.getElementById('prev').disabled = current === 0;
  document.getElementById('next').disabled = current === STOPS.length - 1;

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
  // Up close, show the pixels as square pixels: that is the point of stop 4.
  map.setPaintProperty('s2', 'raster-resampling', s.grid ? 'nearest' : 'linear');

  document.querySelectorAll('#legend > div[data-k]').forEach(d => {
    const k = d.dataset.k;
    if (k === 'grid') { d.hidden = !s.grid; return; }
    d.classList.toggle('dim', !s.show.includes(k));
  });
  labels.forEach(l => { l.el.style.display = l.stops.includes(current) ? '' : 'none'; });
  document.getElementById('chain').classList.toggle('out', !!s.routes);

  if (s.swipeAt) swipeX = s.swipeAt;
  showSwipe(!!s.swipe);
  if (instant) map.jumpTo(s.camera); else map.flyTo({ ...s.camera, duration: 2200, essential: true });
}

document.querySelectorAll('#stops li').forEach(li => li.addEventListener('click', () => go(+li.dataset.stop)));
document.getElementById('prev').addEventListener('click', () => go(current - 1));
document.getElementById('next').addEventListener('click', () => go(current + 1));
document.addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('#swipe')) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown') go(current + 1);
  if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(current - 1);
});
