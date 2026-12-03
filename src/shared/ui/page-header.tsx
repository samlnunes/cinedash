import * as React from "react"

import { cn } from "@/shared/lib/cn"

interface PageHeaderProps {
  title: React.ReactNode
  subtitle?: React.ReactNode
  /** Ícone decorativo exibido antes do título. */
  icon?: React.ReactNode
  /** Ações alinhadas à direita (botões, filtros...). */
  actions?: React.ReactNode
  className?: string
}

export function PageHeader({
  title,
  subtitle,
  icon,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-5 pt-2 sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div className="min-w-0 space-y-2">
        <h1 className="flex items-center gap-3 font-heading text-4xl font-bold tracking-tight md:text-5xl">
          {icon && (
            <span
              aria-hidden
              className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground ring-1 ring-border md:size-12 [&>svg]:size-5 md:[&>svg]:size-6"
            >
              {icon}
            </span>
          )}
          <span className="min-w-0">{title}</span>
        </h1>
        {subtitle && (
          <p className="text-base text-muted-foreground md:text-lg">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </header>
  )
}
