'use client'

import { clsx } from 'clsx'
import type { Platform } from '@/types/music'

const config: Record<Platform, { label: string; emoji: string; bg: string; text: string; border: string }> = {
  kugou: {
    label:  'Kugou Music',
    emoji:  '🎵',
    bg:     'bg-blue-50',
    text:   'text-blue-700',
    border: 'border-blue-200',
  },
  qq: {
    label:  'QQ Music',
    emoji:  '🎶',
    bg:     'bg-green-50',
    text:   'text-green-700',
    border: 'border-green-200',
  },
}

interface Props {
  platform: Platform
  size?: 'sm' | 'md' | 'lg'
  showEmoji?: boolean
}

export function PlatformBadge({ platform, size = 'md', showEmoji = true }: Props) {
  const c = config[platform]
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 font-semibold rounded-full border',
        c.bg, c.text, c.border,
        size === 'sm'  && 'px-2 py-0.5 text-xs',
        size === 'md'  && 'px-3 py-1   text-sm',
        size === 'lg'  && 'px-4 py-1.5 text-base',
      )}
    >
      {showEmoji && <span>{c.emoji}</span>}
      {c.label}
    </span>
  )
}
