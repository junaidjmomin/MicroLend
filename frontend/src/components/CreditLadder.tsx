'use client'

import { useMemo, useEffect } from 'react'
import { Check, Lock, ChevronRight, Flame, Shield, Star, Crown, Gem } from 'lucide-react'

const STREAK_TIERS = [
  {
    level: 0,
    name: 'Tier 0',
    title: 'New Borrower',
    threshold: 0,
    stakePercent: 20,
    capMultiplier: 1,
    interestDiscount: 0,
    color: '#9CA3AF',
    bgColor: '#9CA3AF20',
    glowColor: '#9CA3AF40',
    icon: Shield,
  },
  {
    level: 1,
    name: 'Tier 1',
    title: 'Verified',
    threshold: 3,
    stakePercent: 18,
    capMultiplier: 1.25,
    interestDiscount: 5,
    color: '#00AECC',
    bgColor: '#00AECC20',
    glowColor: '#00AECC40',
    icon: Star,
  },
  {
    level: 2,
    name: 'Tier 2',
    title: 'Trusted',
    threshold: 6,
    stakePercent: 15,
    capMultiplier: 1.5,
    interestDiscount: 10,
    color: '#F5C518',
    bgColor: '#F5C51820',
    glowColor: '#F5C51840',
    icon: Flame,
  },
  {
    level: 3,
    name: 'Tier 3',
    title: 'Established',
    threshold: 12,
    stakePercent: 12,
    capMultiplier: 2,
    interestDiscount: 15,
    color: '#F0714A',
    bgColor: '#F0714A20',
    glowColor: '#F0714A40',
    icon: Crown,
  },
  {
    level: 4,
    name: 'Tier 4',
    title: 'Elite',
    threshold: 24,
    stakePercent: 8,
    capMultiplier: 3,
    interestDiscount: 20,
    color: '#7AC943',
    bgColor: '#7AC94320',
    glowColor: '#7AC94340',
    icon: Gem,
  },
] as const

function getCurrentTierIndex(streak: number): number {
  for (let i = STREAK_TIERS.length - 1; i >= 0; i--) {
    if (streak >= STREAK_TIERS[i].threshold) return i
  }
  return 0
}

interface CreditLadderProps {
  streak: number
}

