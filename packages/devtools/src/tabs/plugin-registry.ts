// cspell:ignore Anoudis bevor dimano dimitrianoudi Dimitris santosvilanculos Vilanculos
/**
 * Plugin Registry - Metadata for TanStack and third-party devtools plugins
 *
 * This registry allows plugin authors to customize their marketplace cards with:
 * - Custom titles and descriptions
 * - Logo/image URLs
 * - Minimum version requirements (semver)
 * - External links
 *
 * External companies can open PRs to add their plugins here!
 */

/**
 * Describes a devtools plugin in the marketplace, and what a project needs to use it.
 */
export interface PluginMetadata {
  /** The npm package of the plugin (e.g., '@tanstack/react-query-devtools'). */
  packageName: string

  /**
   * The heading of the marketplace card. It is also the name given to a `'jsx'` plugin when the
   * marketplace adds it to the devtools.
   */
  title: string

  /**
   * A short description of what the plugin does, shown on the card while the plugin can be added.
   */
  description?: string

  /** The URL of a logo image (SVG, PNG, etc.). A package icon is shown without it. */
  logoUrl?: string

  /** The package the project must already depend on before the plugin can be installed. */
  requires?: {
    /** The name of the required package (e.g., '@tanstack/react-query'). */
    packageName: string
    /** The lowest supported version (semver), inclusive. */
    minVersion: string
    /**
     * The highest supported version, inclusive, for when a later one is known to break the plugin.
     */
    maxVersion?: string
  }

  /**
   * How to import the plugin and add it to the user's devtools file. Without it, the marketplace
   * can install the package but not add the plugin.
   */
  pluginImport?: {
    /**
     * The exact name to import from the package (e.g., 'formDevtoolsPlugin' or
     * 'ReactQueryDevtoolsPanel'). It must be a named export.
     */
    importName: string
    /**
     * The subpath of the package to import from, without a leading "./" (e.g., 'react' for
     * '@tanstack/devtools-a11y/react'). The package itself is used without it.
     */
    subpath?: string
    /** Whether the import is a JSX component to render or a function that returns a plugin. */
    type: 'jsx' | 'function'
  }

  /**
   * The text that identifies the plugin among the ones registered in the devtools. It matches any
   * registered ID that contains it, ignoring case, so "tanstack-form" matches "tanstack-form-4".
   *
   * A plugin registered without an ID gets one from its name: lowercased, with whitespace replaced
   * by "-" and its index at the end, so "My awesome Plugin" becomes "my-awesome-plugin-0". Without
   * `pluginId`, the package name is compared with the registered IDs word by word.
   */
  pluginId?: string

  /**
   * The URL of the official docs, or of the docs on how to set up the devtools. Linked from the
   * card.
   */
  docsUrl?: string

  /** The author or maintainer of the plugin. Not shown in the marketplace. */
  author?: string

  /** The URL of the source repository. Not shown in the marketplace. */
  repoUrl?: string

  /**
   * The framework the plugin supports. The marketplace only offers plugins for the framework of the
   * project, and those marked `'other'`, which fit any project.
   */
  framework: 'react' | 'solid' | 'vue' | 'svelte' | 'angular' | 'other'

  /** Set this to `true` to list the plugin in the Featured section, with a distinct border. */
  featured?: boolean

  /** Set this to `true` to show a "New" label next to the title. */
  isNew?: boolean

  /** The tags shown on the card, which users can filter the marketplace by. */
  tags?: Array<string>
}

/**
 * Registry of all known devtools plugins
 * External contributors: Add your plugin metadata here!
 */
