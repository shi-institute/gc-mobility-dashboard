import babel from '@rolldown/plugin-babel';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv, PluginOption } from 'vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  const buildUUID = crypto.randomUUID();
  /**
   * YYMMDDTHHMMSS
   */
  const buildDT = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').slice(2, 15);

  return {
    define: {
      __GCMD_DATA_ORIGIN__: JSON.stringify(env.GCMD_DATA_ORIGIN || '.'),
      __GCMD_DATA_PATH__: JSON.stringify(env.GCMD_DATA_PATH ?? '/data'),
    },
    plugins: [
      removeCalciteFontFamilyCss(),
      react({ jsxImportSource: '@emotion/react' }),
      babel({
        plugins: [
          [
            '@emotion/babel-plugin',
            {
              sourceMap: true,
              autoLabel: 'always',
              labelFormat: '-[dirname]-[local]',
              cssPropOptimization: true,
            },
          ],
        ],
      }),
      {
        name: 'log-upload-command',
        apply: 'build',
        closeBundle() {
          const folder = `${buildDT}-${buildUUID}`;
          console.log(
            [
              '',
              'Build complete. To upload the frontend to the AWS bucket, run from the repo root:',
              '',
              `  aws s3 cp frontend/dist/index.html s3://greenville-connects/index.html --cache-control no-cache`,
              `  aws s3 cp frontend/dist/index.js s3://greenville-connects/index.js --cache-control no-cache`,
              `  aws s3 sync frontend/dist/${folder} s3://greenville-connects/${folder}`,
              '',
            ].join('\n')
          );
        },
      },
      {
        name: 'serve-public-in-preview',
        configurePreviewServer(server) {
          server.middlewares.use((req, res, next) => {
            const urlPath = (req.url || '/').split('?')[0];
            const filePath = path.join(server.config.publicDir, urlPath);

            // prevent directory traversal outside publicDir
            if (!filePath.startsWith(server.config.publicDir)) {
              return next();
            }

            if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
              fs.createReadStream(filePath).pipe(res);
              return;
            }

            next();
          });
        },
      },
    ],
    appType: 'spa',
    base: './',
    server: { watch: { ignored: ['**/node_modules/**', '**/public/data/**'] } },
    build: {
      copyPublicDir: false, // the public dir is too large to duplicate on the filesystem
      rolldownOptions: {
        output: {
          // place all of the file for distribution in a unique folder for each build
          entryFileNames: `[name].js`,
          chunkFileNames: `${buildDT}-${buildUUID}/assets/[name]-[hash].js`,
          assetFileNames: `${buildDT}-${buildUUID}/assets/[name]-[hash].[ext]`,
        },
      },
    },
  };
});

/**
 * Removes the font-family CSS declarations from the calcite.css file.
 *
 * This is necessary so that the calcite CSS does not affect the broader app's font styles.
 */
function removeCalciteFontFamilyCss() {
  return {
    name: 'remove-calcite-font-family-css',
    transform(code, id) {
      // check if the file is the specific calcite.css
      if (id.includes('calcite-components/dist/calcite/calcite.css')) {
        // remove global font-family definitions
        const newCode = code.replace(/font-family:\s*var\(--calcite-font-family\);?/g, '');
        return { code: newCode, map: null };
      }
      return null;
    },
  } satisfies PluginOption;
}
