let weavingDraft;
const w = 700;
const h = 700;

// ---- Grid size -------------------------------------------------------------
const nbThreads = 9;   // columns (warp threads)  -> grid width
const lengthDraw = 12; // rows (weft picks)       -> grid height
const nbOfShafts = 4;
const nbTieups = 4;

// Cells are sized so that everything fits in the canvas:
// width  = threads + tie-up columns (4) + 3 gutters
// height = picks + shafts (4) + 3 gutters
const cellSize = Math.floor(Math.min(
	w / (nbThreads + nbTieups + 3),
	h / (lengthDraw + nbOfShafts + 3)
));
const padding = cellSize;

// ---- Stability of the pattern ---------------------------------------------
// 1) ZONES: named places (parks, etc.), each drawn as a polygon of [lat, lon] points.
//    Every click inside a polygon gives that zone's own pattern, wherever in the
//    zone you click. `seed` is the point the pattern is calculated from.
//    A zone can also have a `bitmap` to show a picture instead.
//    To add a place, add another entry (a click is assigned to the first
//    polygon that contains it).
const zones = [
	{
		name: 'Parque de Santo António',
		seed: [40.63765, -8.65535],
		// A red message and a barely visible link shown under the grid while this zone is selected
		button: {
			title: 'Parabéns.',
			message: 'Voltem à vossa base para receberem a última peça.',
			label: 'Presente de Natal',
			url: 'https://push.fm/fl/55vvt6ko',
		},
		// A picture instead of a woven pattern: 9 columns x 12 rows, '#' = red (a paper clip)
		bitmap: [
			'.#####...',
			'#.....#..',
			'#.....#..',
			'#.....#..',
			'#.#...#.#',
			'#.#...#.#',
			'#.#...#.#',
			'#.#...#.#',
			'#.#...#.#',
			'#..###..#',
			'#.......#',
			'.#######.',
		],
		polygon: [
			[40.639321, -8.656224], [40.638792, -8.65706], [40.638572, -8.656803], [40.638361, -8.65691],
			[40.638108, -8.656706], [40.638051, -8.656578], [40.637815, -8.656374], [40.637506, -8.655955],
			[40.637254, -8.655827], [40.636969, -8.655494], [40.636928, -8.655333], [40.637099, -8.655119],
			[40.637099, -8.655001], [40.636781, -8.654625], [40.636553, -8.654818], [40.636407, -8.654475],
			[40.636415, -8.65425], [40.636627, -8.654003], [40.636928, -8.653509], [40.637001, -8.653488],
			[40.637335, -8.653788], [40.637612, -8.653895], [40.638157, -8.65426], [40.638312, -8.654292],
			[40.638638, -8.654582], [40.638727, -8.654872], [40.638817, -8.655001], [40.638857, -8.655601],
			[40.638817, -8.655784], [40.63898, -8.655966], [40.639305, -8.656138]
		]
	},
	{
		name: 'Parque Infante D. Pedro',
		seed: [40.63624, -8.65312],
		polygon: [
			[40.637009, -8.653187], [40.63692, -8.653477], [40.636537, -8.654078], [40.636032, -8.654636],
			[40.635926, -8.654679], [40.635878, -8.654797], [40.635682, -8.654915], [40.635389, -8.654657],
			[40.635357, -8.654518], [40.635194, -8.654378], [40.635145, -8.65426], [40.634607, -8.65381],
			[40.634518, -8.653799], [40.634005, -8.653413], [40.633899, -8.653177], [40.633964, -8.652919],
			[40.634062, -8.652855], [40.634209, -8.652511], [40.634209, -8.652383], [40.634119, -8.652275],
			[40.634298, -8.651492], [40.634738, -8.650741], [40.634835, -8.65072], [40.634892, -8.650891],
			[40.635438, -8.651546], [40.636065, -8.652436], [40.636439, -8.652737], [40.636521, -8.652715],
			[40.636586, -8.652844]
		]
	},
];

// 2) GRID: everything outside the zones is snapped to squares of this many degrees.
//    0.01 ~ 1 km, 0.005 ~ 500 m, 0.05 ~ 5 km. Smaller = more variation.
const precision = 0.01;

// Number of base-4 digits used for the pattern. The LAST (finest) digits are
// kept, so even close-by zone seeds give different patterns.
const nbDigits = 8;
const zoneStep = 0.00001; // zone seeds are read at ~1 m resolution

const gps = [61.235148, 21.481852]; // Onkalo

function setup() {
	const canvas = createCanvas(w, h);
	canvas.parent('canvas-container');
	weavingDraft = new WeavingDraft(nbThreads, nbTieups, lengthDraw, cellSize);
	loadCoordinates(gps);
	weavingDraft.draw();
	initMap();

	describe('An clickable world map on the right and the corresponding weaving pattern on the left. The weaving pattern is calculated at every click of the mouse on the map, using the lattitude and longitude of each coordinate', FALLBACK);
}

