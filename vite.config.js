import { defineConfig } from 'vite';

// Derleme çıktısını tek bir index.html dosyasına gömer (JS, CSS, fontlar).
// Böylece dist/index.html çift tıklanarak (file://) internetsiz açılabilir.
function inlineEverything() {
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return {
    name: 'inline-everything',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const html = Object.values(bundle).find((a) => a.fileName.endsWith('.html'));
      if (!html) return;
      let src = String(html.source);
      for (const [name, item] of Object.entries(bundle)) {
        if (item.type === 'chunk' && name.endsWith('.js')) {
          const re = new RegExp(`<script[^>]*src="[^"]*${esc(name)}"[^>]*></script>`);
          if (re.test(src)) {
            const code = item.code.replace(/<\/script/gi, '<\\/script');
            src = src.replace(re, () => '');
            src = src.replace('</body>', () => `<script type="module">\n${code}\n</script>\n</body>`);
            delete bundle[name];
          }
        } else if (item.type === 'asset' && name.endsWith('.css')) {
          const re = new RegExp(`<link[^>]*href="[^"]*${esc(name)}"[^>]*>`);
          if (re.test(src)) {
            src = src.replace(re, () => `<style>\n${item.source}\n</style>`);
            delete bundle[name];
          }
        }
      }
      html.source = src;
    },
  };
}

export default defineConfig({
  base: './',
  build: {
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 5000,
  },
  plugins: [inlineEverything()],
});
