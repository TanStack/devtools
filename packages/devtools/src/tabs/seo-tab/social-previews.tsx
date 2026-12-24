import { Section, SectionDescription } from '@tanstack/devtools-ui'
import { For, createSignal } from 'solid-js'
import { createHeadChanges } from '../../hooks/use-head-changes'
import { createStyles } from '../../styles/use-styles'

const SOCIALS = [
  {
    network: 'Facebook',
    tags: [
      { key: 'og:title', prop: 'title' },
      { key: 'og:description', prop: 'description' },
      { key: 'og:image', prop: 'image' },
      { key: 'og:url', prop: 'url' },
    ],
    color: '#4267B2', // semantic-color-exempt: vendor-mark
  },
  {
    network: 'X/Twitter',
    tags: [
      { key: 'twitter:title', prop: 'title' },
      { key: 'twitter:description', prop: 'description' },
      { key: 'twitter:image', prop: 'image' },
      { key: 'twitter:url', prop: 'url' },
    ],
    color: '#1DA1F2', // semantic-color-exempt: vendor-mark
  },
  {
    network: 'LinkedIn',
    tags: [
      { key: 'og:title', prop: 'title' },
      { key: 'og:description', prop: 'description' },
      { key: 'og:image', prop: 'image' },
      { key: 'og:url', prop: 'url' },
    ],
    color: '#0077B5', // semantic-color-exempt: vendor-mark
  },
  {
    network: 'Discord',
    tags: [
      { key: 'og:title', prop: 'title' },
      { key: 'og:description', prop: 'description' },
      { key: 'og:image', prop: 'image' },
      { key: 'og:url', prop: 'url' },
    ],
    color: '#5865F2', // semantic-color-exempt: vendor-mark
  },
  {
    network: 'Slack',
    tags: [
      { key: 'og:title', prop: 'title' },
      { key: 'og:description', prop: 'description' },
      { key: 'og:image', prop: 'image' },
      { key: 'og:url', prop: 'url' },
    ],
    color: '#4A154B', // semantic-color-exempt: vendor-mark
  },
  {
    network: 'Mastodon',
    tags: [
      { key: 'og:title', prop: 'title' },
      { key: 'og:description', prop: 'description' },
      { key: 'og:image', prop: 'image' },
      { key: 'og:url', prop: 'url' },
    ],
    color: '#6364FF', // semantic-color-exempt: vendor-mark
  },
  {
    network: 'Bluesky',
    tags: [
      { key: 'og:title', prop: 'title' },
      { key: 'og:description', prop: 'description' },
      { key: 'og:image', prop: 'image' },
      { key: 'og:url', prop: 'url' },
    ],
    color: '#1185FE', // semantic-color-exempt: vendor-mark
  },
  // Add more networks as needed
]

type SocialMeta = {
  title?: string
  description?: string
  image?: string
  url?: string
}

type SocialReport = {
  network: string
  found: Partial<SocialMeta>
  missing: Array<string>
}

/**
 * Renders the card a social network may display for a shared link. Placeholders stand in for a
 * missing image, title or description, and the address of the page for a missing URL.
 * @param props - The tags found on the page, and the name and brand color of the network.
 * @returns The preview card.
 */
function SocialPreview(props: {
  meta: SocialMeta
  color: string
  network: string
}) {
  const styles = createStyles()

  return (
    <div class={styles().seoPreviewCard}>
      <div
        class={styles().seoPreviewHeader}
        data-testid="social-preview-heading"
      >
        <span
          aria-hidden="true"
          class={styles().seoPreviewNetworkDot}
          style={{ background: props.color }}
        />
        {props.network} Preview
      </div>
      {props.meta.image ? (
        <img
          src={props.meta.image}
          alt="Preview"
          class={styles().seoPreviewImage}
        />
      ) : (
        <div
          class={`${styles().seoPreviewImage} ${styles().seoPreviewImagePlaceholder}`}
        >
          No image
        </div>
      )}
      <div class={styles().seoPreviewTitle} data-testid="social-preview-title">
        {props.meta.title || 'No Title'}
      </div>
      <div class={styles().seoPreviewDesc}>
        {props.meta.description || 'No Description'}
      </div>
      <div class={styles().seoPreviewUrl}>
        {props.meta.url || window.location.href}
      </div>
    </div>
  )
}

/**
 * Previews the current page as a shared link on each supported social network, and lists the meta
 * tags that are missing. It updates when the `<head>` of the page changes.
 * @returns The section with a preview for each network.
 */
export function SocialPreviewsSection() {
  const [reports, setReports] = createSignal<Array<SocialReport>>(analyzeHead())
  const styles = createStyles()

  /**
   * Looks for the meta tags of each network in the `<head>`. Tags without content count as missing.
   * @returns One report per network, in the order of `SOCIALS`.
   */
  function analyzeHead(): Array<SocialReport> {
    const metaTags = Array.from(document.head.querySelectorAll('meta'))
    const nextReports: Array<SocialReport> = []

    for (const social of SOCIALS) {
      const found: Partial<SocialMeta> = {}
      const missing: Array<string> = []
      for (const tag of social.tags) {
        const meta = metaTags.find(
          (m) =>
            (tag.key.includes('twitter:')
              ? false
              : m.getAttribute('property') === tag.key) ||
            m.getAttribute('name') === tag.key,
        )

        if (meta && meta.getAttribute('content')) {
          found[tag.prop as keyof SocialMeta] =
            meta.getAttribute('content') || undefined
        } else {
          missing.push(tag.key)
        }
      }
      nextReports.push({ network: social.network, found, missing })
    }
    return nextReports
  }

  createHeadChanges(() => {
    setReports(analyzeHead())
  })

  return (
    <Section>
      <SectionDescription>
        See how your current page will look when shared on popular social
        networks. The tool checks for essential meta tags and highlights any
        that are missing.
      </SectionDescription>
      <div class={styles().seoPreviewSection}>
        <For each={reports()}>
          {(report, i) => {
            const social = () => SOCIALS[i()]
            return (
              <div>
                <SocialPreview
                  meta={report.found}
                  color={social()!.color}
                  network={social()!.network}
                />
                {report.missing.length > 0 ? (
                  <>
                    <div class={styles().seoMissingTagsSection}>
                      <strong>Missing tags for {social()?.network}:</strong>

                      <ul class={styles().seoMissingTagsList}>
                        <For each={report.missing}>
                          {(tag) => (
                            <li class={styles().seoMissingTag}>{tag}</li>
                          )}
                        </For>
                      </ul>
                    </div>
                  </>
                ) : null}
              </div>
            )
          }}
        </For>
      </div>
    </Section>
  )
}
