/**
 * Minimal webpack & Turbopack loader that exports `.wgsl` / `.glsl` shader
 * files as raw UTF-8 strings.
 */
module.exports = function wgslLoader(source) {
  return `export default ${JSON.stringify(String(source))};`;
};
