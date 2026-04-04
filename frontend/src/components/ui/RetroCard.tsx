import { cn } from "@/lib/utils"

interface RetroCardProps {
  children: React.ReactNode
  className?: string
  color?: 'white' | 'cyan' | 'yellow' | 'coral' | 'navy'
}

export function RetroCard({ children, className, color = 'white' }: RetroCardProps) {
  const bgMap = {
    white: 'bg-white',
    cyan: 'bg-[#00AECC]',
    yellow: 'bg-[#F5C518]',
    coral: 'bg-[#F0714A]',
    navy: 'bg-[#1A2340] text-white',
  }
  return (
    <div className={cn('card-retro p-6', bgMap[color], className)}>
      {children}
    </div>
  )
}
