import Link from 'next/link'
import {
  Upload,
  HandCoins,
  TrendingUp,
  ShieldCheck,
  FileText,
  Coins,
  Award,
  ArrowRight,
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

export default function HomePage() {
  return (
    <div className="pt-16 overflow-x-hidden">
      {/* ── Hero ── */}
      <section className="relative min-h-[90vh] flex items-center justify-center">
        {/* Split background */}
        <div
          className="absolute inset-0 z-0"
          style={{
            background:
              'linear-gradient(to bottom, #FAFAF5 55%, #F5C518 55%)',
          }}
        />

        {/* Halftone overlay */}
        <div
          className="absolute inset-0 z-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'radial-gradient(circle, #1A2340 1px, transparent 1px)',
            backgroundSize: '10px 10px',
          }}
        />

        {/* Decorative stars */}
        <Star size={56} color="#F0714A" className="absolute top-20 left-[8%] rotate-12 z-10" />
        <Star size={36} color="#00AECC" className="absolute top-36 left-[18%] -rotate-6 z-10" />
        <Star size={72} color="#F5C518" className="absolute top-16 right-[12%] -rotate-12 z-10" />
        <Star size={44} color="#7AC943" className="absolute bottom-40 right-[8%] rotate-6 z-10" />
        <Star size={32} color="#F0714A" className="absolute bottom-32 left-[10%] rotate-3 z-10" />
        <Star size={52} color="#00AECC" className="absolute bottom-24 right-[22%] -rotate-8 z-10" />

        {/* Hero content */}
        <div className="relative z-10 text-center px-6 max-w-4xl mx-auto">
          {/* Sticker label */}
          <div className="flex justify-center mb-6">
            <span className="sticker" style={{ backgroundColor: '#F0714A', color: 'white' }}>
              Now Live on Sepolia
            </span>
          </div>

          {/* Main headline */}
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

          {/* Subtitle */}
          <h2
            className="font-heading tracking-widest text-3xl md:text-5xl mb-6"
            style={{ color: '#1A2340' }}
          >
            BUILD YOUR CREDIT. ON-CHAIN.
          </h2>

          {/* Body copy */}
          <p
            className="font-body text-lg md:text-xl max-w-2xl mx-auto mb-10 leading-relaxed"
            style={{ color: '#1A2340' }}
          >
            The first micro-lending platform that turns repayment into portable
            on-chain creditworthiness. Built for the underbanked.
          </p>

          {/* CTA buttons */}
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

      {/* ── Stats Row ── */}
      <section
        className="py-8 border-y-4"
        style={{ borderColor: '#1A2340', backgroundColor: '#1A2340' }}
      >
        <div className="max-w-5xl mx-auto px-6 grid grid-cols-1 sm:grid-cols-3 gap-6 text-center">
          {[
            { label: '₹50,000 First Loan Cap', icon: <Coins size={28} /> },
            { label: 'On-Chain Reputation', icon: <Award size={28} /> },
            { label: 'Groq AI Analysis', icon: <Zap size={28} /> },
          ].map(({ label, icon }) => (
            <div
              key={label}
              className="flex items-center justify-center gap-3 font-heading text-2xl tracking-wide"
              style={{ color: '#F5C518' }}
            >
              <span style={{ color: '#00AECC' }}>{icon}</span>
              {label}
            </div>
          ))}
        </div>
      </section>

      {/* ── How it Works ── */}
      <section className="py-20 px-6 relative">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <span className="sticker mb-4 inline-block" style={{ backgroundColor: '#F5C518', color: '#1A2340' }}>
              Simple &amp; Fast
            </span>
            <h2 className="font-heading text-5xl md:text-6xl mt-4" style={{ color: '#1A2340' }}>
              HOW IT WORKS
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                icon: <Upload size={28} color="white" />,
                bg: '#00AECC',
                stickerBg: '#F0714A',
                step: '01',
                title: 'Upload Statement',
                desc: 'Connect your wallet, verify identity via Anon Aadhaar, and upload your bank statement. Our Groq AI assesses your creditworthiness in seconds.',
              },
              {
                icon: <HandCoins size={28} color="#1A2340" />,
                bg: '#F5C518',
                stickerBg: '#00AECC',
                step: '02',
                title: 'Request a Loan',
                desc: 'Request a loan up to your approved cap. Lenders browse the marketplace and fund your request. Funds arrive in your wallet instantly.',
              },
              {
                icon: <TrendingUp size={28} color="white" />,
                bg: '#7AC943',
                stickerBg: '#7AC943',
                step: '03',
                title: 'Repay & Level Up',
                desc: 'Pay monthly EMIs on-chain. Every repayment builds your Credit Tier — unlocking higher loan caps and better rates for the future.',
              },
            ].map(({ icon, bg, stickerBg, step, title, desc }) => (
              <div key={step} className="card-retro p-8 text-center halftone">
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5"
                  style={{ backgroundColor: bg, border: '3px solid #1A2340', boxShadow: '4px 4px 0 #1A2340' }}
                >
                  {icon}
                </div>
                <div className="sticker mb-3 inline-block" style={{ backgroundColor: stickerBg, color: 'white' }}>
                  Step {step}
                </div>
                <h3 className="font-heading text-2xl mb-3 mt-2" style={{ color: '#1A2340' }}>
                  {title}
                </h3>
                <p className="font-body text-base leading-relaxed" style={{ color: '#5a6178' }}>
                  {desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Trust Flow ── */}
      <section className="py-20 px-6 relative overflow-hidden" style={{ backgroundColor: '#FAFAF5' }}>
        <Star size={200} color="#F5C518" className="absolute -right-16 top-10 opacity-20 pointer-events-none" />
        <Star size={140} color="#00AECC" className="absolute -left-12 bottom-10 opacity-20 pointer-events-none" />

        <div className="max-w-5xl mx-auto relative z-10">
          <div className="text-center mb-14">
            <span className="sticker mb-4 inline-block" style={{ backgroundColor: '#00AECC', color: 'white' }}>
              Your Journey
            </span>
            <h2 className="font-heading text-5xl md:text-6xl mt-4" style={{ color: '#1A2340' }}>
              THE TRUST FLOW
            </h2>
          </div>

          <div className="flex flex-col md:flex-row items-center justify-center gap-2">
            {[
              {
                step: '01',
                icon: <ShieldCheck size={32} />,
                title: 'Identity',
                desc: 'Anon Aadhaar ZK proof — verify once, stay private',
                color: '#F0714A',
                textColor: 'white',
              },
              {
                step: '02',
                icon: <FileText size={32} />,
                title: 'Statement',
                desc: 'AI-analyzed bank statement for risk assessment',
                color: '#00AECC',
                textColor: 'white',
              },
              {
                step: '03',
                icon: <HandCoins size={32} />,
                title: 'Loan',
                desc: 'On-chain loan funded by real lenders in the marketplace',
                color: '#F5C518',
                textColor: '#1A2340',
              },
              {
                step: '04',
                icon: <Award size={32} />,
                title: 'Credit Tier',
                desc: 'Portable on-chain reputation — yours forever',
                color: '#7AC943',
                textColor: 'white',
              },
            ].map(({ step, icon, title, desc, color, textColor }, i) => (
              <div key={step} className="flex items-center gap-2">
                <div className="card-retro p-6 text-center w-44 flex-shrink-0">
                  <div
                    className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-3"
                    style={{
                      backgroundColor: color,
                      border: '3px solid #1A2340',
                      boxShadow: '3px 3px 0 #1A2340',
                      color: textColor,
                    }}
                  >
                    {icon}
                  </div>
                  <div className="font-sticker text-xs mb-1" style={{ color: '#5a6178' }}>
                    STEP {step}
                  </div>
                  <h4 className="font-heading text-xl mb-2" style={{ color: '#1A2340' }}>
                    {title}
                  </h4>
                  <p className="font-body text-xs leading-relaxed" style={{ color: '#5a6178' }}>
                    {desc}
                  </p>
                </div>

                {i < 3 && (
                  <ArrowRight
                    size={24}
                    color="#1A2340"
                    className="hidden md:block flex-shrink-0"
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section
        className="py-20 px-6 text-center relative overflow-hidden"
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

        <div className="relative z-10 max-w-2xl mx-auto">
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
            Join thousands of users building real credit history on-chain.
          </p>
          <Link href="/borrow" className="btn-retro btn-retro-secondary text-xl px-12 py-4">
            Get Started Now
            <ArrowRight size={20} />
          </Link>
        </div>
      </section>

      {/* ── Footer ── */}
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
            &copy; {new Date().getFullYear()} MicroLend. Built on Ethereum Sepolia. Not financial advice.
          </div>
        </div>
      </footer>
    </div>
  )
}
