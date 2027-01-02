import { EventEmitter } from 'node:events'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { normalizePath } from '../src/normalize-path'
import {
  handleDevToolsRequest,
  parseOpenSourceParam,
  stripEnhancedLogPrefix,
} from '../src/utils'
import type { Mock } from 'vitest'

describe('parseOpenSourceParam', () => {
  it('parses simple file:line:column format', () => {
    const result = parseOpenSourceParam('src/file.tsx:26:13')
    expect(result).toStrictEqual({
      file: 'src/file.tsx',
      line: '26',
      column: '13',
    })
  })

  it('parses file path with multiple slashes', () => {
    const result = parseOpenSourceParam('src/components/Header.tsx:100:5')
    expect(result).toStrictEqual({
      file: 'src/components/Header.tsx',
      line: '100',
      column: '5',
    })
  })

  it('parses file path with colons in filename (Windows-style)', () => {
    const result = parseOpenSourceParam('C:/Users/test/file.tsx:10:20')
    expect(result).toStrictEqual({
      file: 'C:/Users/test/file.tsx',
      line: '10',
      column: '20',
    })
  })

  it('returns null for invalid format without line/column', () => {
    const result = parseOpenSourceParam('src/file.tsx')
    expect(result).toBeNull()
  })

  it('returns null for invalid format with only one number', () => {
    const result = parseOpenSourceParam('src/file.tsx:26')
    expect(result).toBeNull()
  })
})

