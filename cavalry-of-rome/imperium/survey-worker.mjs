import { sampleValley } from "../src/terrain-samples.mjs";

const field = sampleValley();
postMessage(field, [field.heights.buffer, field.slopes.buffer]);
