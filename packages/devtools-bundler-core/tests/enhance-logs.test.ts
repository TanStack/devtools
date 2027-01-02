import { describe, expect, it } from 'vitest'
import { enhanceConsoleLog } from '../src/enhance-logs'

const removeEmptySpace = (str: string) => {
  return str.replace(/\s/g, '').trim()
}

describe('enhance-logs', () => {
  it('adds enhanced console.logs to console.log()', () => {
    const output = removeEmptySpace(
      enhanceConsoleLog(
        `
        console.log('This is a log')
        `,
        'test.jsx',
        3000,
      )!.code,
    )
    expect(output).toContain(
      'http://localhost:3000/__tsd/open-source?source=test.jsx',
    )
    expect(output).toContain('test.jsx:2:9')
    expect(output).toContain(removeEmptySpace("'This is a log'"))
  })

  it('uses the protocol of the dev server for the link', () => {
    const output = enhanceConsoleLog(
      `console.log('This is a log')`,
      'test.jsx',
      3000,
      'https',
    )!.code
    expect(output).toContain(
      'Go to Source: https://localhost:3000/__tsd/open-source?source=test.jsx',
    )
  })

  it('does not add enhanced console.logs to console.log that is not called', () => {
    const output = enhanceConsoleLog(
      `
        console.log 
        `,
      'test.jsx',
      3000,
    )
    expect(output).toBeUndefined()
  })

  it('does not add enhanced console.logs to console.log that is inside a comment', () => {
    const output = enhanceConsoleLog(
      `
        // console.log('This is a log')
        `,
      'test.jsx',
      3000,
    )
    expect(output).toBeUndefined()
  })

  it('does not add enhanced console.logs to console.log that is inside a multiline comment', () => {
    const output = enhanceConsoleLog(
      `
        /*
        console.log('This is a log')
        */
        `,
      'test.jsx',
      3000,
    )
    expect(output).toBeUndefined()
  })

  it('does not add enhanced console.error to console.error that is inside a comment', () => {
    const output = enhanceConsoleLog(
      `
        // console.error('This is a log')
        `,
      'test.jsx',
      3000,
    )
    expect(output).toBeUndefined()
  })

  it('does not add enhanced console.error to console.error that is inside a multiline comment', () => {
    const output = enhanceConsoleLog(
      `
        /*
        console.error('This is a log')
        */
        `,
      'test.jsx',
      3000,
    )
    expect(output).toBeUndefined()
  })

  it('adds enhanced console.error to console.error()', () => {
    const output = removeEmptySpace(
      enhanceConsoleLog(
        `
        console.error('This is a log')
        `,
        'test.jsx',
        3000,
      )!.code,
    )
    expect(output).toContain(
      'http://localhost:3000/__tsd/open-source?source=test.jsx',
    )
    expect(output).toContain('test.jsx:2:9')
    expect(output).toContain(removeEmptySpace("'This is a log'"))
  })

  it('does not add enhanced console.error to console.error that is not called', () => {
    const output = enhanceConsoleLog(
      `
        console.log 
        `,
      'test.jsx',
      3000,
    )
    expect(output).toBeUndefined()
  })

  it('adds enhanced console.log with css formatting to console.log()', () => {
    const output = removeEmptySpace(
      enhanceConsoleLog(
        `
        console.log('This is a log')
        `,
        'test.jsx',
        3000,
      )!.code,
    )
    expect(output).toContain('color:#A0A')
    expect(output).toContain('color:#FFF')
    expect(output).toContain('color:#55F')
    expect(output).toContain('color:#FFF')
  })
})
