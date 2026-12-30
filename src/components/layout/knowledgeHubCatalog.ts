import {
  Apple,
  Baby,
  Brain,
  Compass,
  Flower2,
  HeartPulse,
  HelpCircle,
  Leaf,
  Moon,
  ShieldCheck,
  Sparkles,
  Waves,
  type LucideIcon,
} from 'lucide-react'

/**
 * Single source of truth for the Knowledge Hub's topic cards. Every topic
 * now resolves to something real: five (Lifestyle, Nutrition, Sleep,
 * Mental Wellness, Preventive Care) link to their matching built product;
 * five more (Hormones, Cycle Health, PCOS, Fertility, Pregnancy) retarget
 * to their matching built product the same way (Stage 4C1); FAQs points
 * directly at the real Help Center instead of a placeholder; and Women's
 * Health — the one topic broad enough that no single product is a natural
 * fit — gets its own real, static educational article page instead of a
 * retarget or a placeholder.
 */
export interface KnowledgeHubTopic {
  key: string
  title: string
  description: string
  href: string
  icon: LucideIcon
  /**
   * 'read': a page of educational reading (an article or help answers).
   * 'tool': a SIRILA tracker with some built-in education. Shown separately
   * so a tracker is never presented as an article.
   */
  kind: 'read' | 'tool'
}

export const KNOWLEDGE_HUB_TOPICS: KnowledgeHubTopic[] = [
  {
    key: 'womens-health',
    title: "Women's Health",
    description: 'A general, educational overview of women’s health topics.',
    href: '/womens-health',
    icon: Flower2,
    kind: 'read',
  },
  {
    key: 'hormones',
    title: 'Hormones',
    description: 'Cycle & Mood Patterns: your mood and energy across your cycle, with a learning section on hormones.',
    href: '/hormone-balance',
    icon: Waves,
    kind: 'tool',
  },
  {
    key: 'cycle-health',
    title: 'Cycle Health',
    description: 'Cycle Tracker: log periods, see estimates and how they are worked out.',
    href: '/cycle-tracker',
    icon: HeartPulse,
    kind: 'tool',
  },
  {
    key: 'pcos',
    title: 'PCOS',
    description: 'PCOS/PCOD Wellness: record daily observations to discuss with your clinician.',
    href: '/wellness-tracker',
    icon: Leaf,
    kind: 'tool',
  },
  {
    key: 'fertility',
    title: 'Fertility',
    description: 'Fertility Journey: log daily fertility signs and wellbeing.',
    href: '/fertility-journey',
    icon: Sparkles,
    kind: 'tool',
  },
  {
    key: 'pregnancy',
    title: 'Pregnancy',
    description: 'Pregnancy & Baby Growth: weekly development notes, appointments and daily logs.',
    href: '/baby-growth',
    icon: Baby,
    kind: 'tool',
  },
  {
    key: 'nutrition',
    title: 'Nutrition',
    description: 'Nutrition Companion: log meals and hydration.',
    href: '/nutrition-companion',
    icon: Apple,
    kind: 'tool',
  },
  {
    key: 'sleep',
    title: 'Sleep',
    description: 'Sleep Tracker: log your sleep and see your own patterns.',
    href: '/sleep-intelligence',
    icon: Moon,
    kind: 'tool',
  },
  {
    key: 'mental-wellness',
    title: 'Mental Wellness',
    description: 'Stress & Recovery: log stress and recovery and reflect on what helps.',
    href: '/stress-recovery',
    icon: Brain,
    kind: 'tool',
  },
  {
    key: 'lifestyle',
    title: 'Lifestyle',
    description: 'Lifestyle Overview: your sleep, nutrition and stress logs side by side.',
    href: '/lifestyle-intelligence',
    icon: Compass,
    kind: 'tool',
  },
  {
    key: 'preventive-care',
    title: 'Preventive Care',
    description: 'Preventive Screening Planner: plan and record your screenings.',
    href: '/preventive-screening-planner',
    icon: ShieldCheck,
    kind: 'tool',
  },
  {
    key: 'faqs',
    title: 'FAQs',
    description: 'Answers to frequently asked questions.',
    href: '/help-center',
    icon: HelpCircle,
    kind: 'read',
  },
]
