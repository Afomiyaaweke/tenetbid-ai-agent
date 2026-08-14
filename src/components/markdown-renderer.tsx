'use client'

import { useState, useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from '@/lib/utils'
import { Copy, Check } from 'lucide-react'

function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {}
  }
  return (
    <button
      onClick={handleCopy}
      className="inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground px-1.5 py-0.5 rounded transition-colors"
      title="Copy to clipboard"
    >
      {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
      {label && <span>{copied ? 'Copied!' : label}</span>}
    </button>
  )
}

// Extract plain text from table children for copy
function extractTextFromChildren(children: any): string {
  if (typeof children === 'string') return children
  if (Array.isArray(children)) return children.map(extractTextFromChildren).join('')
  if (children?.props?.children) return extractTextFromChildren(children.props.children)
  return ''
}

export function MarkdownRenderer({ content, className }: { content: string; className?: string }) {
  return (
    <div className={cn('max-w-none break-words text-sm text-foreground', className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="my-2 leading-relaxed">{children}</p>,
          h1: ({ children }) => <h1 className="text-xl font-bold my-3 text-foreground">{children}</h1>,
          h2: ({ children }) => (
            <h2 className="text-lg font-bold my-3 text-foreground flex items-center gap-2 group">
              {children}
            </h2>
          ),
          h3: ({ children }) => <h3 className="text-base font-semibold my-2 text-foreground">{children}</h3>,
          ul: ({ children }) => <ul className="list-disc pl-5 my-2 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 my-2 space-y-1">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          table: ({ children }) => {
            // Build TSV for clipboard copy
            const buildTsv = () => {
              const rows: string[][] = []
              const collect = (node: any) => {
                if (!node) return
                if (Array.isArray(node)) {
                  node.forEach(collect)
                  return
                }
                if (node?.type === 'thead' || node?.type === 'tbody') {
                  collect(node.props?.children)
                  return
                }
                if (node?.type === 'tr') {
                  const cells: string[] = []
                  const cellNodes = node.props?.children
                  const collectCells = (n: any) => {
                    if (!n) return
                    if (Array.isArray(n)) { n.forEach(collectCells); return }
                    if (n?.type === 'th' || n?.type === 'td') {
                      cells.push(extractTextFromChildren(n.props?.children).trim())
                    }
                  }
                  collectCells(cellNodes)
                  rows.push(cells)
                  return
                }
              }
              collect(children)
              return rows.map((r) => r.join('\t')).join('\n')
            }
            return (
              <div className="my-3 overflow-x-auto rounded-md border border-border relative group/table">
                <div className="absolute top-1 right-1 z-10 opacity-0 group-hover/table:opacity-100 transition-opacity bg-card/80 backdrop-blur rounded">
                  <CopyButton text={buildTsv()} label="Copy table" />
                </div>
                <table className="w-full text-sm">{children}</table>
              </div>
            )
          },
          thead: ({ children }) => <thead className="bg-muted/50">{children}</thead>,
          th: ({ children }) => (
            <th className="px-3 py-2 text-left font-semibold border-b border-border whitespace-nowrap">{children}</th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2 border-b border-border align-top">{children}</td>
          ),
          code: ({ className, children, ...props }: any) => {
            const isInline = !className?.includes('language-')
            if (isInline) {
              return (
                <code className="rounded bg-muted px-1.5 py-0.5 text-[0.85em] font-mono text-foreground" {...props}>
                  {children}
                </code>
              )
            }
            const text = String(children)
            return (
              <div className="relative group/code my-3">
                <div className="absolute top-1 right-1 z-10 opacity-0 group-hover/code:opacity-100 transition-opacity">
                  <CopyButton text={text} />
                </div>
                <code className={`block bg-muted p-3 rounded-md font-mono text-xs overflow-x-auto ${className || ''}`} {...props}>
                  {children}
                </code>
              </div>
            )
          },
          pre: ({ children }) => <pre className="my-3 overflow-x-auto">{children}</pre>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-primary/40 pl-4 my-3 text-muted-foreground italic">
              {children}
            </blockquote>
          ),
          a: ({ children, href }) => (
            <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline hover:text-primary/80">
              {children}
            </a>
          ),
          strong: ({ children }) => <strong className="font-bold text-foreground">{children}</strong>,
          em: ({ children }) => <em className="italic">{children}</em>,
          hr: () => <hr className="my-4 border-border" />,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
