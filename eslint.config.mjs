import { defineConfig } from 'eslint/config';
import obsidian from 'eslint-plugin-obsidianmd';
import globals from 'globals';

export default defineConfig(
  {
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        projectService: { allowDefaultProject: ['manifest.json'] },
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: ['.json'],
      },
    },
  },
  ...obsidian.configs.recommended,
);
