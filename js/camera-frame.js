'use strict';

window.MedAlertCameraFrame = (() => {
  function edgePair(profile, span) {
    const average = profile.reduce((sum, value) => sum + value, 0) / profile.length;
    const peaks = [];
    for (let i = 2; i < profile.length - 2; i++) {
      if (profile[i] >= Math.max(span * .08, average * 1.8) &&
          profile[i] >= profile[i - 1] && profile[i] > profile[i + 1]) peaks.push(i);
    }
    peaks.sort((a, b) => profile[b] - profile[a]);
    let best = null;
    let score = 0;
    for (const a of peaks.slice(0, 8)) {
      for (const b of peaks.slice(0, 8)) {
        if (b - a < profile.length * .2) continue;
        const strength = Math.min(profile[a], profile[b]) * (b - a) ** .3;
        if (strength > score) {
          best = [a, b];
          score = strength;
        }
      }
    }
    return best;
  }

  function inspect({ data, width, height }) {
    const gray = new Uint8Array(width * height);
    let total = 0;
    let highlights = 0;
    for (let i = 0; i < gray.length; i++) {
      const offset = i * 4;
      const value = (data[offset] * 54 + data[offset + 1] * 183 + data[offset + 2] * 19) >> 8;
      gray[i] = value;
      total += value;
      if (value >= 249) highlights++;
    }
    const light = total / gray.length;
    const columns = new Uint16Array(width);
    const rows = new Uint16Array(height);
    let texture = 0;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const i = y * width + x;
        if (Math.abs(gray[i + 1] - gray[i - 1]) > 26) columns[x]++;
        if (Math.abs(gray[i + width] - gray[i - width]) > 26) rows[y]++;
        texture += Math.abs(4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - width] - gray[i + width]);
      }
    }
    const x = edgePair(columns, height);
    const y = edgePair(rows, width);
    let bounds = null;
    if (x && y) {
      let left = 0, right = 0, top = 0, bottom = 0;
      for (let row = y[0]; row <= y[1]; row++) {
        left += Math.abs(gray[row * width + x[0] + 1] - gray[row * width + x[0] - 1]) > 26;
        right += Math.abs(gray[row * width + x[1] + 1] - gray[row * width + x[1] - 1]) > 26;
      }
      for (let col = x[0]; col <= x[1]; col++) {
        top += Math.abs(gray[(y[0] + 1) * width + col] - gray[(y[0] - 1) * width + col]) > 26;
        bottom += Math.abs(gray[(y[1] + 1) * width + col] - gray[(y[1] - 1) * width + col]) > 26;
      }
      if (Math.min(left, right) > (y[1] - y[0]) * .32 && Math.min(top, bottom) > (x[1] - x[0]) * .32) {
        bounds = [x[0] / width, y[0] / height, x[1] / width, y[1] / height];
      }
    }
    return {
      bounds,
      dark: light < 56,
      glare: highlights / gray.length > .045 && light > 65,
      lowDetail: texture / gray.length < 3.5
    };
  }

  return { inspect };
})();
