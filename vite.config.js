// fs.allow: also works from a parent folder that holds node_modules.
export default {
  base: './',
  server: { fs: { allow: ['..'] } },
  build: { assetsInlineLimit: 1e8, chunkSizeWarningLimit: 1500 },
}
