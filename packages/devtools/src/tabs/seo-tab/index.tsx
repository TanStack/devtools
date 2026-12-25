import { MainPanel } from '@tanstack/devtools-ui'
import { Show, createSignal } from 'solid-js'
import {
  WorkbenchSecondaryTab,
  WorkbenchSecondaryTabs,
} from '../../components/workbench-secondary-tabs'
import { createStyles } from '../../styles/use-styles'
import { SerpPreviewSection } from './serp-preview'
import { SocialPreviewsSection } from './social-previews'

type SeoSubView = 'social-previews' | 'serp-preview'

/**
 * Previews how the current page looks when shared or found in a search, starting with social
 * networks.
 * @returns The SEO page, with a switch between the social and the search result previews.
 */
export const SeoTab = () => {
  const [activeView, setActiveView] =
    createSignal<SeoSubView>('social-previews')
  const styles = createStyles()

  return (
    <div
      data-testid="seo-workspace"
      data-tsd-surface
      class={styles().seoWorkspace}
    >
      <WorkbenchSecondaryTabs ariaLabel="SEO sections">
        <WorkbenchSecondaryTab
          selected={activeView() === 'social-previews'}
          ariaCurrent={activeView() === 'social-previews' ? 'page' : undefined}
          onClick={() => setActiveView('social-previews')}
        >
          Social previews
        </WorkbenchSecondaryTab>
        <WorkbenchSecondaryTab
          selected={activeView() === 'serp-preview'}
          ariaCurrent={activeView() === 'serp-preview' ? 'page' : undefined}
          onClick={() => setActiveView('serp-preview')}
        >
          SERP preview
        </WorkbenchSecondaryTab>
      </WorkbenchSecondaryTabs>

      <MainPanel withPadding class={styles().seoContent}>
        <Show when={activeView() === 'social-previews'}>
          <SocialPreviewsSection />
        </Show>
        <Show when={activeView() === 'serp-preview'}>
          <SerpPreviewSection />
        </Show>
      </MainPanel>
    </div>
  )
}
