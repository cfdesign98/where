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
// Coordinates are snapped to a grid of this many degrees before being turned
// into a pattern. Every click inside the same square gives the same pattern.
//   0.01  ~ 1 km   (a park / neighbourhood)
//   0.005 ~ 500 m
//   0.05  ~ 5 km   (a whole town)
// Smaller = more variation, bigger = more stable.
const precision = 0.01;

// Number of base-4 digits needed to represent the snapped coordinate
// (the same count is used for latitude and longitude so patterns stay aligned)
const nbDigits = Math.ceil(Math.log(360 / precision) / Math.log(nbOfShafts));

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

function loadCoordinates(gps) {
	// Shift to positive ranges (lat 0..180, long 0..360), then snap to the
	// coarse grid so nearby points share the same value.
	const latUnits = Math.floor((gps[0] + 90) / precision);
	const longUnits = Math.floor((gps[1] + 180) / precision);

	// Fixed-width base-4 digits, so digit positions never shift
	const latBase4 = toBaseN(latUnits, nbOfShafts, nbDigits);
	const longBase4 = toBaseN(longUnits, nbOfShafts, nbDigits);

	latitude2Thread(latBase4);
	longitude2Tread(longBase4);
	straightTieUp();

	weavingDraft.updateDrawdown();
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
