import { describe, expect, it, vi } from 'vitest';
import { withWebGPU } from '../src/config';

describe('withWebGPU()', () => {
  it('adds Webpack asset/source and Turbopack shader rules while preserving user config', () => {
    const userWebpack = vi.fn((cfg: any, _ctx?: any) => ({ ...cfg, customFlag: true }));

    const config = withWebGPU(
      {
        reactStrictMode: true,
        turbopack: {
          rules: {
            '*.svg': { loaders: ['@svgr/webpack'], as: '*.js' },
          } as Record<string, any>,
        },
        webpack: userWebpack,
      },
      { loaderPath: '/custom/wgsl-loader.cjs' },
    );

    expect(config.reactStrictMode).toBe(true);
    expect(config.turbopack?.rules?.['*.svg']).toBeDefined();
    expect(config.turbopack?.rules?.['*.wgsl']).toEqual({
      loaders: ['/custom/wgsl-loader.cjs'],
      as: '*.js',
    });
    expect(config.turbopack?.rules?.['*.glsl']).toEqual({
      loaders: ['/custom/wgsl-loader.cjs'],
      as: '*.js',
    });

    const webpackResult = config.webpack?.({ module: { rules: [] } }, {});
    expect(userWebpack).toHaveBeenCalledTimes(1);
    expect(webpackResult.customFlag).toBe(true);
    expect(webpackResult.module.rules).toHaveLength(1);
    expect(webpackResult.module.rules[0].type).toBe('asset/source');
    expect(webpackResult.module.rules[0].test.test('shader.wgsl')).toBe(true);
    expect(webpackResult.module.rules[0].test.test('shader.glsl')).toBe(true);
  });

  it('injects COOP/COEP headers when enableSharedArrayBuffer is true', async () => {
    const config = withWebGPU(
      {
        async headers() {
          return [{ source: '/api/:path*', headers: [{ key: 'X-Custom', value: '1' }] }];
        },
      },
      { enableSharedArrayBuffer: true },
    );

    const headers = await config.headers?.();
    expect(headers).toHaveLength(2);
    expect(headers?.[1].headers).toEqual([
      { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
      { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
    ]);
  });
});
