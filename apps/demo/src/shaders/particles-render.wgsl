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
@group(0) @binding(1) var<storage, read> particles: array<Particle>;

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
  let speed = clamp(length(p.vel) * 1.2, 0.0, 1.0);
  let size = 0.0075 + speed * 0.0055;
  let offset = vec2<f32>(corner.x * size / max(params.aspect, 0.5), corner.y * size);

  var out: VertexOutput;
  out.position = vec4<f32>(p.pos + offset, 0.0, 1.0);
  out.quadUv = corner;
  out.color = mix(
    vec3<f32>(0.18, 0.72, 1.0),
    vec3<f32>(1.0, 0.38, 0.78),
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
  let alpha = (1.0 - d) * 0.65;
  return vec4<f32>(in.color * alpha, alpha);
}
