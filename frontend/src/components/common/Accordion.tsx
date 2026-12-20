import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface AccordionItemProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function Accordion({
  title,
  subtitle,
  icon,
  badge,
  defaultOpen = false,
  children,
  className = '',
}: AccordionItemProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const contentId = React.useId();
  const triggerId = React.useId();

  return (
    <div
      className={`rounded-xl bg-canvas border border-line shadow-card overflow-hidden transition-colors duration-200 hover:border-line-strong ${className}`}
    >
      <button
        id={triggerId}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls={contentId}
        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink"
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          {icon && (
            <div className="w-8 h-8 rounded-lg bg-surface-subtle border border-line flex items-center justify-center text-ink shrink-0 mt-0.5 sm:mt-0">
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-ink">{title}</span>
              {badge}
            </div>
            {subtitle && (
              <p className="text-xs text-ink-secondary mt-0.5 leading-relaxed">{subtitle}</p>
            )}
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-ink-secondary shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-accent' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      <div
        id={contentId}
        role="region"
        aria-labelledby={triggerId}
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          <div className="px-5 pb-5 pt-2 border-t border-line">{children}</div>
        </div>
      </div>
    </div>
  );
}
