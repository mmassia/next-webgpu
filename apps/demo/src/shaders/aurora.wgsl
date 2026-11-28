struct Uniforms {
  resolution: vec2<f32>,
  pointer: vec2<f32>,
  time: f32,
  speed: f32,
  palette: f32,
  intensity: f32,
};

@group(0) @binding(0) var<uniform> u: Uniforms;

struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) vid: u32) -> VertexOutput {
  var pos = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -3.0),
    vec2<f32>(3.0, 1.0),
    vec2<f32>(-1.0, 1.0)
  );
  var out: VertexOutput;
  let p = pos[vid];
  out.position = vec4<f32>(p, 0.0, 1.0);
  out.uv = p * 0.5 + 0.5;
  return out;
}

fn paletteColor(t: f32, mode: f32) -> vec3<f32> {
  if (mode < 0.5) {
    // Cyber Cyan / Indigo
    let a = vec3<f32>(0.08, 0.14, 0.28);
    let b = vec3<f32>(0.22, 0.52, 0.72);
    let c = vec3<f32>(1.0, 1.0, 1.0);
    let d = vec3<f32>(0.55, 0.20, 0.10);
    return a + b * cos(6.28318 * (c * t + d));
  } else if (mode < 1.5) {
    // Solar Amber / Magenta
    let a = vec3<f32>(0.22, 0.07, 0.18);
    let b = vec3<f32>(0.68, 0.34, 0.42);
    let c = vec3<f32>(1.0, 0.9, 0.8);
    let d = vec3<f32>(0.05, 0.25, 0.45);
    return a + b * cos(6.28318 * (c * t + d));
  }
  // Emerald / Teal Aurora
  let a = vec3<f32>(0.05, 0.18, 0.16);
  let b = vec3<f32>(0.18, 0.62, 0.48);
  let c = vec3<f32>(1.0, 1.0, 0.9);
  let d = vec3<f32>(0.35, 0.15, 0.55);
  return a + b * cos(6.28318 * (c * t + d));
}

@fragment
fn fs_main(in: VertexOutput) -> @location(0) vec4<f32> {
  let aspect = u.resolution.x / max(u.resolution.y, 1.0);
  var p = (in.uv - 0.5) * vec2<f32>(aspect, 1.0) * 2.2;
  let mouse = (u.pointer - 0.5) * vec2<f32>(aspect, 1.0) * 2.2;

  let t = u.time * u.speed;
  let distToMouse = length(p - mouse);
  let ripple = exp(-distToMouse * 2.2) * sin(distToMouse * 10.0 - t * 4.0) * 0.18;
  p += normalize(p - mouse + vec2<f32>(0.0001)) * ripple;

  // Domain-warped fluid ribbons
  var q = p;
  for (var i = 0; i < 4; i++) {
    let fi = f32(i) + 1.0;
    q.x += 0.35 / fi * sin(fi * 1.9 * q.y + t * (0.7 + 0.15 * fi));
    q.y += 0.35 / fi * cos(fi * 1.7 * q.x - t * (0.6 + 0.12 * fi));
  }

  let band = 0.5 + 0.5 * sin(q.x * 2.8 + q.y * 2.1 + t * 0.6);
  let glow = exp(-abs(q.y) * 1.6) * 0.55 + exp(-distToMouse * 2.4) * 0.45;
  var col = paletteColor(band * 0.75 + t * 0.04, u.palette);
  col = col * (0.65 + glow * u.intensity);

  // Subtle vignette
  let vig = 1.0 - smoothstep(0.65, 1.65, length((in.uv - 0.5) * 2.0));
  col *= (0.45 + 0.55 * vig);

  return vec4<f32>(col, 1.0);
}
