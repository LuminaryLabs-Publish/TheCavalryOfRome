// Run from this repo with a sibling NexusEngine checkout (named engine).
export {createEngine} from '../../engine/src/engine.js';
export {defineDomainServiceKit} from '../../engine/src/domain-service-kit.js';
export {sampleParticles} from '../../engine/src/core-domains/simulation/particles/kits/particle-system-kit/contracts.js';
export {NEXUS_ENGINE_VERSION} from '../../engine/src/release.js';
export * as math from '../../engine/src/core-domains/spatial/kits/transform-math-kit.js';
export {createObjectRegistryKit,createObjectDescriptor,validateObjectDescriptor} from '../../engine/src/core-domains/object/kits/object-registry-kit/index.js';
export {createMaterialDescriptor} from '../../engine/src/core-domains/material/appearance.js';
export {describeSceneLights} from '../../engine/src/core-domains/lighting/descriptors.js';
export {terrainGeometry,instanceGeometry} from '../../engine/src/core-domains/render/geometry/geometry.js';
