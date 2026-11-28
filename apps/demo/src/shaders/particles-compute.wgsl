struct SimParams {
  dt: f32,
  time: f32,
  pointerX: f32,
  pointerY: f32,
  pointerForce: f32,
  aspect: f32,
  particleCount: f32,
  _pad: f32,
};

struct Particle {
  pos: vec2<f32>,
  vel: vec2<f32>,
};

@group(0) @binding(0) var<uniform> params: SimParams;
@group(0) @binding(1) var<storage, read_write> particles: array<Particle>;

@compute @workgroup_size(64)
fn simulate(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let count = u32(params.particleCount);
  if (idx >= count) {
    return;
  }

  var p = particles[idx];
  let dt = min(params.dt, 0.033);

  // Smooth procedural curl-like flow field
  let angle =
    sin(p.pos.y * 3.1 + params.time * 0.7) * 1.6 +
    cos(p.pos.x * 2.7 - params.time * 0.55) * 1.6;
  let flow = vec2<f32>(cos(angle), sin(angle)) * 0.42;

  // Interactive pointer gravity / repulsion
  let cursor = vec2<f32>(params.pointerX, params.pointerY);
  let toCursor = cursor - p.pos;
  let distSq = dot(toCursor, toCursor) + 0.025;
  let pull = normalize(toCursor + vec2<f32>(0.0001)) * (params.pointerForce / distSq) * 0.14;

  // Tangential swirl around pointer
  let swirl = vec2<f32>(-toCursor.y, toCursor.x) * (0.35 / (distSq + 0.08));

  p.vel = (p.vel + (flow + pull + swirl) * dt) * pow(0.965, dt * 60.0);
  p.pos += p.vel * dt;

  // Soft wrap around clip-space boundaries
  if (p.pos.x > 1.05) { p.pos.x = -1.05; }
  if (p.pos.x < -1.05) { p.pos.x = 1.05; }
  if (p.pos.y > 1.05) { p.pos.y = -1.05; }
  if (p.pos.y < -1.05) { p.pos.y = 1.05; }

  particles[idx] = p;
}