export function CreditLadder({ streak }: CreditLadderProps) {
  const currentIdx = useMemo(() => getCurrentTierIndex(streak), [streak])
  const current = STREAK_TIERS[currentIdx]

  // Inject keyframe animation dynamically so we can use the current level's color
  useEffect(() => {
    const styleId = 'credit-ladder-glow'
    let el = document.getElementById(styleId)
    if (!el) {
      el = document.createElement('style')
      el.id = styleId
      document.head.appendChild(el)
    }
    el.textContent = `
      @keyframes credit-ladder-pulse {
        0%   { box-shadow: 0 0 15px ${current.glowColor}, inset 0 0 15px ${current.glowColor}; }
        100% { box-shadow: 0 0 28px ${current.glowColor}, inset 0 0 28px ${current.glowColor}; }
      }
    `
  }, [current.glowColor])
  const next = currentIdx < STREAK_TIERS.length - 1 ? STREAK_TIERS[currentIdx + 1] : null

  const progressToNext = next
    ? Math.min(100, Math.round(((streak - current.threshold) / (next.threshold - current.threshold)) * 100))
    : 100

  const paymentsToNext = next ? next.threshold - streak : 0

  return (
    <div className="card-retro p-6 mb-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center"
            style={{
              backgroundColor: current.bgColor,
              border: `2px solid ${current.color}`,
              boxShadow: `0 0 12px ${current.glowColor}`,
            }}
          >
            <Flame size={20} style={{ color: current.color }} />
          </div>
          <div>
            <h2 className="font-heading text-2xl" style={{ color: '#1A2340' }}>
              CREDIT LADDER
            </h2>
            <p className="font-body text-xs" style={{ color: '#5a6178' }}>
              {streak} consecutive on-time payment{streak !== 1 ? 's' : ''}
            </p>
          </div>
        </div>
        <div
          className="sticker px-4 py-1.5"
          style={{
            backgroundColor: current.color,
            color: 'white',
            boxShadow: `0 0 16px ${current.glowColor}`,
          }}
        >
          {current.name} — {current.title}
        </div>
      </div>

      {/* Progress to next level */}
      {next && (
        <div className="mb-6">
          <div className="flex justify-between items-center mb-1.5">
            <span className="font-sticker text-xs" style={{ color: '#5a6178' }}>
              PROGRESS TO {next.name.toUpperCase()}
            </span>
            <span className="font-body text-xs font-medium" style={{ color: next.color }}>
              {paymentsToNext} more payment{paymentsToNext !== 1 ? 's' : ''} needed
            </span>
          </div>
          <div
            className="w-full h-3 rounded-full overflow-hidden"
            style={{ backgroundColor: '#e5e7eb', border: '2px solid #1A2340' }}
          >
            <div
              className="h-full rounded-full transition-all duration-1000"
              style={{
                width: `${progressToNext}%`,
                backgroundColor: next.color,
                boxShadow: `0 0 8px ${next.glowColor}`,
              }}
            />
          </div>
          <div className="flex justify-between mt-1">
            <span className="font-body text-xs" style={{ color: '#5a6178' }}>
              {streak}/{next.threshold}
            </span>
            <span className="font-body text-xs" style={{ color: '#5a6178' }}>
              {progressToNext}%
            </span>
          </div>
        </div>
      )}

      {/* Current + Next side by side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        {/* Current perks */}
        <div
          className="rounded-xl p-4"
          style={{
            border: `3px solid ${current.color}`,
            backgroundColor: current.bgColor,
            animation: 'credit-ladder-pulse 2s ease-in-out infinite alternate',
          }}
        >
          <div className="flex items-center gap-2 mb-3">
            <current.icon size={18} style={{ color: current.color }} />
            <span className="font-heading text-lg" style={{ color: '#1A2340' }}>
              CURRENT PERKS
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="text-center">
              <div className="font-sticker text-[10px]" style={{ color: '#5a6178' }}>STAKE</div>
              <div className="font-heading text-lg" style={{ color: current.color }}>{current.stakePercent}%</div>
            </div>
            <div className="text-center">
              <div className="font-sticker text-[10px]" style={{ color: '#5a6178' }}>CAP</div>
              <div className="font-heading text-lg" style={{ color: current.color }}>{current.capMultiplier}x</div>
            </div>
            <div className="text-center">
              <div className="font-sticker text-[10px]" style={{ color: '#5a6178' }}>RATE</div>
              <div className="font-heading text-lg" style={{ color: current.color }}>
                {current.interestDiscount > 0 ? `-${current.interestDiscount}%` : '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Next unlock */}
        {next ? (
          <div
            className="rounded-xl p-4"
            style={{
              border: '2px dashed #CBD5E1',
              backgroundColor: '#F8FAFC',
              opacity: 0.8,
            }}
          >
            <div className="flex items-center gap-2 mb-3">
              <Lock size={16} style={{ color: '#94A3B8' }} />
              <span className="font-heading text-lg" style={{ color: '#64748B' }}>
                NEXT UNLOCK
              </span>
              <span className="font-body text-xs ml-auto" style={{ color: next.color }}>
                {next.name}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="text-center">
                <div className="font-sticker text-[10px]" style={{ color: '#94A3B8' }}>STAKE</div>
                <div className="font-heading text-lg" style={{ color: '#64748B' }}>{next.stakePercent}%</div>
              </div>
              <div className="text-center">
                <div className="font-sticker text-[10px]" style={{ color: '#94A3B8' }}>CAP</div>
                <div className="font-heading text-lg" style={{ color: '#64748B' }}>{next.capMultiplier}x</div>
              </div>
              <div className="text-center">
                <div className="font-sticker text-[10px]" style={{ color: '#94A3B8' }}>RATE</div>
                <div className="font-heading text-lg" style={{ color: '#64748B' }}>-{next.interestDiscount}%</div>
              </div>
            </div>
          </div>
        ) : (
          <div
            className="rounded-xl p-4 flex items-center justify-center"
            style={{ border: '3px solid #7AC943', backgroundColor: '#7AC94310' }}
          >
            <div className="text-center">
              <Gem size={32} style={{ color: '#7AC943' }} className="mx-auto mb-2" />
              <p className="font-heading text-lg" style={{ color: '#7AC943' }}>MAX LEVEL</p>
              <p className="font-body text-xs" style={{ color: '#5a6178' }}>You&apos;ve reached the top!</p>
            </div>
          </div>
        )}
      </div>

      {/* Vertical Ladder */}
      <div className="relative">
        {[...STREAK_TIERS].reverse().map((tier, revIdx) => {
          const idx = STREAK_TIERS.length - 1 - revIdx
          const isCurrent = idx === currentIdx
          const isCompleted = idx < currentIdx
          const isLocked = idx > currentIdx
          const TierIcon = tier.icon
          const isLast = revIdx === STREAK_TIERS.length - 1

          return (
            <div key={tier.level} className="relative">
              {/* Connector line */}
              {!isLast && (
                <div
                  className="absolute left-[23px] top-[48px] w-[2px] h-[16px]"
                  style={{
                    backgroundColor: isCompleted || isCurrent ? tier.color : '#CBD5E1',
                    opacity: isLocked ? 0.3 : 1,
                  }}
                />
              )}

              <div
                className="flex items-center gap-3 rounded-xl px-4 py-3 mb-4 transition-all duration-300"
                style={{
                  border: isCurrent ? `3px solid ${tier.color}` : isCompleted ? `2px solid ${tier.color}80` : '2px solid #E2E8F0',
                  backgroundColor: isCurrent ? tier.bgColor : isCompleted ? `${tier.bgColor}` : '#F8FAFC',
                  boxShadow: isCurrent ? `0 0 20px ${tier.glowColor}` : 'none',
                  opacity: isLocked ? 0.4 : 1,
                  filter: isLocked ? 'grayscale(0.5)' : 'none',
                }}
              >
                {/* Icon */}
                <div
                  className="w-[46px] h-[46px] rounded-full flex items-center justify-center flex-shrink-0"
                  style={{
                    backgroundColor: isCurrent ? tier.color : isCompleted ? `${tier.color}30` : '#E2E8F0',
                    border: `2px solid ${isCurrent || isCompleted ? tier.color : '#CBD5E1'}`,
                  }}
                >
                  <TierIcon size={20} style={{ color: isCurrent ? 'white' : isCompleted ? tier.color : '#94A3B8' }} />
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="font-heading text-base"
                      style={{ color: isCurrent || isCompleted ? '#1A2340' : '#94A3B8' }}
                    >
                      {tier.name}
                    </span>
                    <span
                      className="font-body text-xs"
                      style={{ color: isCurrent ? tier.color : '#94A3B8' }}
                    >
                      {tier.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-0.5">
                    <span className="font-body text-xs" style={{ color: '#5a6178' }}>
                      {tier.threshold} payments
                    </span>
                    <span className="font-body text-xs" style={{ color: '#5a6178' }}>
                      Stake: {tier.stakePercent}%
                    </span>
                    <span className="font-body text-xs" style={{ color: '#5a6178' }}>
                      Cap: {tier.capMultiplier}x
                    </span>
                    {tier.interestDiscount > 0 && (
                      <span className="font-body text-xs" style={{ color: '#5a6178' }}>
                        Rate: -{tier.interestDiscount}%
                      </span>
                    )}
                  </div>
                </div>

                {/* Status */}
                <div className="flex-shrink-0">
                  {isCurrent && (
                    <div className="flex items-center gap-1.5">
                      <ChevronRight size={14} style={{ color: tier.color }} />
                      <span
                        className="font-sticker text-xs px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: tier.color, color: 'white' }}
                      >
                        YOU
                      </span>
                    </div>
                  )}
                  {isCompleted && (
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: '#7AC94320' }}
                    >
                      <Check size={16} style={{ color: '#7AC943' }} />
                    </div>
                  )}
                  {isLocked && (
                    <Lock size={16} style={{ color: '#CBD5E1' }} />
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

    </div>
  )
}

export { STREAK_TIERS, getCurrentTierIndex }
