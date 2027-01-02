import { TERRAIN_SEGMENTS } from "../src/terrain-samples.mjs";

let pending;

// Only the numeric grid is transferable. Keep Three.js and all game state on
// the main thread. A blocked or slow worker falls back to the same formulas.
export function warmSurvey() {
  return (pending ??= new Promise((resolve) => {
    let worker, timer;
    function finish(samples = {}) {
      clearTimeout(timer);
      worker?.terminate();
      resolve(samples);
    }
    try {
      worker = new Worker(new URL("./survey-worker.mjs", import.meta.url), {
        type: "module",
      });
      worker.onmessage = ({ data }) => {
        const count = (TERRAIN_SEGMENTS + 1) ** 2;
        finish(
          data?.heights instanceof Float32Array &&
            data.heights.length === count &&
            data.slopes instanceof Float64Array &&
            data.slopes.length === count
            ? data
            : {},
        );
      };
      worker.onerror = (e) => {
        e.preventDefault();
        finish();
      };
      worker.onmessageerror = () => finish();
      timer = setTimeout(finish, 2500);
    } catch {
      finish();
    }
  }));
}

export async function takeSurvey() {
  const samples = await warmSurvey();
  pending = undefined;
  return samples;
}
