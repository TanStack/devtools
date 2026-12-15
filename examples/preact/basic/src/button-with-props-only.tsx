import { Button } from './button'
import type { ComponentChildren } from 'preact'

export const ButtonWithProps = (props: { children: ComponentChildren }) => {
  return <Button {...props} />
}
