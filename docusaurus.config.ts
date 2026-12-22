import { themes as prismThemes } from "prism-react-renderer";
import type { Config } from "@docusaurus/types";
import type * as Preset from "@docusaurus/preset-classic";
import tailwindPlugin from "./plugins/tailwind-config.cjs";

const config: Config = {
  title: "Payjoin",
  tagline: "Make one transaction do the work of two.",
  favicon: "img/monad.png",

  // Set the production url of your site here
  url: "https://payjoin.org",
  // Set the /<baseUrl>/ pathname under which your site is served
  // For GitHub pages deployment, it is often '/<projectName>/'
  baseUrl: "/",

  // GitHub pages deployment config.
  // If you aren't using GitHub pages, you don't need these.
  organizationName: "payjoin", // Usually your GitHub org/user name.
  projectName: "payjoin.org", // Usually your repo name.

  onBrokenLinks: "throw",
  markdown: {
    mermaid: true,
    hooks: {
      onBrokenMarkdownLinks: "warn"
    }
  },
  themes: ['@docusaurus/theme-mermaid'],

  // Every weight of the roman face is in this one file, so the hero needs no other.
  headTags: [
    {
      tagName: "link",
      attributes: {
        rel: "preload",
        href: "/fonts/instrument-sans.woff2",
        as: "font",
        type: "font/woff2",
        crossorigin: "anonymous",
      },
    },
  ],

  // Even if you don't use internationalization, you can use this field to set
  // useful metadata like html lang. For example, if your site is Chinese, you
  // may want to replace "en" with "zh-Hans".
  i18n: {
    defaultLocale: "en",
    locales: ["en"],
  },
  plugins: [tailwindPlugin,
    [
      '@docusaurus/plugin-content-blog',
      {
        id: 'press',
        routeBasePath: 'press',
        path: './press',
        blogTitle: 'Press Releases',
        blogDescription: 'Official press releases from Payjoin Foundation',
        blogSidebarTitle: 'All releases',
        blogSidebarCount: 'ALL',
        showReadingTime: false,
      },
    ],
    [
      '@docusaurus/plugin-client-redirects',
      {
        redirects: [
          {
            to: '/docs/why-payjoin/lightning', // New URL
            from: '/lightning', // Old URL
          },
          {
            to: '/docs/why-payjoin/scaling',
            from: '/scale',
          },
          {
            to: '/docs/why-payjoin/privacy',
            from: '/privacy',
          },
          {
            to: 'https://github.com/DanGould/rust-payjoin/tree/silent-payjoin/spj-web',
            from: '/sp',
          },
        ],
      },
    ],
  ],
  presets: [
    [
      "classic",
      {
        docs: {
          sidebarPath: "./sidebars.ts",
          // Please change this to your repo.
          // Remove this to remove the "edit this page" links.
          editUrl:
            "https://github.com/payjoin/payjoin.org/blob/master",
        },
        blog: {
          showReadingTime: true,
          // Please change this to your repo.
          // Remove this to remove the "edit this page" links.
          editUrl:
            "https://github.com/payjoin/payjoin.org/blob/master",
          blogSidebarTitle: 'All posts',
          blogSidebarCount: 'ALL',
          feedOptions: {
            type: "all",
            title: "Payjoin Foundation Blog",
            description: "Updates on Payjoin research and integrations.",
            language: "en",
          },
        },
        theme: {
          customCss: "./src/css/custom.css",
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    // Replace with your project's social card
    image: "img/monad.png",
    colorMode: {
      defaultMode: "dark",
      disableSwitch: true,
    },
    navbar: {
      style: "dark",
      title: "Payjoin",
      logo: {
        alt: "Monad Logo",
        src: "img/monad.png",
      },
      items: [
        {
          type: "docSidebar",
          sidebarId: "learnSidebar",
          position: "left",
          label: "Learn",
        },
        { to: "/donate", label: "Donate", position: "right" },
        { href: "https://payjoindevkit.org/", label: "Dev Kit", position: "right" },
        {
          href: "https://discord.gg/6rJD9R684h",
          label: "Discord",
          position: "right",
        },
        {
          href: "https://github.com/payjoin",
          label: "GitHub",
          position: "right",
        },
        { to: 'blog', label: 'Blog', position: 'left' }, // or position: 'right'
      ],
    },
    footer: {
      style: "dark",
      links: [
        {
          title: "Learn",
          items: [
            {
              label: "Payjoin Dev Kit",
              href: "https://payjoindevkit.org/",
            },
            {
              label: "Case Study",
              href: "https://bitcoin.design/guide/case-studies/payjoin/",
            },
          ],
        },
        {
          title: "Community",
          items: [
            {
              label: "Newsletter",
              href: "https://buttondown.com/payjoin",
            },
            {
              label: "Discord",
              href: "https://discord.gg/6rJD9R684h",
            },
            {
              label: "Twitter",
              href: "https://twitter.com/payjoindevkit",
            },
            {
              label: "GitHub",
              href: "https://github.com/payjoin",
            },
          ],
        },
        {
          title: "More",
          items: [
            {
              label: "Foundation",
              to: "/foundation"
            },
            {
              label: "Press",
              to: "/press"
            },
            {
              label: "Supporters",
              to: "/supporters"
            },
            {
              label: "Donate",
              to: "/donate"
            },
            {
              label: "Roadmap",
              href: "https://github.com/orgs/payjoin/projects/1"
            }
          ],
        },
      ],
      copyright: `<div class="pj-mark" aria-hidden="true">Payjoin<img src="/svg/monad.svg" alt="" width="36" height="36" loading="lazy"></div>Copyright © ${new Date().getFullYear()} The Payjoin Developers`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ["bash", "rust", "toml"]
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
