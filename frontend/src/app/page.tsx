import Link from 'next/link'
import {
  ArrowRight,
  Award,
  BadgeIndianRupee,
  Coins,
  FileText,
  Fingerprint,
  HandCoins,
  Landmark,
  ScanFace,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
  Zap,
} from 'lucide-react'

function Star({
  size = 48,
  color = '#F5C518',
  className = '',
}: {
  size?: number
  color?: string
  className?: string
}) {
  return (
    <div
      className={className}
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        clipPath:
          'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
      }}
    />
  )
}

const signalCards = [
  {
    label: 'FIRST-LOAN CAP',
    value: 'Up to Rs50,000',
    copy: 'Smaller first tickets keep risk grounded while borrowers build a public record.',
    bg: '#00AECC',
    text: 'white',
    icon: <BadgeIndianRupee size={24} />,
  },
  {
    label: 'IDENTITY LAYER',
    value: 'Anon Aadhaar',
    copy: 'Borrowers prove they are real people without publishing raw Aadhaar data.',
    bg: '#F5C518',
    text: '#1A2340',
    icon: <ScanFace size={24} />,
  },
  {
    label: 'REPAYMENT STORY',
    value: 'On-chain tiers',
    copy: 'Every completed loan lifts a visible credit tier that can travel with the wallet.',
    bg: '#1A2340',
    text: 'white',
    icon: <Award size={24} />,
  },
  {
    label: 'RISK ENGINE',
    value: 'AI + stake',
    copy: 'Statement analysis and borrower stake work together so lenders are not guessing.',
    bg: '#F0714A',
    text: 'white',
    icon: <Zap size={24} />,
  },
]

const flowSteps = [
  {
    step: '01',
    title: 'Verify without oversharing',
    copy:
      'The prototype integrates Anon Aadhaar in the browser. The API does not independently verify proofs, and test mode includes a demo bypass.',
    icon: <Fingerprint size={28} color="white" />,
    bg: '#F0714A',
  },
  {
    step: '02',
    title: 'Turn cashflow into a lending signal',
    copy:
      'A statement upload is converted into income, volatility, and repayment capacity signals that shape the first cap and risk band.',
    icon: <FileText size={28} color="#1A2340" />,
    bg: '#F5C518',
  },
  {
    step: '03',
    title: 'Publish a request lenders can price',
    copy:
      'Borrowers lock stake, choose a purpose, and push a request on-chain so the marketplace has real numbers instead of vague claims.',
    icon: <HandCoins size={28} color="white" />,
    bg: '#00AECC',
  },
  {
    step: '04',
    title: 'Repay and unlock the next level',
    copy:
      'The repayment history becomes the product. Successful closes move the borrower up the ladder and improve future terms.',
    icon: <TrendingUp size={28} color="white" />,
    bg: '#7AC943',
  },
]

const ladder = [
  {
    tier: 'TIER 0',
    name: 'New Borrower',
    cap: 'First capped loan',
    detail: 'Entry point for a fresh wallet with verified identity and first underwriting pass.',
    color: '#E5E7EB',
    text: '#374151',
  },
  {
    tier: 'TIER 1',
    name: 'Verified',
    cap: '1 completed loan',
    detail: 'A borrower has already closed one loan, so the next ask carries stronger evidence.',
    color: '#DBEAFE',
    text: '#1D4ED8',
  },
  {
    tier: 'TIER 2',
    name: 'Trusted',
    cap: '3 completed loans',
    detail: 'Multiple successful closes make pricing and sizing less speculative for lenders.',
    color: '#FEF3C7',
    text: '#92400E',
  },
  {
    tier: 'TIER 3',
    name: 'Established',
    cap: '5 completed loans',
    detail: 'The wallet now carries a meaningful repayment record that can support bigger confidence.',
    color: '#DCFCE7',
    text: '#15803D',
  },
]

const trustPillars = [
  {
    title: 'Privacy-first identity',
    body: 'Browser-side Anon Aadhaar integration; server-side proof verification is not implemented.',
    icon: <ShieldCheck size={22} />,
  },
  {
    title: 'Cashflow-aware sizing',
    body: 'Borrowing power starts from observed repayment capacity, not wishful thinking.',
    icon: <Wallet size={22} />,
  },
  {
    title: 'Skin in the game',
    body: 'Stake locks commitment on-chain before lenders send principal.',
    icon: <Coins size={22} />,
  },
  {
    title: 'Portable reputation',
    body: 'Repayment outcomes change the borrower tier in a way lenders can actually use.',
    icon: <Landmark size={22} />,
  },
]