describe('stripEnhancedLogPrefix', () => {
  it('strips the prefix of a link to an HTTPS dev server', () => {
    const result = stripEnhancedLogPrefix([
      '%cLOG%c %cGo to Source: https://localhost:3000/__tsd/open-source?source=%2Fsrc%2Ffile.tsx%3A26%3A13%c \n → ',
      'color:#A0A',
      'color:#FFF',
      'color:#55F',
      'color:#FFF',
      'user message',
    ])
    expect(result).toStrictEqual(['src/file.tsx:26:13', 'user message'])
  })

  it('returns empty array for empty input', () => {
    const result = stripEnhancedLogPrefix([])
    expect(result).toStrictEqual([])
  })

  it('returns args unchanged when no enhanced log URL is present', () => {
    const args = ['hello', 'world', 123]
    const result = stripEnhancedLogPrefix(args)
    expect(result).toStrictEqual(args)
  })

  it('extracts source location and user args from enhanced log format', () => {
    // Simulated enhanced log format:
    // ['%cLOG%c %cGo to Source: http://localhost:3000/__tsd/open-source?source=%2Fsrc%2Ffile.tsx%3A26%3A13%c \n → ', 'style1', 'style2', 'style3', 'style4', 'user message']
    const args = [
      '%cLOG%c %cGo to Source: http://localhost:3000/__tsd/open-source?source=%2Fsrc%2Ffile.tsx%3A26%3A13%c \n → ',
      'color: blue',
      'color: reset',
      'color: green',
      'color: reset',
      'user message',
    ]
    const result = stripEnhancedLogPrefix(args)
    expect(result).toStrictEqual(['src/file.tsx:26:13', 'user message'])
  })

  it('handles multiple user args after enhanced log prefix', () => {
    const args = [
      '%cLOG%c %cGo to Source: http://localhost:3000/__tsd/open-source?source=%2Fsrc%2Fcomponents%2FHeader.tsx%3A100%3A5%c \n → ',
      'style1',
      'style2',
      'style3',
      'style4',
      'message 1',
      { key: 'value' },
      42,
    ]
    const result = stripEnhancedLogPrefix(args)
    expect(result).toStrictEqual([
      'src/components/Header.tsx:100:5',
      'message 1',
      { key: 'value' },
      42,
    ])
  })

  it('handles source location with leading slash by removing it', () => {
    const args = [
      '%cINFO%c %cGo to Source: http://localhost:3000/__tsd/open-source?source=%2Fapp%2Fpage.tsx%3A10%3A1%c \n → ',
      's1',
      's2',
      's3',
      's4',
      'info log',
    ]
    const result = stripEnhancedLogPrefix(args)
    // Leading slash is removed
    expect(result).toStrictEqual(['app/page.tsx:10:1', 'info log'])
  })

  it('applies custom formatter to source location', () => {
    const args = [
      '%cWARN%c %cGo to Source: http://localhost:3000/__tsd/open-source?source=%2Fsrc%2Findex.ts%3A5%3A2%c \n → ',
      's1',
      's2',
      's3',
      's4',
      'warning message',
    ]
    const customFormatter = (loc: string) => `[${loc}]`
    const result = stripEnhancedLogPrefix(args, customFormatter)
    expect(result).toStrictEqual(['[src/index.ts:5:2]', 'warning message'])
  })

  it('handles ANSI prefix format (second variant)', () => {
    // Format: ['\x1b[...]%s\x1b[...]', '%cLOG%c %cGo to Source: ...%c \n → ', 'style...', ..., 'message']
    const args = [
      '\x1b[90m%s\x1b[0m',
      '%cDEBUG%c %cGo to Source: http://localhost:3000/__tsd/open-source?source=%2Fsrc%2Fdebug.ts%3A1%3A1%c \n → ',
      's1',
      's2',
      's3',
      's4',
      'debug output',
    ]
    const result = stripEnhancedLogPrefix(args)
    // The source URL is in index 1, so source location should be extracted from there
    expect(result).toStrictEqual(['src/debug.ts:1:1', 'debug output'])
  })

  it('returns original args when source URL decoding fails', () => {
    const args = [
      '%cLOG%c %cGo to Source: http://localhost:3000/__tsd/open-source?source=%INVALID%c \n → ',
      's1',
      's2',
      's3',
      's4',
      'message',
    ]
    // Should gracefully handle decoding error and return user args without source
    const result = stripEnhancedLogPrefix(args)
    // Since decoding fails, sourceLocation will be empty, so result should just have user args
    expect(result).toStrictEqual(['message'])
  })

  it('handles enhanced log with no user args after style markers', () => {
    const args = [
      'Go to Source: http://localhost:3000/__tsd/open-source?source=%2Fsrc%2Ftest.ts%3A1%3A1%c',
      'style-arg', // This is consumed as a style arg due to %c marker
    ]
    const result = stripEnhancedLogPrefix(args)
    // One %c marker means one style arg follows the source arg, leaving no user args
    expect(result).toStrictEqual(['src/test.ts:1:1'])
  })

  it('handles enhanced log at non-zero index in args array', () => {
    const args = [
      'some prefix',
      '%cERROR%c %cGo to Source: http://localhost:3000/__tsd/open-source?source=%2Fsrc%2Ferror.ts%3A50%3A10%c \n → ',
      's1',
      's2',
      's3',
      's4',
      'error details',
    ]
    const result = stripEnhancedLogPrefix(args)
    expect(result).toStrictEqual(['src/error.ts:50:10', 'error details'])
  })

  it('handles deeply nested path in source location', () => {
    const args = [
      '%cLOG%c %cGo to Source: http://localhost:5173/__tsd/open-source?source=%2Fpackages%2Fdevtools-vite%2Fsrc%2Fplugin.ts%3A123%3A45%c \n → ',
      's1',
      's2',
      's3',
      's4',
      'deep path log',
    ]
    const result = stripEnhancedLogPrefix(args)
    expect(result).toStrictEqual([
      'packages/devtools-vite/src/plugin.ts:123:45',
      'deep path log',
    ])
  })
})

function createMockReq(url?: string) {
  const emitter = new EventEmitter() as unknown as EventEmitter & {
    url?: string
    on: (event: string, listener: (...args: Array<any>) => void) => any
  }
  ;(emitter as any).url = url
  ;(emitter as any).headers = { host: 'localhost:5173' }
  return emitter as any
}

function createMockRes() {
  return {
    statusCode: 200,
    setHeader: vi.fn<(name: string, value: string) => void>(),
    write: vi.fn<(chunk: string) => void>(),
    end: vi.fn<(chunk?: string) => void>(),
  }
}