const PLUGIN_REGISTRY: Record<string, PluginMetadata> = {
  // TanStack Query
  '@tanstack/react-query-devtools': {
    packageName: '@tanstack/react-query-devtools',
    title: 'TanStack Query Devtools',
    description:
      'Powerful devtools for TanStack Query - inspect queries, mutations, and cache',
    requires: {
      packageName: '@tanstack/react-query',
      minVersion: '5.0.0',
    },
    pluginId: 'tanstack-query',
    docsUrl: 'https://tanstack.com/query/latest/docs/devtools',
    author: 'TanStack',
    framework: 'react',
    featured: true, // Featured plugin
    tags: ['TanStack', 'data-fetching', 'caching', 'state-management'],
  },
  '@tanstack/solid-query-devtools': {
    packageName: '@tanstack/solid-query-devtools',
    title: 'TanStack Query Devtools',
    description:
      'Powerful devtools for TanStack Query - inspect queries, mutations, and cache',
    requires: {
      packageName: '@tanstack/solid-query',
      minVersion: '5.0.0',
    },
    pluginId: 'tanstack-query',
    docsUrl: 'https://tanstack.com/query/latest/docs/devtools',
    author: 'TanStack',
    framework: 'solid',
    tags: ['TanStack', 'data-fetching', 'caching', 'state-management'],
  },

  // TanStack Router
  '@tanstack/react-router-devtools': {
    packageName: '@tanstack/react-router-devtools',
    title: 'TanStack Router Devtools',
    description: 'Inspect routes, navigation, and router state in real-time',
    requires: {
      packageName: '@tanstack/react-router',
      minVersion: '1.0.0',
    },
    pluginId: 'tanstack-router',
    docsUrl: 'https://tanstack.com/router/latest/docs/devtools',
    author: 'TanStack',
    framework: 'react',
    featured: true, // Featured plugin
    tags: ['TanStack', 'routing', 'navigation'],
  },
  '@tanstack/solid-router-devtools': {
    packageName: '@tanstack/solid-router-devtools',
    title: 'TanStack Router Devtools',
    description: 'Inspect routes, navigation, and router state in real-time',
    requires: {
      packageName: '@tanstack/solid-router',
      minVersion: '1.0.0',
    },
    pluginId: 'tanstack-router',
    docsUrl: 'https://tanstack.com/router/latest/docs/devtools',
    author: 'TanStack',
    framework: 'solid',
    tags: ['TanStack', 'routing', 'navigation'],
  },

  // TanStack Form
  '@tanstack/react-form-devtools': {
    packageName: '@tanstack/react-form-devtools',
    title: 'TanStack Form Devtools',
    description: 'Debug form state, validation, and field values',
    requires: {
      packageName: '@tanstack/react-form',
      minVersion: '1.23.0',
    },
    pluginImport: {
      importName: 'formDevtoolsPlugin',
      type: 'function',
    },
    pluginId: 'tanstack-form',
    docsUrl: 'https://tanstack.com/form/latest/docs/devtools',
    author: 'TanStack',
    framework: 'react',
    isNew: true,
    tags: ['TanStack', 'forms', 'validation'],
  },
  '@tanstack/solid-form-devtools': {
    packageName: '@tanstack/solid-form-devtools',
    title: 'TanStack Form Devtools',
    description: 'Debug form state, validation, and field values',
    requires: {
      packageName: '@tanstack/solid-form',
      minVersion: '1.23.0',
    },
    pluginImport: {
      importName: 'formDevtoolsPlugin',
      type: 'function',
    },
    pluginId: 'tanstack-form',
    docsUrl: 'https://tanstack.com/form/latest/docs/devtools',
    author: 'TanStack',
    isNew: true,
    framework: 'solid',
    tags: ['TanStack', 'forms', 'validation'],
  },

  // TanStack Pacer (Example - adjust as needed)
  '@tanstack/react-pacer-devtools': {
    packageName: '@tanstack/react-pacer-devtools',
    title: 'Pacer Devtools',
    description: 'Monitor and debug your Pacer animations and transitions',
    requires: {
      packageName: '@tanstack/react-pacer',
      minVersion: '0.16.4',
    },
    author: 'TanStack',
    framework: 'react',
    isNew: true, // New plugin banner
    tags: ['TanStack'],
  },
  '@tanstack/solid-pacer-devtools': {
    packageName: '@tanstack/solid-pacer-devtools',
    title: 'Pacer Devtools',
    description: 'Monitor and debug your Pacer animations and transitions',
    requires: {
      packageName: '@tanstack/solid-pacer',
      minVersion: '0.14.4',
    },
    author: 'TanStack',
    framework: 'solid',
    isNew: true, // New plugin banner
    tags: ['TanStack'],
  },

  // TanStack A11y Devtools
  '@tanstack/devtools-a11y': {
    packageName: '@tanstack/devtools-a11y',
    title: 'Accessibility Devtools',
    description:
      'Audit accessibility issues in real-time with axe-core. Supports WCAG 2.1/2.2, live monitoring, and visual overlays.',
    pluginImport: {
      importName: 'a11yDevtoolsPlugin',
      subpath: 'react',
      type: 'function',
    },
    pluginId: 'tanstack-a11y',
    docsUrl: 'https://tanstack.com/devtools/latest/docs/plugins/a11y',
    author: 'TanStack',
    framework: 'react',
    isNew: true,
    tags: ['TanStack', 'a11y'],
  },

  // TanStack AI
  '@tanstack/react-ai-devtools': {
    packageName: '@tanstack/react-ai-devtools',
    title: 'TanStack AI Devtools',
    description:
      'Debug TanStack AI - inspect messages, token usage, streaming chunks, tool calls, and reasoning.',
    requires: {
      packageName: '@tanstack/ai-react',
      minVersion: '0.8.0',
    },
    pluginImport: {
      importName: 'aiDevtoolsPlugin',
      type: 'function',
    },
    pluginId: 'tanstack-ai',
    docsUrl: 'https://tanstack.com/ai',
    repoUrl: 'https://github.com/TanStack/ai',
    author: 'TanStack',
    framework: 'react',
    isNew: true,
    tags: ['TanStack', 'AI', 'streaming'],
  },

  // ==========================================
  // THIRD-PARTY PLUGINS - Examples
  // ==========================================
  // External contributors can add their plugins below!

  // Dimano — Prefetch Heatmap for TanStack Router
  '@dimano/ts-devtools-plugin-prefetch-heatmap': {
    packageName: '@dimano/ts-devtools-plugin-prefetch-heatmap',
    title: 'Prefetch Heatmap',
    description:
      'Visualize TanStack Router prefetch intent, hits, and waste with a color overlay and a live metrics panel.',
    requires: {
      packageName: '@tanstack/react-router',
      minVersion: '1.0.0',
    },
    // No `pluginImport`: the default export needs a host object, so it cannot be called in `plugins`
    // helps the host match your plugin deterministically
    pluginId: 'prefetch-heatmap',
    // show a nice card in the marketplace
    logoUrl:
      'https://raw.githubusercontent.com/dimitrianoudi/tanstack-prefetch-heatmap/main/assets/prefetch-heatmap-card.png',
    docsUrl:
      'https://github.com/dimitrianoudi/tanstack-prefetch-heatmap#prefetch-heatmap-devtools-plugin',
    repoUrl: 'https://github.com/dimitrianoudi/tanstack-prefetch-heatmap',
    author: 'Dimitris Anoudis (@dimitrianoudi)',
    framework: 'react',
    isNew: true,
    tags: ['Router', 'Prefetch', 'Analytics', 'Overlay', 'TanStack'],
  },

  // Santos Vilanculos — Inertia 3 Devtools for React
  '@santosvilanculos/bevor-react': {
    packageName: '@santosvilanculos/bevor-react',
    title: 'Inertia 3 Devtools',
    description: 'Inertia 3 devtools built on top of TanStack DevTools',
    pluginImport: {
      importName: 'inertia3DevtoolsPlugin',
      type: 'function',
    },
    pluginId: 'inertia',
    logoUrl:
      'https://raw.githubusercontent.com/santosvilanculos/bevor/main/logo.png',
    docsUrl:
      'https://github.com/SantosVilanculos/bevor/tree/main/packages/react',
    repoUrl: 'https://github.com/SantosVilanculos/bevor',
    author: 'Santos Vilanculos (santosvilanculos@yahoo.com)',
    framework: 'react',
    isNew: true,
    tags: ['TanStack', 'React', 'Inertia', 'Laravel'],
  },

  // Paul Livingstone — SWR Devtools for React
  'swr-devtools-react': {
    packageName: 'swr-devtools-react',
    title: 'SWR Devtools',
    description:
      'Inspect, search, revalidate, edit and delete SWR cache keys in React and Next.js apps.',
    requires: {
      packageName: 'swr',
      minVersion: '2.0.0',
    },
    pluginImport: {
      importName: 'swrDevtoolsPlugin',
      type: 'function',
    },
    pluginId: 'swr',
    logoUrl: 'https://swr-devtools-react.theflyer1983.dev/favicon.svg',
    docsUrl: 'https://swr-devtools-react.theflyer1983.dev/tanstack-devtools/',
    repoUrl: 'https://github.com/TheFlyer1983/swr-devtools-react',
    author: 'Paul Livingstone',
    framework: 'react',
    isNew: true,
    tags: ['SWR', 'data-fetching', 'caching', 'React', 'Next.js', 'TanStack'],
  },
}

/**
 * Returns every plugin in the registry, whatever framework it is for.
 * @returns The plugins in the order they are listed in the registry.
 */
export function getAllPluginMetadata(): Array<PluginMetadata> {
  return Object.values(PLUGIN_REGISTRY)
}