export default function HomePage() {
  return (
    <div className="pt-16 overflow-x-hidden">
      <section className="relative min-h-[90vh] flex items-center justify-center">
        <div
          className="absolute inset-0 z-0"
          style={{
            background: 'linear-gradient(to bottom, #FAFAF5 55%, #F5C518 55%)',
          }}
        />

        <div
          className="absolute inset-0 z-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'radial-gradient(circle, #1A2340 1px, transparent 1px)',
            backgroundSize: '10px 10px',
          }}
        />

        <Star size={56} color="#F0714A" className="absolute top-20 left-[8%] rotate-12 z-10" />
        <Star size={36} color="#00AECC" className="absolute top-36 left-[18%] -rotate-6 z-10" />
        <Star size={72} color="#F5C518" className="absolute top-16 right-[12%] -rotate-12 z-10" />
        <Star size={44} color="#7AC943" className="absolute bottom-40 right-[8%] rotate-6 z-10" />
        <Star size={32} color="#F0714A" className="absolute bottom-32 left-[10%] rotate-3 z-10" />
        <Star size={52} color="#00AECC" className="absolute bottom-24 right-[22%] -rotate-8 z-10" />

        <div className="relative z-10 text-center px-6 max-w-4xl mx-auto">
          <div className="flex justify-center mb-6">
            <span className="sticker" style={{ backgroundColor: '#F0714A', color: 'white' }}>
              Sepolia-targeted prototype
            </span>
          </div>

          <h1
            className="font-display leading-none mb-4 select-none"
            style={{
              fontSize: 'clamp(4rem, 14vw, 10rem)',
              color: '#00AECC',
              WebkitTextStroke: '3px #1A2340',
              textShadow: '6px 6px 0 #1A2340',
            }}
          >
            MICROLEND
          </h1>

          <h2
            className="font-heading tracking-widest text-3xl md:text-5xl mb-6"
            style={{ color: '#1A2340' }}
          >
            BUILD YOUR CREDIT. ON-CHAIN.
          </h2>

          <p
            className="font-body text-lg md:text-xl max-w-2xl mx-auto mb-10 leading-relaxed"
            style={{ color: '#1A2340' }}
          >
            A micro-lending marketplace that turns repayment into visible,
            portable creditworthiness for people who are usually invisible to
            formal credit systems.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Link href="/borrow" className="btn-retro btn-retro-primary text-xl px-10 py-4">
              I&apos;m a Borrower
              <ArrowRight size={20} />
            </Link>
            <Link href="/lend" className="btn-retro btn-retro-secondary text-xl px-10 py-4">
              I&apos;m a Lender
              <ArrowRight size={20} />
            </Link>
          </div>
        </div>
      </section>

      <section className="relative py-20 px-6" style={{ backgroundColor: '#F5C518' }}>
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(0deg, #1A2340 1px, transparent 1px), linear-gradient(90deg, #1A2340 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />

        <div className="max-w-6xl mx-auto relative z-10">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-10">
            <div>
              <span className="sticker inline-block mb-4" style={{ backgroundColor: '#1A2340', color: 'white' }}>
                Core Model
              </span>
              <h2 className="font-heading text-5xl md:text-6xl" style={{ color: '#1A2340' }}>
                WHY THIS FEELS DIFFERENT
              </h2>
            </div>
            <p className="font-body text-base md:text-lg max-w-xl" style={{ color: '#1A2340' }}>
              MicroLend combines privacy-preserving identity, cash-flow based
              underwriting, borrower stake, and on-chain repayment history into
              a more disciplined lending model.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            {signalCards.map((card) => (
              <div
                key={card.label}
                className="card-retro p-6 h-full"
                style={{ backgroundColor: card.bg, color: card.text }}
              >
                <div className="flex items-center justify-between mb-8">
                  <span className="font-sticker text-xs opacity-80">{card.label}</span>
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center"
                    style={{
                      border: '2px solid #1A2340',
                      boxShadow: '3px 3px 0 #1A2340',
                      backgroundColor:
                        card.bg === '#1A2340' ? '#F5C518' : '#FAFAF5',
                      color: '#1A2340',
                    }}
                  >
                    {card.icon}
                  </div>
                </div>
                <h3 className="font-display text-4xl leading-none mb-4">
                  {card.value}
                </h3>
                <p className="font-body text-sm leading-relaxed opacity-90">
                  {card.copy}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-24 px-6 relative overflow-hidden" style={{ backgroundColor: '#FAFAF5' }}>
        <Star size={180} color="#00AECC" className="absolute -left-10 top-16 opacity-15 pointer-events-none" />
        <Star size={130} color="#F0714A" className="absolute right-0 bottom-10 opacity-15 pointer-events-none" />

        <div className="max-w-6xl mx-auto relative z-10">
          <div className="text-center mb-14">
            <span className="sticker mb-4 inline-block" style={{ backgroundColor: '#00AECC', color: 'white' }}>
              The Loop
            </span>
            <h2 className="font-heading text-5xl md:text-6xl mt-4" style={{ color: '#1A2340' }}>
              TRUST, FUNDING, REPAYMENT
            </h2>
            <p className="font-body text-base md:text-lg max-w-3xl mx-auto mt-4" style={{ color: '#5a6178' }}>
              The journey is now easier to scan. Each step answers a lender
              question and a borrower question at the same time.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {flowSteps.map((step, index) => (
              <div key={step.step} className="card-retro p-8 relative overflow-hidden">
                <div
                  className="absolute top-0 right-0 w-28 h-28 opacity-10"
                  style={{
                    backgroundColor: step.bg,
                    clipPath: 'polygon(100% 0, 0 0, 100% 100%)',
                  }}
                />
                <div className="flex items-start gap-4 mb-5">
                  <div
                    className="w-16 h-16 rounded-[18px] flex items-center justify-center flex-shrink-0"
                    style={{
                      backgroundColor: step.bg,
                      border: '3px solid #1A2340',
                      boxShadow: '4px 4px 0 #1A2340',
                    }}
                  >
                    {step.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="font-sticker text-sm mb-1" style={{ color: '#5a6178' }}>
                      STEP {step.step}
                    </div>
                    <h3 className="font-heading text-3xl leading-tight" style={{ color: '#1A2340' }}>
                      {step.title}
                    </h3>
                  </div>
                </div>
                <p className="font-body text-base leading-relaxed mb-6" style={{ color: '#5a6178' }}>
                  {step.copy}
                </p>
                <div className="flex items-center justify-between">
                  <div
                    className="sticker"
                    style={{
                      backgroundColor: index % 2 === 0 ? '#F5C518' : '#7AC943',
                      color: '#1A2340',
                    }}
                  >
                    Product Signal
                  </div>
                  <ArrowRight size={18} color="#1A2340" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-24 px-6 relative" style={{ backgroundColor: '#1A2340' }}>
        <div
          className="absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage: 'radial-gradient(circle, #FAFAF5 1px, transparent 1px)',
            backgroundSize: '12px 12px',
          }}
        />

        <div className="max-w-6xl mx-auto relative z-10 grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-10 items-start">
          <div>
            <span className="sticker inline-block mb-4" style={{ backgroundColor: '#F5C518', color: '#1A2340' }}>
              Safety Stack
            </span>
            <h2 className="font-heading text-5xl md:text-6xl mb-5" style={{ color: '#FAFAF5' }}>
              FOUR PILLARS OF TRUST
            </h2>
            <p className="font-body text-lg max-w-2xl mb-8" style={{ color: 'rgba(250,250,245,0.78)' }}>
              This section now behaves like a real trust architecture instead of
              a decorative diagram. It shows how privacy, underwriting, stake,
              and repayment all reinforce each other.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {trustPillars.map((pillar) => (
                <div key={pillar.title} className="card-retro p-5" style={{ backgroundColor: '#FAFAF5' }}>
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center mb-4"
                    style={{
                      backgroundColor: '#00AECC',
                      border: '2px solid #1A2340',
                      boxShadow: '3px 3px 0 #1A2340',
                      color: 'white',
                    }}
                  >
                    {pillar.icon}
                  </div>
                  <h3 className="font-heading text-2xl mb-2" style={{ color: '#1A2340' }}>
                    {pillar.title}
                  </h3>
                  <p className="font-body text-sm leading-relaxed" style={{ color: '#5a6178' }}>
                    {pillar.body}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="card-retro p-7" style={{ backgroundColor: '#F5C518' }}>
            <div className="flex items-center gap-3 mb-6">
              <div
                className="w-14 h-14 rounded-full flex items-center justify-center"
                style={{
                  backgroundColor: '#1A2340',
                  border: '3px solid #1A2340',
                  boxShadow: '4px 4px 0 #00AECC',
                  color: '#F5C518',
                }}
              >
                <Users size={28} />
              </div>
              <div>
                <div className="font-sticker text-xs" style={{ color: '#5a6178' }}>
                  For the Marketplace
                </div>
                <h3 className="font-heading text-3xl" style={{ color: '#1A2340' }}>
                  WHAT LENDERS GET TO SEE
                </h3>
              </div>
            </div>

            <div className="space-y-4">
              {[
                'A live request amount, purpose, stake, and term.',
                'A borrower tier that reflects completed repayment history.',
                'A risk signal grounded in statement analysis and required stake.',
                'A repayment path that compounds trust instead of resetting it each cycle.',
              ].map((item) => (
                <div key={item} className="flex items-start gap-3">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
                    style={{
                      backgroundColor: '#FAFAF5',
                      border: '2px solid #1A2340',
                      color: '#1A2340',
                    }}
                  >
                    <ArrowRight size={16} />
                  </div>
                  <p className="font-body text-sm leading-relaxed" style={{ color: '#1A2340' }}>
                    {item}
                  </p>
                </div>
              ))}
            </div>

            <div
              className="mt-7 rounded-[18px] p-5"
              style={{
                backgroundColor: '#FAFAF5',
                border: '3px solid #1A2340',
              }}
            >
              <div className="font-sticker text-xs mb-2" style={{ color: '#5a6178' }}>
                Why it matters
              </div>
              <p className="font-heading text-xl leading-tight" style={{ color: '#1A2340' }}>
                The product is not just a loan marketplace. It is a system for
                converting repayment behavior into reusable public trust.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="py-24 px-6" style={{ backgroundColor: '#FAFAF5' }}>
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <span className="sticker mb-4 inline-block" style={{ backgroundColor: '#7AC943', color: 'white' }}>
              Growth Path
            </span>
            <h2 className="font-heading text-5xl md:text-6xl mt-4" style={{ color: '#1A2340' }}>
              CREDIT LADDER, NOT ONE-OFF LOANS
            </h2>
            <p className="font-body text-base md:text-lg max-w-3xl mx-auto mt-4" style={{ color: '#5a6178' }}>
              The scrolled experience now ends on progression. Borrowers should
              feel upward motion, and lenders should understand exactly why a
              repeat borrower is worth more trust than a first-time one.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            {ladder.map((item) => (
              <div key={item.tier} className="card-retro p-6 h-full">
                <div className="flex items-center justify-between mb-5">
                  <span
                    className="sticker text-xs"
                    style={{ backgroundColor: item.color, color: item.text }}
                  >
                    {item.tier}
                  </span>
                  <TrendingUp size={18} color="#1A2340" />
                </div>
                <h3 className="font-heading text-3xl mb-2" style={{ color: '#1A2340' }}>
                  {item.name}
                </h3>
                <div className="font-sticker text-xs mb-4" style={{ color: '#5a6178' }}>
                  {item.cap}
                </div>
                <p className="font-body text-sm leading-relaxed" style={{ color: '#5a6178' }}>
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        className="py-24 px-6 text-center relative overflow-hidden"
        style={{ backgroundColor: '#00AECC' }}
      >
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage: 'radial-gradient(circle, #1A2340 1px, transparent 1px)',
            backgroundSize: '10px 10px',
          }}
        />
        <Star size={80} color="#F5C518" className="absolute left-10 top-6 opacity-40 pointer-events-none" />
        <Star size={60} color="#F0714A" className="absolute right-10 bottom-6 opacity-40 pointer-events-none" />

        <div className="relative z-10 max-w-3xl mx-auto">
          <h2
            className="font-display text-5xl md:text-7xl mb-4"
            style={{
              color: 'white',
              WebkitTextStroke: '2px #1A2340',
              textShadow: '4px 4px 0 #1A2340',
            }}
          >
            READY TO START?
          </h2>
          <p className="font-body text-lg text-white mb-8 opacity-90">
            Borrowers can build a visible repayment story. Lenders can back
            real people with better context than a blank wallet.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/borrow" className="btn-retro btn-retro-secondary text-xl px-10 py-4">
              Start Borrowing
              <ArrowRight size={20} />
            </Link>
            <Link
              href="/lend"
              className="btn-retro text-xl px-10 py-4"
              style={{ backgroundColor: '#1A2340', color: 'white' }}
            >
              Explore Loans
              <ArrowRight size={20} />
            </Link>
          </div>
        </div>
      </section>

      <footer className="py-12 px-6" style={{ backgroundColor: '#1A2340' }}>
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="text-center md:text-left">
              <div className="font-logo text-3xl mb-1" style={{ color: '#00AECC' }}>
                MicroLend
              </div>
              <p className="font-body text-sm" style={{ color: '#5a6178' }}>
                BUILD YOUR CREDIT. ON-CHAIN.
              </p>
            </div>
            <div className="flex gap-6">
              {[
                { href: '/borrow', label: 'BORROW' },
                { href: '/lend', label: 'LEND' },
                { href: '/borrow/onboard', label: 'ONBOARD' },
              ].map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  className="font-heading text-lg tracking-wide transition-colors hover:opacity-70"
                  style={{ color: '#FAFAF5' }}
                >
                  {label}
                </Link>
              ))}
            </div>
          </div>
          <div
            className="mt-8 pt-8 border-t text-center font-body text-sm"
            style={{ borderColor: 'rgba(250,250,245,0.1)', color: '#5a6178' }}
          >
            &copy; {new Date().getFullYear()} MicroLend. Built on Ethereum
            Sepolia. Not financial advice.
          </div>
        </div>
      </footer>
    </div>
  )
}