function mousePressed() {
	weavingDraft.mousePressed(mouseX, mouseY);
	weavingDraft.draw();
}

// True if the point (lat, lon) is inside the polygon (ray casting)
function pointInPolygon(lat, lon, polygon) {
	let inside = false;
	for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
		const [latI, lonI] = polygon[i];
		const [latJ, lonJ] = polygon[j];
		if ((lonI > lon) !== (lonJ > lon)
            && lat < (latJ - latI) * (lon - lonI) / (lonJ - lonI) + latI) {
			inside = !inside;
		}
	}

	return inside;
}

// Returns the zone that contains the point, or null
function findZone(lat, lon) {
	return zones.find(zone => pointInPolygon(lat, lon, zone.polygon)) || null;
}

function loadCoordinates(gps) {
	let lat = gps[0];
	let lon = gps[1];
	let step = precision;

	// Inside a zone: use the zone's seed point, so the whole zone shares one pattern
	const zone = findZone(lat, lon);
	if (zone) {
		[lat, lon] = zone.seed;
		step = zoneStep;
	}
	console.log('Zone: ' + (zone ? zone.name : '(none, using ' + precision + '° grid)'));

	// Shift to positive ranges (lat 0..180, long 0..360), snap to the step size
	const latUnits = Math.floor((lat + 90) / step);
	const longUnits = Math.floor((lon + 180) / step);

	// Fixed-width base-4 digits; keep the last nbDigits (the finest ones)
	const latBase4 = toBaseN(latUnits, nbOfShafts, 16).slice(-nbDigits);
	const longBase4 = toBaseN(longUnits, nbOfShafts, 16).slice(-nbDigits);

	latitude2Thread(latBase4);
	longitude2Tread(longBase4);
	straightTieUp();

	// A zone with a bitmap shows that picture instead of the woven pattern
	weavingDraft.stencil = (zone && zone.bitmap) || null;

	weavingDraft.updateDrawdown();

	// Show the zone's button under the grid (if it has one), hide it otherwise
	updateZoneButton(zone && zone.button);
}

// Shows a red message and an almost invisible link under the grid,
// or hides them when `button` is falsy
function updateZoneButton(button) {
	let box = document.getElementById('zone-egg');
	if (!button) {
		if (box) box.style.display = 'none';

		return;
	}

	if (!box) {
		box = document.createElement('div');
		box.id = 'zone-egg';
		box.innerHTML = '<p id="zone-title"></p><p id="zone-message"></p><a id="zone-button" target="_blank" rel="noopener noreferrer"></a>';
		document.getElementById('canvas-container').appendChild(box);
	}

	document.getElementById('zone-title').textContent = button.title || '';
	document.getElementById('zone-message').textContent = button.message || '';
	const link = document.getElementById('zone-button');
	link.textContent = button.label;
	link.href = button.url;
	box.style.display = 'flex';
}

function latitude2Thread(l) {
	const mirror = [...l].reverse();
	const lat = [...l, ...mirror];

	for (let i = 0; i < nbOfShafts; i++) {
		for (let j = 0; j < nbThreads; j++) {
			const baseNDigit = lat[j % lat.length];
			weavingDraft.threading.cells[j][i] = (i === baseNDigit);
		}
	}
}

function longitude2Tread(l) {
	const mirror = [...l].reverse();
	const long = [...l, ...mirror];

	for (let i = 0; i < nbTieups; i++) {
		for (let j = 0; j < lengthDraw; j++) {
			const baseNDigit = long[j % long.length];
			weavingDraft.treadling.cells[i][j] = (i === baseNDigit);
		}
	}
}

function straightTieUp() {
	for (let i = 0; i < nbTieups; i++) {
		for (let j = 0; j < nbTieups; j++) {
			weavingDraft.tieup.cells[i][j] = (i === j);
		}
	}
}

function initMap() {
	// Load the map
	const map = L.map('map').setView(gps, 10);
	L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/{style}/MapServer/tile/{z}/{y}/{x}', {
		style: 'World_Street_Map',
	}).addTo(map);

	// Add a map click function to load the coordinates in p5.js
	map.on('click', e => {
		const {adjustedLatitude, adjustedLongitude} = adjustCoordinatesPrecision(e.latlng.lat, e.latlng.lng);
		console.log('Lat, Lon : ' + adjustedLatitude + ', ' + adjustedLongitude);

		const gps = [adjustedLatitude, adjustedLongitude];
		loadCoordinates(gps);
		weavingDraft.draw();
	});
}

// Converts a number to an array of base-N digits, left-padded with zeros to `length`
function toBaseN(number, base, length = 0) {
	return number.toString(base).padStart(length, '0').split('').map(digit => parseInt(digit, base));
}

function adjustCoordinatesPrecision(latitude, longitude) {
	const adjustedLatitude = parseFloat(latitude.toFixed(6));
	const adjustedLongitude = parseFloat(longitude.toFixed(6));

	return {adjustedLatitude, adjustedLongitude};
}
