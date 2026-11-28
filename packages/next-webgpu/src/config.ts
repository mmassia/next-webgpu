import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface WithWebGPUOptions {
  /**
   * Shader file extensions to import as raw UTF-8 strings.
   * @default ['.wgsl', '.glsl']
   */
  extensions?: string[];
  /**
   * Adds `Cross-Origin-Opener-Policy: same-origin` and
   * `Cross-Origin-Embedder-Policy: require-corp` headers so `SharedArrayBuffer`
   * (useful for multi-threaded WASM + WebGPU engines) works in Next.js.
   * @default false
   */
  enableSharedArrayBuffer?: boolean;
  /**
   * Optional custom path to the shader loader used by Turbopack.
   */
  loaderPath?: string;
}

export interface NextConfigLike {
  webpack?: ((config: any, context: any) => any) | null;
  turbopack?: {
    rules?: Record<string, any>;
    [key: string]: any;
  } | null;
  headers?:
    | (() => Promise<
        Array<{
          source: string;
          headers: Array<{ key: string; value: string }>;
        }>
      >)
    | null;
  [key: string]: any;
}

function resolveDefaultLoaderPath(): string {
  try {
    const req = createRequire(
      typeof __filename !== 'undefined' ? __filename : import.meta.url,
    );
    return req.resolve('next-webgpu/wgsl-loader');
  } catch {
    const currentDir =
      typeof __dirname !== 'undefined'
        ? __dirname
        : path.dirname(fileURLToPath(import.meta.url));
    return path.resolve(currentDir, '../wgsl-loader.cjs');
  }
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Next.js config wrapper that enables importing `.wgsl` / `.glsl` shader files
 * as raw strings in **both Webpack and Turbopack**, with optional COOP/COEP
 * headers for `SharedArrayBuffer` support.
 *
 * @example
 * ```ts
 * // next.config.ts
 * import { withWebGPU } from 'next-webgpu/config';
 *
 * export default withWebGPU({
 *   reactStrictMode: true,
 * });
 * ```
 */
export function withWebGPU<T extends NextConfigLike>(
  nextConfig: T = {} as T,
  options: WithWebGPUOptions = {},
): T {
  const extensions = options.extensions ?? ['.wgsl', '.glsl'];
  const normalizedExts = extensions.map((ext) => (ext.startsWith('.') ? ext : `.${ext}`));
  const extRegex = new RegExp(
    `(${normalizedExts.map(escapeRegExp).join('|')})$`,
    'i',
  );
  const loaderPath = options.loaderPath ?? resolveDefaultLoaderPath();

  const turbopackRules: Record<string, any> = {
    ...(nextConfig.turbopack?.rules ?? {}),
  };

  for (const ext of normalizedExts) {
    const glob = `*${ext}`;
    turbopackRules[glob] = {
      loaders: [loaderPath],
      as: '*.js',
    };
  }

  const enhancedConfig: NextConfigLike = {
    ...nextConfig,
    turbopack: {
      ...(nextConfig.turbopack ?? {}),
      rules: turbopackRules,
    },
    webpack(config: any, context: any) {
      config.module = config.module ?? {};
      config.module.rules = config.module.rules ?? [];
      config.module.rules.push({
        test: extRegex,
        type: 'asset/source',
      });

      if (typeof nextConfig.webpack === 'function') {
        return nextConfig.webpack(config, context);
      }
      return config;
    },
  };

  if (options.enableSharedArrayBuffer) {
    const existingHeaders = nextConfig.headers;
    enhancedConfig.headers = async () => {
      const userHeaders =
        typeof existingHeaders === 'function' ? await existingHeaders() : [];
      return [
        ...userHeaders,
        {
          source: '/(.*)',
          headers: [
            { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
            { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
          ],
        },
      ];
    };
  }

  return enhancedConfig as T;
}
