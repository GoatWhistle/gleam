import { clsx } from "clsx"
import type { HTMLAttributes, Ref } from "react"
import styles from "./scroll-area.module.css"

interface ScrollAreaProps extends HTMLAttributes<HTMLDivElement> {
  readonly ref?: Ref<HTMLDivElement>
}

export function ScrollArea({ ref, className, ...props }: ScrollAreaProps) {
  return <div {...props} ref={ref} className={clsx(styles.area, className)} />
}
