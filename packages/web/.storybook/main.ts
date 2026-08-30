import type { StorybookConfig } from '@storybook/react-vite';
import tailwindcss from '@tailwindcss/vite';

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.tsx'],
  framework: { name: '@storybook/react-vite', options: {} },
  viteFinal: (viteConfig) => {
    // Storybook's Vite builder does NOT load the app's vite.config.ts plugins,
    // so Tailwind must be registered here too — without it no utility CSS is
    // generated and every component renders unstyled (and RTL logical
    // properties produce nothing).
    viteConfig.plugins = viteConfig.plugins ?? [];
    viteConfig.plugins.push(tailwindcss());
    // /mnt/c under WSL delivers no inotify events — poll instead (see vite.config.ts)
    if (process.cwd().startsWith('/mnt/')) {
      viteConfig.server = {
        ...viteConfig.server,
        watch: { usePolling: true, interval: 400 },
      };
    }
    return viteConfig;
  },
};

export default config;
