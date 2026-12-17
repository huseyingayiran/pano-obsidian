import { context } from 'esbuild';

const production = process.argv[2] === 'production';
const build = await context({
  entryPoints: ['main.ts'],
  outfile: 'main.js',
  bundle: true,
  external: ['obsidian'],
  format: 'cjs',
  target: 'es2021',
  sourcemap: production ? false : 'inline',
  logLevel: 'info',
});

if (production) {
  try {
    const result = await build.rebuild();
    console.log(`Built main.js (${result.errors.length} errors)`);
  } finally {
    await build.dispose();
  }
} else {
  await build.watch();
}
