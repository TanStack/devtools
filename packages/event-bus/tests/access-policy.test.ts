import { networkInterfaces } from 'node:os'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkAccess } from '../src/server/access-policy'
import type { IncomingMessage } from 'node:http'
import type { AccessPolicy } from '../src/server/access-policy'

vi.mock(import('node:os'), async (importOriginal) => {
  const actual = await importOriginal()
  const mocked = { networkInterfaces: vi.fn<typeof networkInterfaces>() }
  return { ...actual, ...mocked, default: { ...actual.default, ...mocked } }
})

const check = (
  headers: Record<string, string>,
  policy: Partial<AccessPolicy> = {},
) =>
  checkAccess({ headers } as unknown as IncomingMessage, {
    host: 'localhost',
    allowedHosts: [],
    allowedOrigins: [],
    ...policy,
  })

const checkOrigin = (origin: string, policy?: Partial<AccessPolicy>) =>
  check({ host: 'localhost:4206', origin }, policy)

describe('checkAccess', () => {
  beforeEach(() => {
    vi.mocked(networkInterfaces).mockReturnValue({
      en0: [{ address: '192.168.0.5' }] as any,
    })
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it.each([
    'http://localhost:5173',
    'https://localhost',
    'http://app.localhost:3000',
    'http://127.0.0.1:5173',
    'http://[::1]:5173',
    'http://0.0.0.0:5173',
    'capacitor://localhost',
    'http://192.168.0.5:5173',
  ])('should allow the local origin %s', (origin) => {
    expect(checkOrigin(origin)).toBeNull()
  })

  it.each([
    'https://other.example',
    'http://localhost.other.example',
    'http://notlocalhost',
    'http://203.0.113.7',
    'http://192.168.0.6:5173',
    'null',
    'not a url',
  ])('should refuse the origin %s', (origin) => {
    expect(checkOrigin(origin)).toBe(`origin: ${origin}`)
  })

  it('should allow a request without an origin', () => {
    expect(check({ host: 'localhost:4206' })).toBeNull()
  })

  it.each(['127.0.0.1:4206', '[::1]:4206', '10.0.0.2:4206', 'LOCALHOST'])(
    'should allow the host %s',
    (host) => {
      expect(check({ host })).toBeNull()
    },
  )

  it('should refuse a domain that points to this machine', () => {
    expect(check({ host: 'other.example:4206' })).toBe(
      'host: other.example:4206',
    )
    expect(
      check({
        host: 'other.example:4206',
        origin: 'http://other.example:4206',
      }),
    ).toBe('host: other.example:4206')
  })

  it('should refuse a request without a host', () => {
    expect(check({})).toBe('host: ')
  })

  it("should read ':authority' of an HTTP/2 request", () => {
    expect(check({ ':authority': 'localhost:5173' })).toBeNull()
    expect(check({ ':authority': 'other.example' })).toBe('host: other.example')
  })

  it('should allow an origin on the host the request is for', () => {
    const headers = { host: '10.0.0.2:5173', origin: 'https://10.0.0.2:5173' }
    expect(check(headers)).toBeNull()
    expect(check({ ...headers, origin: 'https://10.0.0.3:5173' })).toBe(
      'origin: https://10.0.0.3:5173',
    )
  })

  it('should allow the configured host', () => {
    const policy = { host: 'My-App.test' }
    expect(checkOrigin('http://my-app.test:5173', policy)).toBeNull()
    expect(check({ host: 'my-app.test:4206' }, policy)).toBeNull()
  })

  it("should allow the names in 'allowedHosts'", () => {
    const policy = { allowedHosts: ['my-app.test', '.tunnel.test'] }
    expect(checkOrigin('https://my-app.test', policy)).toBeNull()
    expect(checkOrigin('https://tunnel.test', policy)).toBeNull()
    expect(checkOrigin('https://abc.tunnel.test', policy)).toBeNull()
    expect(check({ host: 'abc.tunnel.test' }, policy)).toBeNull()
    expect(checkOrigin('https://sub.my-app.test', policy)).not.toBeNull()
    expect(checkOrigin('https://eviltunnel.test', policy)).not.toBeNull()
  })

  it.each([
    ['bücher.test', 'xn--bcher-kva.test'],
    ['BÜCHER.test', 'xn--bcher-kva.test'],
    ['.bücher.test', 'xn--bcher-kva.test'],
    ['.bücher.test', 'app.xn--bcher-kva.test'],
  ])('should compare the name %s in ASCII with %s', (name, hostname) => {
    for (const policy of [{ allowedHosts: [name] }, { host: name }]) {
      expect(checkOrigin(`https://${hostname}`, policy)).toBeNull()
      expect(check({ host: `${hostname}:4206` }, policy)).toBeNull()
      expect(checkOrigin('https://xn--other.test', policy)).not.toBeNull()
    }
  })

  it('should ignore a dot at the end of a name', () => {
    expect(checkOrigin('http://localhost.:5173')).toBeNull()
    expect(checkOrigin('http://app.localhost.:5173')).toBeNull()
    expect(check({ host: 'localhost.:4206' })).toBeNull()
    for (const allowedHosts of [['my-app.test'], ['my-app.test.']]) {
      for (const hostname of ['my-app.test', 'my-app.test.']) {
        expect(checkOrigin(`https://${hostname}`, { allowedHosts })).toBeNull()
        expect(check({ host: hostname }, { allowedHosts })).toBeNull()
      }
    }
    expect(
      checkOrigin('https://abc.tunnel.test', {
        allowedHosts: ['.tunnel.test.'],
      }),
    ).toBeNull()
    expect(checkOrigin('https://other.example.')).not.toBeNull()
  })

  it.each(['fd00::1', 'FD00:0::1', '[fd00::1]', '[FD00:0::1]'])(
    'should allow the IPv6 address %s',
    (name) => {
      for (const policy of [{ allowedHosts: [name] }, { host: name }]) {
        expect(checkOrigin('http://[fd00::1]:3000', policy)).toBeNull()
        expect(check({ host: '[fd00::1]:4206' }, policy)).toBeNull()
        expect(checkOrigin('http://[fd00::2]:3000', policy)).not.toBeNull()
      }
    },
  )

  it.each([
    '',
    '.',
    '..',
    'a b',
    'https://other.example',
    'x@other.example',
    'other.example/path',
    'other.example?query',
    'other.example#hash',
    'other.example\\path',
    '.other.example/path',
  ])('should allow nothing for the invalid name %o', (name) => {
    for (const policy of [{ allowedHosts: [name] }, { host: name }]) {
      expect(checkOrigin('https://other.example', policy)).not.toBeNull()
      expect(checkOrigin('https://other.example.', policy)).not.toBeNull()
      expect(checkOrigin('https://other.example..', policy)).not.toBeNull()
      expect(check({ host: 'other.example' }, policy)).not.toBeNull()
    }
  })

  it("should allow every host but no more origins with 'allowedHosts: true'", () => {
    const policy = { allowedHosts: true } as const
    expect(check({ host: 'other.example' }, policy)).toBeNull()
    expect(checkOrigin('https://other.example', policy)).not.toBeNull()
    expect(
      check({ host: 'other.example', origin: 'http://other.example' }, policy),
    ).not.toBeNull()
  })

  it("should allow the origins in 'allowedOrigins'", () => {
    const policy = {
      allowedOrigins: ['https://my-app.test', /^https:\/\/pr-\d+\.test$/g],
    }
    expect(checkOrigin('https://my-app.test', policy)).toBeNull()
    expect(checkOrigin('http://my-app.test', policy)).not.toBeNull()
    expect(checkOrigin('https://pr-1.test', policy)).toBeNull()
    expect(checkOrigin('https://pr-1.test', policy)).toBeNull()
    expect(checkOrigin('https://pr-x.test', policy)).not.toBeNull()
  })
})
