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

fn paletteColor(t: f32, edge: f32, mode: f32) -> vec3<f32> {
  if (mode < 0.5) {
    // Obsidian Silk — Vercel monochrome chrome with whisper-thin prism highlights
    let mono = mix(vec3<f32>(0.02, 0.02, 0.025), vec3<f32>(0.92, 0.93, 0.96), pow(t, 2.2));
    let prism = vec3<f32>(
      0.5 + 0.5 * cos(6.28318 * (edge + 0.0)),
      0.5 + 0.5 * cos(6.28318 * (edge + 0.33)),
      0.5 + 0.5 * cos(6.28318 * (edge + 0.67))
    );
    return mono + prism * 0.14 * pow(t, 1.6);
  } else if (mode < 1.5) {
    // Spectrum — crisp electric blue / violet / rose on pure obsidian
    let c1 = vec3<f32>(0.02, 0.02, 0.04);
    let c2 = vec3<f32>(0.12, 0.42, 1.0);
    let c3 = vec3<f32>(0.82, 0.25, 0.72);
    let mid = mix(c2, c3, 0.5 + 0.5 * sin(edge * 3.14159));
    return mix(c1, mid, pow(t, 1.5)) + vec3<f32>(0.95, 0.97, 1.0) * pow(t, 4.5) * 0.6;
  }
  // Emerald — sleek botanical light ribbons
  let c1 = vec3<f32>(0.01, 0.03, 0.02);
  let c2 = vec3<f32>(0.06, 0.68, 0.46);
  let c3 = vec3<f32>(0.55, 0.96, 0.78);
  return mix(c1, c2, pow(t, 1.4)) + c3 * pow(t, 4.0) * 0.55;
}

@fragment
fn fs_main(in: VertexOutput) -> @location(0) vec4<f32> {
  let aspect = u.resolution.x / max(u.resolution.y, 1.0);
  var p = (in.uv - 0.5) * vec2<f32>(aspect, 1.0) * 2.0;
  let mouse = (u.pointer - 0.5) * vec2<f32>(aspect, 1.0) * 2.0;

  let t = u.time * u.speed * 0.75;
  let diff = p - mouse;
  let dist = length(diff);
  // Smooth singularity-free pointer displacement
  let push = (diff / (dist + 0.35)) * exp(-dist * 1.9) * 0.28;
  p += push;

  // Domain-warped silk contours
  var q = p;
  for (var i = 0; i < 4; i++) {
    let fi = f32(i) + 1.0;
    q.x += (0.34 / fi) * sin(fi * 1.8 * q.y + t * (0.65 + 0.14 * fi));
    q.y += (0.34 / fi) * cos(fi * 1.6 * q.x - t * (0.55 + 0.11 * fi));
  }

  let ridge = 1.0 - abs(sin(q.x * 2.1 + q.y * 1.6 + t * 0.45));
  let silk = smoothstep(0.15, 0.98, pow(ridge, 1.8));
  let cursorGlow = exp(-dist * 2.4) * 0.28;
  let lum = clamp(silk * 0.85 * u.intensity + cursorGlow, 0.0, 1.0);

  var col = paletteColor(lum, q.x * 0.25 + q.y * 0.2 + t * 0.08, u.palette);

  // Clean subtle edge falloff into pure black
  let vig = 1.0 - smoothstep(0.55, 1.65, length((in.uv - 0.5) * 2.0));
  col *= (0.35 + 0.65 * vig);

  return vec4<f32>(col, 1.0);
}
