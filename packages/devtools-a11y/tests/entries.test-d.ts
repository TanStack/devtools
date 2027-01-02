import { describe, expectTypeOf, it } from 'vitest'
import * as angular from '../src/angular'
import * as core from '../src/core'
import * as preact from '../src/preact'
import * as react from '../src/react'
import * as solid from '../src/solid'
import * as svelte from '../src/svelte'
import * as vue from '../src/vue'
import type * as angularProduction from '../src/angular/production'
import type * as coreProduction from '../src/core/production'
import type * as preactProduction from '../src/preact/production'
import type * as reactProduction from '../src/react/production'
import type * as solidProduction from '../src/solid/production'
import type * as svelteProduction from '../src/svelte/production'
import type * as vueProduction from '../src/vue/production'

describe('entries', () => {
  it('should expose the same core type from the root and production entries', () => {
    expectTypeOf(core.A11yDevtoolsCore).toEqualTypeOf<
      typeof coreProduction.A11yDevtoolsCore
    >()
  })

  it('should expose the same react types from the root and production entries', () => {
    expectTypeOf(react.A11yDevtoolsPanel).toEqualTypeOf<
      typeof reactProduction.A11yDevtoolsPanel
    >()
    expectTypeOf(react.a11yDevtoolsPlugin).toEqualTypeOf<
      typeof reactProduction.a11yDevtoolsPlugin
    >()
  })

  it('should expose the same solid types from the root and production entries', () => {
    expectTypeOf(solid.A11yDevtoolsPanel).toEqualTypeOf<
      typeof solidProduction.A11yDevtoolsPanel
    >()
    expectTypeOf(solid.a11yDevtoolsPlugin).toEqualTypeOf<
      typeof solidProduction.a11yDevtoolsPlugin
    >()
  })

  it('should expose the same preact types from the root and production entries', () => {
    expectTypeOf(preact.A11yDevtoolsPanel).toEqualTypeOf<
      typeof preactProduction.A11yDevtoolsPanel
    >()
    expectTypeOf(preact.a11yDevtoolsPlugin).toEqualTypeOf<
      typeof preactProduction.a11yDevtoolsPlugin
    >()
  })

  it('should expose the same vue types from the root and production entries', () => {
    expectTypeOf(vue.A11yDevtoolsPanel).toEqualTypeOf<
      typeof vueProduction.A11yDevtoolsPanel
    >()
    expectTypeOf(vue.a11yDevtoolsPlugin).toEqualTypeOf<
      typeof vueProduction.a11yDevtoolsPlugin
    >()
  })

  it('should expose the same svelte types from the root and production entries', () => {
    expectTypeOf(svelte.A11yDevtoolsPanel).toEqualTypeOf<
      typeof svelteProduction.A11yDevtoolsPanel
    >()
    expectTypeOf(svelte.a11yDevtoolsPlugin).toEqualTypeOf<
      typeof svelteProduction.a11yDevtoolsPlugin
    >()
  })

  it('should expose the same angular types from the root and production entries', () => {
    expectTypeOf(angular.A11yDevtoolsPanel).toEqualTypeOf<
      typeof angularProduction.A11yDevtoolsPanel
    >()
    expectTypeOf(angular.a11yDevtoolsPlugin).toEqualTypeOf<
      typeof angularProduction.a11yDevtoolsPlugin
    >()
  })
})
