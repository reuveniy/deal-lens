import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.tsx'],
  framework: { name: '@storybook/react-vite', options: {} },
  viteFinal: (viteConfig) => {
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
