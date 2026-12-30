import { Link, useLocation } from 'react-router-dom'
import { INSIGHT_SECTIONS, insightGroup, insightSectionForPath } from '@/components/layout/insightsCatalog'
import { cn } from '@/lib/utils'

const pill = 'inline-flex min-h-11 items-center rounded-full px-3 py-1.5 text-sm font-medium transition-colors'

/**
 * Shown atop every Insights page: three sections (This week, Trends,
 * Reports) plus the hub, and, inside the current section, a second row
 * linking that section's pages.
 */
function InsightsSubNav() {
  const { pathname } = useLocation()
  const activeSection = insightSectionForPath(pathname)

  return (
    <div className="flex flex-col gap-2 border-b border-border pb-3">
      <nav aria-label="Insights sections" className="flex flex-wrap gap-1.5">
        <Link
          to="/insights"
          aria-current={pathname === '/insights' ? 'page' : undefined}
          className={cn(pill, pathname === '/insights' ? 'bg-accent/60 text-foreground' : 'text-muted-foreground hover:text-foreground')}
        >
          All insights
        </Link>
        {INSIGHT_SECTIONS.map((section) => {
          const isActive = activeSection?.key === section.key
          const landing = insightGroup(section.groups[0]).href
          return (
            <Link
              key={section.key}
              to={landing}
              aria-current={isActive ? (pathname === landing ? 'page' : 'true') : undefined}
              className={cn(pill, isActive ? 'bg-accent/60 text-foreground' : 'text-muted-foreground hover:text-foreground')}
            >
              {section.label}
            </Link>
          )
        })}
      </nav>

      {activeSection && activeSection.groups.length > 1 && (
        <nav aria-label={`${activeSection.label} pages`} className="flex flex-wrap gap-1">
          {activeSection.groups.map((key) => {
            const group = insightGroup(key)
            const isCurrent = pathname === group.href
            return (
              <Link
                key={group.key}
                to={group.href}
                aria-current={isCurrent ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-md px-2.5 text-caption font-medium transition-colors',
                  isCurrent ? 'text-foreground underline decoration-primary decoration-2 underline-offset-4' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {group.label}
              </Link>
            )
          })}
        </nav>
      )}
    </div>
  )
}

export default InsightsSubNav
