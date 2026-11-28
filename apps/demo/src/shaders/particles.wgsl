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
  let flow = vec2<f32>(cos(angle), sin(angle)) * 0.35;

  // Interactive pointer gravity / repulsion
  let target = vec2<f32>(params.pointerX, params.pointerY);
  let toTarget = target - p.pos;
  let distSq = dot(toTarget, toTarget) + 0.018;
  let pull = normalize(toTarget) * (params.pointerForce / distSq) * 0.16;

  // Tangential swirl around pointer
  let swirl = vec2<f32>(-toTarget.y, toTarget.x) * (0.28 / (distSq + 0.08));

  p.vel = (p.vel + (flow + pull + swirl) * dt) * pow(0.965, dt * 60.0);
  p.pos += p.vel * dt;

  // Soft wrap around clip-space boundaries
  if (p.pos.x > 1.05) { p.pos.x = -1.05; }
  if (p.pos.x < -1.05) { p.pos.x = 1.05; }
  if (p.pos.y > 1.05) { p.pos.y = -1.05; }
  if (p.pos.y < -1.05) { p.pos.y = 1.05; }

  particles[idx] = p;
}

struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) color: vec3<f32>,
  @location(1) quadUv: vec2<f32>,
};

@vertex
fn vs_main(
  @builtin(vertex_index) vid: u32,
  @builtin(instance_index) iid: u32
) -> VertexOutput {
  let p = particles[iid];

  var quad = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>(1.0, -1.0),
    vec2<f32>(-1.0, 1.0),
    vec2<f32>(-1.0, 1.0),
    vec2<f32>(1.0, -1.0),
    vec2<f32>(1.0, 1.0)
  );

  let corner = quad[vid];
  let speed = clamp(length(p.vel) * 1.4, 0.0, 1.0);
  let size = 0.0055 + speed * 0.004;
  let offset = vec2<f32>(corner.x * size / max(params.aspect, 0.5), corner.y * size);

  var out: VertexOutput;
  out.position = vec4<f32>(p.pos + offset, 0.0, 1.0);
  out.quadUv = corner;
  out.color = mix(
    vec3<f32>(0.15, 0.58, 0.98),
    vec3<f32>(0.98, 0.42, 0.72),
    speed
  );
  return out;
}

@fragment
fn fs_main(in: VertexOutput) -> @location(0) vec4<f32> {
  let d = dot(in.quadUv, in.quadUv);
  if (d > 1.0) {
    discard;
  }
  let alpha = (1.0 - d) * 0.75;
  return vec4<f32>(in.color * alpha, alpha);
}
