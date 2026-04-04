import { cn } from "@/lib/utils"

export function RiskBadge({ band }: { band: string }) {
  const map: Record<string, { label: string; className: string }> = {
    low: { label: '● Low Risk', className: 'bg-green-100 text-green-800 border-green-300' },
    moderate: { label: '● Moderate Risk', className: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
    high: { label: '● High Risk', className: 'bg-red-100 text-red-800 border-red-300' },
  }
  const config = map[band] ?? { label: band, className: 'bg-gray-100 text-gray-800 border-gray-300' }
  return (
    <span className={cn('inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold border-2 font-sticker', config.className)}>
      {config.label}
    </span>
  )
}
