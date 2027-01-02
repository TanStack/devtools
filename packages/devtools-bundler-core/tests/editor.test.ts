import { describe, expect, it, vi } from 'vitest'
import { handleOpenSource } from '../src/editor'
import type { EditorConfig } from '../src/editor'

describe('handleOpenSource', () => {
  it('calls openInEditor with source, stringified line and column when all provided', async () => {
    const openInEditor = vi
      .fn<EditorConfig['open']>()
      .mockResolvedValue(undefined)
    await handleOpenSource({
      data: {
        type: 'open-source',
        data: { source: '/app/routes/foo.tsx', line: 10, column: 5 },
      },
      openInEditor,
    })
    expect(openInEditor).toHaveBeenCalledTimes(1)
    expect(openInEditor).toHaveBeenCalledWith('/app/routes/foo.tsx', '10', '5')
  })

  it('calls openInEditor with source only when line and column are undefined', async () => {
    const openInEditor = vi
      .fn<EditorConfig['open']>()
      .mockResolvedValue(undefined)
    await handleOpenSource({
      data: { type: 'open-source', data: { source: '/app/routes/bar.tsx' } },
      openInEditor,
    })
    expect(openInEditor).toHaveBeenCalledTimes(1)
    expect(openInEditor).toHaveBeenCalledWith(
      '/app/routes/bar.tsx',
      undefined,
      undefined,
    )
  })

  it('does NOT call openInEditor and returns undefined when source is absent', async () => {
    const openInEditor = vi.fn<EditorConfig['open']>()
    const result = await handleOpenSource({
      data: { type: 'open-source', data: { line: 1, column: 2 } },
      openInEditor,
    })
    expect(openInEditor).not.toHaveBeenCalled()
    expect(result).toBeUndefined()
  })

  it('treats falsy line: 0 and column: 0 as undefined (truthy check in impl)', async () => {
    const openInEditor = vi
      .fn<EditorConfig['open']>()
      .mockResolvedValue(undefined)
    await handleOpenSource({
      data: {
        type: 'open-source',
        data: { source: '/app/routes/baz.tsx', line: 0, column: 0 },
      },
      openInEditor,
    })
    expect(openInEditor).toHaveBeenCalledTimes(1)
    expect(openInEditor).toHaveBeenCalledWith(
      '/app/routes/baz.tsx',
      undefined,
      undefined,
    )
  })

  it('calls openInEditor with stringified line and undefined column when only line is provided', async () => {
    const openInEditor = vi
      .fn<EditorConfig['open']>()
      .mockResolvedValue(undefined)
    await handleOpenSource({
      data: {
        type: 'open-source',
        data: { source: '/app/routes/qux.tsx', line: 42 },
      },
      openInEditor,
    })
    expect(openInEditor).toHaveBeenCalledTimes(1)
    expect(openInEditor).toHaveBeenCalledWith(
      '/app/routes/qux.tsx',
      '42',
      undefined,
    )
  })
})

describe('shell-special paths (Cursor wrapper)', () => {
  it('detects parentheses, brackets, dollar and spaces', async () => {
    const { hasShellMetacharacters } = await import('../src/editor')
    expect(
      hasShellMetacharacters('/app/src/pages/(dashboard)/AlertFilters.tsx'),
    ).toBe(true)
    expect(hasShellMetacharacters('/app/src/routes/[id]/page.tsx')).toBe(true)
    expect(hasShellMetacharacters('/app/src/routes/$id/page.tsx')).toBe(true)
    expect(hasShellMetacharacters('/app/my project/page.tsx')).toBe(true)
    expect(hasShellMetacharacters('/app/src/pages/alerts/page.tsx')).toBe(false)
  })

  it('single-quotes the target so the wrapper eval keeps it intact', async () => {
    const { buildCursorOpenArgs } = await import('../src/editor')
    expect(
      buildCursorOpenArgs(
        '/app/src/pages/(dashboard)/AlertFilters.tsx',
        '27',
        '9',
      ),
    ).toStrictEqual([
      '-r',
      '-g',
      `'/app/src/pages/(dashboard)/AlertFilters.tsx:27:9'`,
    ])
    expect(
      buildCursorOpenArgs("/app/it's/page.tsx", undefined, undefined),
    ).toStrictEqual(['-r', '-g', `'/app/it'\\''s/page.tsx'`])
  })

  it('resolves cursor from env before processes, like launch-editor', async () => {
    const { resolveCursorCommand } = await import('../src/editor')
    expect(
      resolveCursorCommand({ LAUNCH_EDITOR: 'cursor' }, 'darwin', ''),
    ).toBe('cursor')
    expect(
      resolveCursorCommand({ LAUNCH_EDITOR: 'code' }, 'darwin', 'Cursor'),
    ).toBeUndefined()
    expect(
      resolveCursorCommand(
        {},
        'darwin',
        '/Applications/Cursor.app/Contents/MacOS/Cursor',
      ),
    ).toBe('cursor')
    expect(
      resolveCursorCommand({ EDITOR: 'vim' }, 'linux', 'vim'),
    ).toBeUndefined()
    expect(resolveCursorCommand({ VISUAL: 'cursor' }, 'linux', '')).toBe(
      'cursor',
    )
  })
})
