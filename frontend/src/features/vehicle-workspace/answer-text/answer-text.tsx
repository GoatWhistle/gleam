import { Children, type ReactNode } from "react"
import Markdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"
import { ScrollArea } from "@/shared/ui"
import { AnswerInline, type AnswerTextProps } from "./answer-inline"
import styles from "./answer-text.module.css"

const DROPPED = ["a", "img", "pre", "code", "hr", "h1", "h2", "h3", "h4", "h5", "h6"]
const PLUGINS = [remarkGfm]

type Inline = Omit<AnswerTextProps, "text">

function withSegments(children: ReactNode, inline: Inline): ReactNode {
  return Children.map(children, (child) =>
    typeof child === "string" ? <AnswerInline text={child} {...inline} /> : child,
  )
}

function components(inline: Inline): Components {
  return {
    p: ({ children }) => <p className={styles.paragraph}>{withSegments(children, inline)}</p>,
    li: ({ children }) => <li className={styles.item}>{withSegments(children, inline)}</li>,
    ul: ({ children }) => <ul className={styles.list}>{children}</ul>,
    ol: ({ children, start }) => (
      <ol className={styles.list} start={start}>
        {children}
      </ol>
    ),
    strong: ({ children }) => <strong>{withSegments(children, inline)}</strong>,
    em: ({ children }) => <em>{withSegments(children, inline)}</em>,
    del: ({ children }) => <span>{withSegments(children, inline)}</span>,
    table: ({ children }) => (
      <ScrollArea className={styles.table}>
        <table>{children}</table>
      </ScrollArea>
    ),
    th: ({ children }) => <th>{withSegments(children, inline)}</th>,
    td: ({ children }) => <td>{withSegments(children, inline)}</td>,
  }
}

export function AnswerText({ text, ...inline }: AnswerTextProps) {
  return (
    <div className={styles.text}>
      <Markdown
        remarkPlugins={PLUGINS}
        components={components(inline)}
        disallowedElements={DROPPED}
        unwrapDisallowed
        skipHtml
      >
        {text}
      </Markdown>
    </div>
  )
}
