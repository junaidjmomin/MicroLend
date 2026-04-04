import { tierLabel, tierColor } from "@/lib/contracts"
import { cn } from "@/lib/utils"

export function TierBadge({ tier }: { tier: number }) {
  return (
    <span className={cn('inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold border-2 border-[#1A2340] font-sticker', tierColor(tier))}>
      Tier {tier} — {tierLabel(tier)}
    </span>
  )
}
