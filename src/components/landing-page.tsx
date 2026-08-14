'use client'

import { useAuthStore, PLAN_FEATURES, Plan } from '@/lib/auth-store'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Sparkles,
  ArrowRight,
  FileSearch,
  FileType2,
  BarChart3,
  Users,
  Brain,
  TrendingUp,
  Check,
  Zap,
  Shield,
  Globe,
  Clock,
  Github,
  Star,
  Building2,
  Mail,
  Lock,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useState } from 'react'

export function LandingPage() {
  const { setShowAuthModal, setAuthMode, setShowPricingModal, signIn } = useAuthStore()

  const handleGetStarted = () => {
    setAuthMode('signup')
    setShowAuthModal(true)
  }

  const handleSignIn = () => {
    setAuthMode('signin')
    setShowAuthModal(true)
  }

  const handleDemo = () => {
    signIn('demo@tendermind.ai', 'Demo User')
  }

  return (
    <div className="min-h-screen bg-[#0a0c14] text-white overflow-x-hidden">
      {/* Background gradient effects */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-orange-500/10 rounded-full blur-[120px]" />
        <div className="absolute top-1/3 right-0 w-[500px] h-[500px] bg-violet-600/10 rounded-full blur-[100px]" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-teal-500/5 rounded-full blur-[80px]" />
      </div>

      {/* Navigation */}
      <nav className="relative z-10 border-b border-white/5 backdrop-blur-xl bg-[#0a0c14]/80">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 p-1.5 shadow-lg shadow-orange-500/20">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">TenderMind</h1>
              <p className="text-[9px] text-white/40 -mt-1">AI Tender Intelligence</p>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-sm text-white/60 hover:text-white transition-colors">Features</a>
            <a href="#how" className="text-sm text-white/60 hover:text-white transition-colors">How It Works</a>
            <a href="#pricing" className="text-sm text-white/60 hover:text-white transition-colors">Pricing</a>
            <button onClick={() => setShowPricingModal(true)} className="text-sm text-white/60 hover:text-white transition-colors">Compare</button>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={handleSignIn} className="text-white/80 hover:text-white hover:bg-white/10">
              Sign In
            </Button>
            <Button
              size="sm"
              onClick={handleGetStarted}
              className="bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white shadow-lg shadow-orange-500/20"
            >
              Get Started <ArrowRight className="h-3.5 w-3.5 ml-1" />
            </Button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative z-10 max-w-5xl mx-auto px-6 pt-20 pb-16 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-4 py-1.5 mb-6">
          <Zap className="h-3.5 w-3.5 text-orange-400" />
          <span className="text-xs font-medium text-orange-300">AI-Powered Tender Analysis Platform</span>
        </div>
        <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6">
          Transform Your
          <br />
          <span className="bg-gradient-to-r from-orange-400 via-orange-500 to-amber-500 bg-clip-text text-transparent">
            Tender Workflow
          </span>
        </h1>
        <p className="text-lg md:text-xl text-white/60 max-w-2xl mx-auto mb-8 leading-relaxed">
          Upload tender results, extract bidder submissions to Excel with page citations,
          and generate application documents — all powered by an AI agent that reasons visibly.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-8">
          <Button
            size="lg"
            onClick={handleGetStarted}
            className="bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white shadow-xl shadow-orange-500/30 px-8 h-12 text-base"
          >
            Get Started Free <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
          <Button
            size="lg"
            variant="outline"
            onClick={handleDemo}
            className="border-white/20 text-white hover:bg-white/10 h-12 px-8 text-base"
          >
            Try Live Demo
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-white/40">
          <span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-400" /> Free to start</span>
          <span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-400" /> No credit card required</span>
          <span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-400" /> AI-powered extraction</span>
        </div>
      </section>

      {/* Stats Bar */}
      <section className="relative z-10 max-w-5xl mx-auto px-6 py-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { value: '96%', label: 'Avg Confidence', icon: TrendingUp },
            { value: '4+', label: 'Document Types', icon: FileSearch },
            { value: '<2min', label: 'Analysis Time', icon: Clock },
            { value: '100%', label: 'Page Citations', icon: Shield },
          ].map((stat, i) => {
            const Icon = stat.icon
            return (
              <div key={i} className="text-center p-4 rounded-xl border border-white/5 bg-white/[0.02]">
                <Icon className="h-5 w-5 text-orange-400 mx-auto mb-2" />
                <p className="text-2xl md:text-3xl font-bold text-white">{stat.value}</p>
                <p className="text-xs text-white/40 mt-1">{stat.label}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="relative z-10 max-w-6xl mx-auto px-6 py-20">
        <div className="text-center mb-12">
          <Badge variant="outline" className="border-orange-500/30 text-orange-300 bg-orange-500/10 mb-4">
            Features
          </Badge>
          <h2 className="text-3xl md:text-4xl font-bold mb-3">Everything You Need to Win Tenders</h2>
          <p className="text-white/50 max-w-xl mx-auto">
            A complete AI-powered platform for tender review, analysis, and application document generation.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              icon: Brain,
              title: 'Claude-Style Agent',
              desc: 'Visible reasoning, planning, and tool calls. The agent thinks step-by-step before extracting data.',
              color: 'text-violet-400',
              bg: 'bg-violet-500/10',
            },
            {
              icon: FileSearch,
              title: 'Multi-Pass Extraction',
              desc: 'Schema-driven extraction with confidence scoring, field normalization, and gap detection.',
              color: 'text-orange-400',
              bg: 'bg-orange-500/10',
            },
            {
              icon: BarChart3,
              title: 'Bidder Comparison Charts',
              desc: 'Interactive bar charts comparing bid prices, scores, and confidence across all bidders.',
              color: 'text-teal-400',
              bg: 'bg-teal-500/10',
            },
            {
              icon: FileType2,
              title: 'Document Generation',
              desc: 'Generate formal application/bid documents with 9 sections, cover page, and page numbers.',
              color: 'text-emerald-400',
              bg: 'bg-emerald-500/10',
            },
            {
              icon: Users,
              title: 'Tender Comparison',
              desc: 'Compare 2-4 tender analyses side-by-side with differences, commonalities, and recommendations.',
              color: 'text-rose-400',
              bg: 'bg-rose-500/10',
            },
            {
              icon: Shield,
              title: 'Page Citations',
              desc: 'Every extracted fact includes a page reference. Click to jump to the source document.',
              color: 'text-amber-400',
              bg: 'bg-amber-500/10',
            },
          ].map((feat, i) => {
            const Icon = feat.icon
            return (
              <div
                key={i}
                className="group rounded-2xl border border-white/5 bg-white/[0.02] p-6 hover:border-orange-500/30 hover:bg-white/[0.04] transition-all hover:-translate-y-1"
              >
                <div className={cn('rounded-xl p-3 w-fit mb-4', feat.bg)}>
                  <Icon className={cn('h-6 w-6', feat.color)} />
                </div>
                <h3 className="text-lg font-semibold mb-2">{feat.title}</h3>
                <p className="text-sm text-white/50 leading-relaxed">{feat.desc}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="how" className="relative z-10 max-w-5xl mx-auto px-6 py-20">
        <div className="text-center mb-12">
          <Badge variant="outline" className="border-orange-500/30 text-orange-300 bg-orange-500/10 mb-4">
            How It Works
          </Badge>
          <h2 className="text-3xl md:text-4xl font-bold mb-3">Get Started in 3 Simple Steps</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            { step: '01', title: 'Create Your Account', desc: 'Sign up free — no credit card required. Start analyzing tenders in seconds.', icon: Mail },
            { step: '02', title: 'Upload & Analyze', desc: 'Drag-drop tender PDFs. The agent reasons, extracts bidders, and generates Excel.', icon: FileSearch },
            { step: '03', title: 'Generate & Win', desc: 'Create application documents grounded in the tender analysis with your supporting docs.', icon: Trophy },
          ].map((s, i) => {
            const Icon = s.icon
            return (
              <div key={i} className="relative">
                {i < 2 && (
                  <div className="hidden md:block absolute top-12 left-full w-full h-px bg-gradient-to-r from-orange-500/30 to-transparent" />
                )}
                <div className="text-center md:text-left">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gradient-to-br from-orange-500 to-amber-600 text-white font-bold text-sm mb-4 shadow-lg shadow-orange-500/20">
                    {s.step}
                  </div>
                  <Icon className="h-6 w-6 text-orange-400 mb-3 mx-auto md:mx-0" />
                  <h3 className="text-lg font-semibold mb-2">{s.title}</h3>
                  <p className="text-sm text-white/50 leading-relaxed">{s.desc}</p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="relative z-10 max-w-6xl mx-auto px-6 py-20">
        <div className="text-center mb-12">
          <Badge variant="outline" className="border-orange-500/30 text-orange-300 bg-orange-500/10 mb-4">
            Pricing
          </Badge>
          <h2 className="text-3xl md:text-4xl font-bold mb-3">Simple, Transparent Pricing</h2>
          <p className="text-white/50 max-w-xl mx-auto">
            Start free. Upgrade when you need more power. Cancel anytime.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {(Object.keys(PLAN_FEATURES) as Plan[]).map((planKey) => {
            const plan = PLAN_FEATURES[planKey]
            return (
              <div
                key={planKey}
                className={cn(
                  'relative rounded-2xl border p-6 transition-all',
                  plan.highlighted
                    ? 'border-orange-500/50 bg-gradient-to-b from-orange-500/10 to-transparent shadow-2xl shadow-orange-500/10 scale-105'
                    : 'border-white/10 bg-white/[0.02] hover:border-white/20'
                )}
              >
                {plan.highlighted && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="bg-gradient-to-r from-orange-500 to-amber-600 text-white border-0 px-3 py-1">
                      Most Popular
                    </Badge>
                  </div>
                )}
                <div className={cn('inline-flex rounded-lg bg-gradient-to-br p-2 mb-4', plan.color)}>
                  {planKey === 'free' && <Globe className="h-5 w-5 text-white" />}
                  {planKey === 'pro' && <Zap className="h-5 w-5 text-white" />}
                  {planKey === 'enterprise' && <Building2 className="h-5 w-5 text-white" />}
                </div>
                <h3 className="text-xl font-bold mb-1">{plan.name}</h3>
                <div className="flex items-baseline gap-1 mb-4">
                  <span className="text-4xl font-bold">{plan.price}</span>
                  <span className="text-sm text-white/40">/{plan.period}</span>
                </div>
                <Button
                  className={cn(
                    'w-full mb-6',
                    plan.highlighted
                      ? 'bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white'
                      : 'bg-white/10 hover:bg-white/20 text-white border border-white/10'
                  )}
                  onClick={handleGetStarted}
                >
                  Get Started
                </Button>
                <ul className="space-y-3">
                  {plan.features.map((f, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <Check className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                      <span className="text-white/70">{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative z-10 max-w-4xl mx-auto px-6 py-20 text-center">
        <div className="rounded-3xl border border-orange-500/20 bg-gradient-to-br from-orange-500/10 via-transparent to-violet-500/10 p-12">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Ready to Transform Your
            <br />
            <span className="bg-gradient-to-r from-orange-400 to-amber-500 bg-clip-text text-transparent">
              Tender Workflow?
            </span>
          </h2>
          <p className="text-white/60 mb-8 max-w-xl mx-auto">
            Join procurement professionals using TenderMind AI to win more tenders with less effort.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button
              size="lg"
              onClick={handleGetStarted}
              className="bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white shadow-xl shadow-orange-500/30 px-8 h-12 text-base"
            >
              Get Started for Free <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={handleSignIn}
              className="border-white/20 text-white hover:bg-white/10 h-12 px-8 text-base"
            >
              Sign In
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/5 mt-20">
        <div className="max-w-7xl mx-auto px-6 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 p-1.5">
                  <Sparkles className="h-4 w-4 text-white" />
                </div>
                <span className="font-bold">TenderMind</span>
              </div>
              <p className="text-xs text-white/40 leading-relaxed">
                AI-powered tender analysis platform. Transform your procurement workflow.
              </p>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-white/60 uppercase tracking-wider mb-3">Product</h4>
              <ul className="space-y-2 text-xs">
                <li><a href="#features" className="text-white/40 hover:text-white transition-colors">Features</a></li>
                <li><a href="#pricing" className="text-white/40 hover:text-white transition-colors">Pricing</a></li>
                <li><button onClick={() => setShowPricingModal(true)} className="text-white/40 hover:text-white transition-colors">Compare Plans</button></li>
                <li><a href="#how" className="text-white/40 hover:text-white transition-colors">How It Works</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-white/60 uppercase tracking-wider mb-3">Company</h4>
              <ul className="space-y-2 text-xs">
                <li><a href="#" className="text-white/40 hover:text-white transition-colors">About Us</a></li>
                <li><a href="#" className="text-white/40 hover:text-white transition-colors">Community</a></li>
                <li><a href="#" className="text-white/40 hover:text-white transition-colors">Blog</a></li>
                <li><a href="#" className="text-white/40 hover:text-white transition-colors">Careers</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-white/60 uppercase tracking-wider mb-3">Contact</h4>
              <ul className="space-y-2 text-xs">
                <li className="text-white/40">hello@tendermind.ai</li>
                <li className="text-white/40">+1 (555) 010-2030</li>
                <li className="text-white/40">San Francisco, CA</li>
              </ul>
            </div>
          </div>
          <div className="pt-8 border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-xs text-white/30">© 2025 TenderMind AI. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <a href="#" className="text-white/30 hover:text-white transition-colors"><Github className="h-4 w-4" /></a>
              <a href="#" className="text-white/30 hover:text-white transition-colors"><Star className="h-4 w-4" /></a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

// Trophy icon (not in lucide, use Award instead)
function Trophy({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 18.75h-9m9 0a3 3 0 013 3h-15a3 3 0 013-3m9 0v-3.375c0-.621-.503-1.125-1.125-1.125h-.871M7.5 18.75v-3.375c0-.621.504-1.125 1.125-1.125h.872m5.007 0H9.497m5.007 0a7.454 7.454 0 01-.982-3.172M9.497 15.375a7.454 7.454 0 00.981-3.172M5.25 4.875A2.625 2.625 0 017.875 2.25h8.25A2.625 2.625 0 0118.75 4.875v8.25A2.625 2.625 0 0116.125 15.75h-8.25A2.625 2.625 0 015.25 13.125v-8.25z" />
    </svg>
  )
}
