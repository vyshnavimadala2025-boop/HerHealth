import { BookOpen } from 'lucide-react'
import PageHeader from '@/components/shared/PageHeader'
import CardLinkGrid from '@/components/shared/CardLinkGrid'
import { KNOWLEDGE_HUB_TOPICS, type KnowledgeHubTopic } from '@/components/layout/knowledgeHubCatalog'
import Main from '@/components/shared/Main'

function toItems(kind: KnowledgeHubTopic['kind']) {
  return KNOWLEDGE_HUB_TOPICS.filter((topic) => topic.kind === kind).map((topic) => ({
    key: topic.key,
    icon: topic.icon,
    title: topic.title,
    description: topic.description,
    href: topic.href,
  }))
}

/** Knowledge Hub — reading (articles, help) kept separate from tools, so a tracker is never presented as an article. */
function KnowledgeHubPage() {
  return (
    <Main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 p-4 py-8 animate-in fade-in duration-500 motion-reduce:animate-none sm:p-6">
      <div className="flex flex-col items-start gap-4">
        <div className="flex size-14 items-center justify-center rounded-full bg-support text-support-foreground">
          <BookOpen className="size-6" aria-hidden="true" />
        </div>
        <PageHeader
          title="Knowledge Hub"
          description="Educational, women's-health-focused topics to explore at your own pace."
          captions={['Educational only. SIRILA never diagnoses, predicts, or replaces professional medical advice.']}
        />
      </div>

      <section aria-labelledby="hub-read" className="flex flex-col gap-3">
        <div>
          <h2 id="hub-read" className="font-display text-lg text-foreground">
            Read
          </h2>
          <p className="text-caption text-muted-foreground">Educational articles and answers to common questions.</p>
        </div>
        <CardLinkGrid items={toItems('read')} />
        <p className="text-caption text-muted-foreground">
          More reviewed articles are being prepared. Until then, each tool below includes its own short explanations.
        </p>
      </section>

      <section aria-labelledby="hub-tools" className="flex flex-col gap-3">
        <div>
          <h2 id="hub-tools" className="font-display text-lg text-foreground">
            Tools with built-in guidance
          </h2>
          <p className="text-caption text-muted-foreground">
            SIRILA trackers for each topic. They record what you enter and explain what it shows.
          </p>
        </div>
        <CardLinkGrid items={toItems('tool')} searchable searchPlaceholder="Search tools…" />
      </section>
    </Main>
  )
}

export default KnowledgeHubPage
