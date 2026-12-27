// Place the most constrained pennants first and keep each one close to its
// own settlement. Work in CSS pixels so zoom, device scale and the projection
// cannot change hit testing. The DOM and keyboard order stay geographical.
export function arrange(labels, width, height, reserved = []) {
  const occupied = reserved.slice(),
    output = [];
  const limit = (x, min, max) => Math.max(min, Math.min(x, max));
  const order = labels
    .map((p, i) => ({ ...p, i }))
    .sort((a, b) => b.w - a.w || a.i - b.i);
  for (const label of order) {
    const { x, y, w, h, i } = label;
    let best = Infinity,
      point;
    for (let radius = 0; radius <= height; radius += 3) {
      if (radius * radius > best) break;
      for (const offset of radius ? [radius, -radius] : [0]) {
        const cy = limit(y + offset, h / 2 + 3, height - h / 2 - 3);
        const atHeight = occupied.filter(
          (b) => Math.abs(cy - b.y) < (h + b.h) / 2 + 3,
        );
        const candidates = [x];
        for (const b of atHeight)
          candidates.push(b.x - (b.w + w) / 2 - 3, b.x + (b.w + w) / 2 + 3);
        for (const proposed of candidates) {
          const cx = limit(proposed, w / 2 + 4, width - w / 2 - 4);
          const cost = 1.8 * (cx - x) ** 2 + (cy - y) ** 2;
          if (
            cost >= best ||
            atHeight.some((b) => Math.abs(b.x - cx) < (b.w + w) / 2 + 2)
          )
            continue;
          best = cost;
          point = { x: cx, y: cy, w, h };
        }
      }
    }
    point ??= {
      x: limit(x, w / 2, width - w / 2),
      y: limit(y, h / 2, height - h / 2),
      w,
      h,
    };
    occupied.push(point);
    output[i] = [point.x, point.y];
  }
  return output;
}
