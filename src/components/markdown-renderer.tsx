'use client'

import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from '@/lib/utils'

export function MarkdownRenderer({ content, className }: { content: string; className?: string }) {
  return (
    <div className={cn('max-w-none break-words text-sm text-foreground', className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="my-2 leading-relaxed">{children}</p>,
          h1: ({ children }) => <h1 className="text-xl font-bold my-3 text-foreground">{children}</h1>,
          h2: ({ children }) => <h2 className="text-lg font-bold my-3 text-foreground">{children}</h2>,
          h3: ({ children }) => <h3 className="text-base font-semibold my-2 text-foreground">{children}</h3>,
          ul: ({ children }) => <ul className="list-disc pl-5 my-2 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 my-2 space-y-1">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto rounded-md border border-border">
              <table className="w-full text-sm">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead className="bg-muted/50">{children}</thead>,
          th: ({ children }) => (
            <th className="px-3 py-2 text-left font-semibold border-b border-border">{children}</th>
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
            return (
              <code className={`block bg-muted p-3 rounded-md font-mono text-xs overflow-x-auto ${className || ''}`} {...props}>
                {children}
              </code>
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
