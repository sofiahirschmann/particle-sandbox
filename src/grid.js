// Uniform spatial hash for broad-phase collision detection.
// Flat typed arrays only (cell heads + linked-list next pointers), so a full
// rebuild each physics step allocates nothing.
export class SpatialGrid {
  constructor(maxParticles) {
    this.cellSize = 1;
    this.cols = 0;
    this.rows = 0;
    this.heads = new Int32Array(0); // index of first particle in each cell, -1 = empty
    this.next = new Int32Array(maxParticles); // next particle in the same cell, -1 = end
  }

  // Reconfigure for the current world size / particle radius. Cheap when
  // dimensions are unchanged; reallocates heads only when the grid grows.
  resize(width, height, cellSize) {
    this.cellSize = cellSize;
    this.cols = Math.max(1, Math.ceil(width / cellSize));
    this.rows = Math.max(1, Math.ceil(height / cellSize));
    const cells = this.cols * this.rows;
    if (this.heads.length < cells) this.heads = new Int32Array(cells);
  }

  build(xs, ys, count) {
    const { heads, next, cellSize, cols, rows } = this;
    heads.fill(-1, 0, cols * rows);
    for (let i = 0; i < count; i++) {
      let cx = (xs[i] / cellSize) | 0;
      let cy = (ys[i] / cellSize) | 0;
      if (cx < 0) cx = 0;
      else if (cx >= cols) cx = cols - 1;
      if (cy < 0) cy = 0;
      else if (cy >= rows) cy = rows - 1;
      const cell = cy * cols + cx;
      next[i] = heads[cell];
      heads[cell] = i;
    }
  }

  // Calls fn(i, j) exactly once per candidate pair: pairs within a cell, plus
  // pairs between each cell and its 4 "forward" neighbors (E, SW, S, SE).
  forEachPair(fn) {
    const { heads, next, cols, rows } = this;
    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        const cell = cy * cols + cx;
        const first = heads[cell];
        if (first === -1) continue;

        // pairs within this cell
        for (let i = first; i !== -1; i = next[i]) {
          for (let j = next[i]; j !== -1; j = next[j]) fn(i, j);
        }

        // pairs against forward neighbors
        const hasE = cx + 1 < cols;
        const hasS = cy + 1 < rows;
        if (hasE) this.pairCells(first, heads[cell + 1], fn);
        if (hasS) {
          const below = cell + cols;
          if (cx > 0) this.pairCells(first, heads[below - 1], fn);
          this.pairCells(first, heads[below], fn);
          if (hasE) this.pairCells(first, heads[below + 1], fn);
        }
      }
    }
  }

  pairCells(firstA, firstB, fn) {
    const { next } = this;
    for (let i = firstA; i !== -1; i = next[i]) {
      for (let j = firstB; j !== -1; j = next[j]) fn(i, j);
    }
  }
}
