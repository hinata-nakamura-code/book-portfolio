import { defineConfig, type Plugin } from 'vite';

/**
 * @fontsource の CSS から古い .woff 形式の指定を外し、.woff2 だけを使う。
 * （今のブラウザはすべて woff2 に対応しているので、出力されるファイル数が半分になる）
 */
function woff2Only(): Plugin {
  return {
    name: 'woff2-only',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('@fontsource') || !id.endsWith('.css')) return null;
      return code.replace(/,\s*url\([^)]*?\.woff\)\s*format\(['"]woff['"]\)/g, '');
    },
  };
}

// base: './' にしておくと、S3 / GitHub Pages のサブパスなど、どこに置いても動く
export default defineConfig({
  base: './',
  plugins: [woff2Only()],
});
