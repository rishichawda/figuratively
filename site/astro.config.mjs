import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

export default defineConfig({
  site: 'https://rishichawda.github.io',
  base: '/figuratively',
  // The pages show the repository's gallery, which is outside this folder.
  vite: { server: { fs: { allow: ['.', '../gallery'] } } },
  integrations: [starlight({
    title: 'figuratively',
    logo: { light: './src/assets/logo-light.svg', dark: './src/assets/logo-dark.svg' },
    favicon: '/favicon.svg',
    social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/rishichawda/figuratively' }],
    customCss: [
      '@fontsource/inter/400.css', '@fontsource/inter/500.css', '@fontsource/inter/600.css', '@fontsource/inter/700.css',
      '@fontsource/space-grotesk/600.css', '@fontsource/space-grotesk/700.css',
      '@fontsource/jetbrains-mono/400.css', '@fontsource/jetbrains-mono/600.css',
      './src/styles/theme.css',
    ],
    components: { Header: './src/components/Header.astro', PageTitle: './src/components/PageTitle.astro' },
    tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 2 },
    expressiveCode: {
      themes: ['github-dark'],
      useStarlightUiThemeColors: false,
      styleOverrides: {
        borderRadius: '12px', borderWidth: '0px', codeBackground: 'var(--fig-term)', codeFontFamily: 'var(--sl-font-mono)',
        codeFontSize: '0.75rem', codeLineHeight: '1.75',
        frames: {
          shadowColor: 'transparent', terminalBackground: 'var(--fig-term)', terminalTitlebarBackground: 'var(--fig-term)',
          editorBackground: 'var(--fig-term)', editorTabBarBackground: 'var(--fig-term)', editorActiveTabBackground: 'var(--fig-term)',
          editorActiveTabForeground: '#8D99B5', terminalTitlebarForeground: '#8D99B5',
          terminalTitlebarBorderBottomColor: '#35415E', editorTabBarBorderBottomColor: '#35415E',
          editorActiveTabIndicatorTopColor: 'transparent', editorActiveTabIndicatorBottomColor: 'transparent', editorActiveTabBorderColor: 'transparent',
        },
      },
    },
    sidebar: [
      { label: 'Start', items: [{ slug: 'quickstart' }] },
      { label: 'Guides', items: [{ slug: 'write-a-spec' }, { slug: 'themes-and-motion' }, { slug: 'accessibility' }] },
      { label: 'Reference', items: [{ label: 'Spec fields', link: '/reference/spec/' }, { slug: 'command-line' }, { slug: 'use-from-code' }, { slug: 'check-findings' }] },
    ],
  })],
});
