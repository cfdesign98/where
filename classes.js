/* global padding */

const PATTERN_COLOR = '#dc0600'; // colour of the raised threads in the drawdown
const showInputGrids = false;    // true = also show the orange threading / tie-up / treadling grids
const rotateGrid = true;          // true = show the drawdown turned -90° (counter-clockwise); only used while the input grids are hidden

class WeavingDraft {
	constructor(nbThreads, nbTieups, lengthDraw, cellSize) {
		// Define grid sizes, positions, and offsets
		this.threading = new Grid(nbThreads, 4, cellSize, 'threading', padding, padding);
		this.tieup = new Grid(4, nbTieups, cellSize, 'tieUp', nbThreads * cellSize + 2 * padding, padding);
		this.treadling = new Grid(4, lengthDraw, cellSize, 'treadling', nbThreads * cellSize + 2 * padding, 4 * cellSize + 2 * padding);
		// With the input grids hidden, centre the drawdown in the canvas
		const rotated = rotateGrid && !showInputGrids;
		const shownCols = rotated ? lengthDraw : nbThreads;
		const shownRows = rotated ? nbThreads : lengthDraw;
		const ddX = showInputGrids ? padding : (w - shownCols * cellSize) / 2;
		const ddY = showInputGrids ? 4 * cellSize + 2 * padding : (h - shownRows * cellSize) / 2;
		this.drawdown = new Grid(nbThreads, lengthDraw, cellSize, 'drawdown', ddX, ddY);
		this.drawdown.rotated = rotated;
	}

	draw() {
		// The threading, tie-up and treadling grids still drive the pattern,
		// but they are hidden. Set showInputGrids to true to see them again.
		if (showInputGrids) {
			this.threading.draw();
			this.tieup.draw();
			this.treadling.draw();
		}
		this.drawdown.draw();
	}

	mousePressed(mouseX, mouseY) {
		// Delegate the mousePressed event to each grid
		if (!showInputGrids
            || (!this.threading.mousePressed(mouseX, mouseY)
            && !this.tieup.mousePressed(mouseX, mouseY)
            && !this.treadling.mousePressed(mouseX, mouseY))) {
			this.drawdown.mousePressed(mouseX, mouseY); // Even if drawdown doesn't toggle cells, it might do something else in the future
		}

		// Update the drawdown after any interaction
		this.updateDrawdown();
	}

    updateDrawdown() {
		// If a stencil (a picture drawn as rows of text, '#' = red) is set,
		// show it instead of the woven pattern
		if (this.stencil) {
			for (let col = 0; col < this.drawdown.cols; col++) {
				for (let row = 0; row < this.drawdown.rows; row++) {
					this.drawdown.cells[col][row] = (this.stencil[row] || '')[col] === '#';
				}
			}

			return;
		}

		// Clear the current drawdown
		this.drawdown.cells.forEach(row => row.fill(false));
		// Iterate through each row in the treadling
		for (let treadlingRow = 0; treadlingRow < this.treadling.rows; treadlingRow++) {
			for (let treadleCol = 0; treadleCol < this.treadling.cols; treadleCol++) {
				// Check if the treadle is pressed
				if (this.treadling.cells[treadleCol][treadlingRow]) {
					// For each pressed treadle, look up the tie-up to see which shafts are lifted
					for (let shaft = 0; shaft < this.tieup.rows; shaft++) {
						if (this.tieup.cells[treadleCol][shaft]) {
							// For each lifted shaft, find the corresponding warp threads in the threading
							for (let threadingCol = 0; threadingCol < this.threading.cols; threadingCol++) {
								if (this.threading.cells[threadingCol][shaft]) {
									// Mark the intersection of the lifted warp and the current weft as weft-dominant (black)
									this.drawdown.cells[threadingCol][treadlingRow] = true;
								}
							}
						}
					}
				}
			}
		}
	}
}

class Grid {
	constructor(cols, rows, cellSize, type, xOffset, yOffset) {
		this.cols = cols;
		this.rows = rows;
		this.cellSize = cellSize;
		this.type = type; // "tieUp", "threading", "treadling", "drawdown"
		this.xOffset = xOffset;
		this.yOffset = yOffset;
		this.cells = new Array(cols).fill(null).map(() => new Array(rows).fill(false));
	}

	draw() {
		for (let i = 0; i < this.cols; i++) {
			for (let j = 0; j < this.rows; j++) {
				// Rotated -90°: row j becomes the column, column i counts up from the bottom
				const x = this.xOffset + (this.rotated ? j : i) * this.cellSize;
				const y = this.yOffset + (this.rotated ? this.cols - 1 - i : j) * this.cellSize;

				if (this.type === 'drawdown') {
					stroke('black');

					if(this.cells[i][j]){
						fill(PATTERN_COLOR)
					}
					else{
						fill('#fff')
					}

				} else {
					strokeWeight(0.2);
					stroke('#FF5F1F');

					if(this.cells[i][j]){
						fill('#FF5F1F')
					}
					else{
						fill('#fff')
					}

				}

				rect(x, y, this.cellSize, this.cellSize);
			}
		}
	}

	mousePressed(mouseX, mouseY) {
		// Check if the click is within this grid's bounds
		if (mouseX >= this.xOffset && mouseX <= this.xOffset + this.cols * this.cellSize
            && mouseY >= this.yOffset && mouseY <= this.yOffset + this.rows * this.cellSize) {
			// Calculate the cell indices
			const i = Math.floor((mouseX - this.xOffset) / this.cellSize);
			const j = Math.floor((mouseY - this.yOffset) / this.cellSize);

			// Toggle the cell if the grid is not 'drawdown'
			if (this.type !== 'drawdown') {
				this.toggleCell(i, j);
			}

			return true; // Indicate that the click was handled
		}

		return false; // Click was not within this grid
	}

	toggleCell(i, j) {
		if (i >= 0 && i < this.cols && j >= 0 && j < this.rows) {
			// If the grid is 'treadling' and the cell is about to be set to true (black),
			// clear all other cells in the same row.
			if (this.type === 'treadling' && !this.cells[i][j]) {
				// Clear the entire row
				for (let col = 0; col < this.cols; col++) {
					this.cells[col][j] = false; // Set all cells in this row to false (white)
				}
			}

			// Toggle the target cell
			this.cells[i][j] = !this.cells[i][j];
		}
	}
}