describe('handleDevToolsRequest', () => {
  let next: Mock<(err?: unknown) => void>
  let cb: Mock<(data: any) => void>

  beforeEach(() => {
    next = vi.fn<(err?: unknown) => void>()
    cb = vi.fn<(data: any) => void>()
  })

  it('calls next() when url does not include __tsd', () => {
    const req = createMockReq('/some/other/path')
    const res = createMockRes()

    handleDevToolsRequest(req, res as any, next, cb)

    expect(next).toHaveBeenCalledTimes(1)
    expect(cb).not.toHaveBeenCalled()
    expect(res.setHeader).not.toHaveBeenCalled()
    expect(res.write).not.toHaveBeenCalled()
    expect(res.end).not.toHaveBeenCalled()
  })

  it('handles __tsd/open-source with valid source and responds/ends', () => {
    const file = 'src/file.ts'
    const line = '12'
    const column = '5'
    const url = `/__tsd/open-source?source=${encodeURIComponent(`${file}:${line}:${column}`)}`

    const req = createMockReq(url)
    const res = createMockRes()

    handleDevToolsRequest(req, res as any, next, cb)

    // callback payload
    expect(cb).toHaveBeenCalledTimes(1)
    const payload = cb.mock.calls[0]?.[0]
    expect(payload).toMatchObject({
      type: 'open-source',
      routine: 'open-source',
    })
    expect(payload.data.line).toBe(line)
    expect(payload.data.column).toBe(column)

    const expectedSource = normalizePath(`${process.cwd()}/${file}`)
    expect(payload.data.source).toBe(expectedSource)

    // response behavior
    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'text/html')
    expect(res.write).toHaveBeenCalledWith('<script> window.close(); </script>')
    expect(res.end).toHaveBeenCalledWith()

    // next() is not called for handled route
    expect(next).not.toHaveBeenCalled()
  })

  it('keeps the absolute path of a source file outside cwd', () => {
    // A monorepo package, or Vite run from another directory: the injected
    // source is not under cwd, so it keeps its absolute path.
    const file = normalizePath(resolve(process.cwd(), '../../package.json'))
    const req = createMockReq(
      `/__tsd/open-source?source=${encodeURIComponent(`${file}:1:1`)}`,
    )
    const res = createMockRes()

    handleDevToolsRequest(req, res as any, next, cb)

    expect(cb.mock.calls[0]?.[0].data.source).toBe(file)
  })

  it('answers 400 for __tsd/open-source when source is missing', () => {
    const req = createMockReq('/__tsd/open-source')
    const res = createMockRes()

    handleDevToolsRequest(req, res as any, next, cb)

    expect(cb).not.toHaveBeenCalled()
    expect(res.statusCode).toBe(400)
    expect(res.end).toHaveBeenCalledWith()
    expect(next).not.toHaveBeenCalled()
  })

  it('answers 400 for __tsd/open-source when source is malformed', () => {
    const malformed = encodeURIComponent('src/file.ts:abc:def')
    const req = createMockReq(`/__tsd/open-source?source=${malformed}`)
    const res = createMockRes()

    handleDevToolsRequest(req, res as any, next, cb)

    expect(cb).not.toHaveBeenCalled()
    expect(res.statusCode).toBe(400)
    expect(res.end).toHaveBeenCalledWith()
    expect(next).not.toHaveBeenCalled()
  })

  it('parses JSON body for other __tsd requests and writes OK', () => {
    const req = createMockReq('/__tsd/some-endpoint')
    const res = createMockRes()

    handleDevToolsRequest(req, res as any, next, cb)

    // simulate streaming body
    const chunks = [Buffer.from('{"foo":'), Buffer.from('1}')]
    req.emit('data', chunks[0])
    req.emit('data', chunks[1])
    req.emit('end')

    expect(cb).toHaveBeenCalledTimes(1)
    expect(cb).toHaveBeenCalledWith({ foo: 1 })
    expect(res.write).toHaveBeenCalledWith('OK')
    expect(res.end).toHaveBeenCalledWith()

    // these are not used in this branch
    expect(res.setHeader).not.toHaveBeenCalled()
    expect(next).not.toHaveBeenCalled()
  })

  it('swallows JSON parse errors but still writes OK', () => {
    const req = createMockReq('/__tsd/another')
    const res = createMockRes()

    handleDevToolsRequest(req, res as any, next, cb)
    req.emit('data', Buffer.from('{ invalid json'))
    req.emit('end')

    expect(cb).not.toHaveBeenCalled()
    expect(res.write).toHaveBeenCalledWith('OK')
    expect(res.end).toHaveBeenCalledWith()
  })
})
