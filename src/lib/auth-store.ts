'use client'

import { create } from 'zustand'

export type Plan = 'free' | 'pro' | 'enterprise'

export interface User {
  email: string
  name: string
  plan: Plan
  joinedAt: string
  messageCount: number
}

export type AppView = 'landing' | 'app'

interface AuthState {
  user: User | null
  view: AppView
  showAuthModal: boolean
  authMode: 'signin' | 'signup'
  showPricingModal: boolean

  signIn: (email: string, name?: string) => void
  signOut: () => void
  setView: (v: AppView) => void
  setShowAuthModal: (b: boolean) => void
  setAuthMode: (m: 'signin' | 'signup') => void
  setShowPricingModal: (b: boolean) => void
  upgradePlan: (plan: Plan) => void
  incrementMessageCount: () => void
  canSendMessage: () => boolean
}

const FREE_TIER_LIMIT = 10

const STORAGE_KEY = 'tendermind_auth'

function loadUser(): User | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function saveUser(user: User | null) {
  if (typeof window === 'undefined') return
  if (user) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
  } else {
    localStorage.removeItem(STORAGE_KEY)
  }
}

export const PLAN_FEATURES: Record<Plan, {
  name: string
  price: string
  period: string
  color: string
  features: string[]
  messageLimit: number
  highlighted?: boolean
}> = {
  free: {
    name: 'Starter',
    price: '$0',
    period: 'forever',
    color: 'from-slate-600 to-slate-700',
    features: [
      '10 AI messages per month',
      'Upload up to 3 documents',
      'Basic tender extraction',
      'Excel export (1 sheet)',
      'Page-level citations',
    ],
    messageLimit: FREE_TIER_LIMIT,
  },
  pro: {
    name: 'Professional',
    price: '$29',
    period: 'per month',
    color: 'from-orange-500 to-amber-600',
    features: [
      'Unlimited AI messages',
      'Unlimited document uploads',
      'Advanced multi-pass extraction',
      'Excel export (all sheets)',
      'Application document generation',
      'Tender comparison tool',
      'Bidder comparison charts',
      'Priority support',
    ],
    messageLimit: -1,
    highlighted: true,
  },
  enterprise: {
    name: 'Enterprise',
    price: '$99',
    period: 'per month',
    color: 'from-violet-600 to-purple-700',
    features: [
      'Everything in Professional',
      'Team collaboration (up to 10 seats)',
      'Cross-session tender comparison',
      'Custom extraction schemas',
      'API access & webhooks',
      'SSO & audit logs',
      'Dedicated account manager',
      'SLA guarantee (99.9%)',
    ],
    messageLimit: -1,
  },
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  view: 'landing',
  showAuthModal: false,
  authMode: 'signup',
  showPricingModal: false,

  signIn: (email, name) => {
    const existingUser = loadUser()
    const user: User = existingUser && existingUser.email === email
      ? existingUser
      : {
          email,
          name: name || email.split('@')[0],
          plan: 'free',
          joinedAt: new Date().toISOString(),
          messageCount: 0,
        }
    saveUser(user)
    set({ user, view: 'app', showAuthModal: false })
  },
  signOut: () => {
    saveUser(null)
    set({ user: null, view: 'landing', showAuthModal: false, showPricingModal: false })
  },
  setView: (view) => set({ view }),
  setShowAuthModal: (showAuthModal) => set({ showAuthModal }),
  setAuthMode: (authMode) => set({ authMode }),
  setShowPricingModal: (showPricingModal) => set({ showPricingModal }),
  upgradePlan: (plan) => {
    const user = get().user
    if (!user) return
    const updated = { ...user, plan }
    saveUser(updated)
    set({ user: updated, showPricingModal: false })
  },
  incrementMessageCount: () => {
    const user = get().user
    if (!user) return
    const updated = { ...user, messageCount: user.messageCount + 1 }
    saveUser(updated)
    set({ user: updated })
  },
  canSendMessage: () => {
    const user = get().user
    if (!user) return false
    if (user.plan !== 'free') return true
    return user.messageCount < FREE_TIER_LIMIT
  },
}))
