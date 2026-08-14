'use client'

import { useAuthStore, PLAN_FEATURES } from '@/lib/auth-store'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Check, X, Zap, Lock, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

export function SubscriptionGate({ onClose }: { onClose: () => void }) {
  const { user, upgradePlan, setShowPricingModal } = useAuthStore()

  const handleUpgrade = () => {
    upgradePlan('pro')
    toast.success('Upgraded to Professional! Enjoy unlimited access. 🎉')
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#0f1119] border border-white/10 rounded-2xl shadow-2xl max-w-lg w-full p-8 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Lock icon */}
        <div className="inline-flex rounded-2xl bg-gradient-to-br from-orange-500 to-amber-600 p-3 shadow-lg shadow-orange-500/20 mb-4">
          <Lock className="h-6 w-6 text-white" />
        </div>

        <h2 className="text-2xl font-bold text-white mb-2">You've reached your free limit</h2>
        <p className="text-sm text-white/50 mb-6">
          You've used all {PLAN_FEATURES.free.messageLimit} free AI messages. Upgrade to Professional
          for unlimited access, advanced extraction, and application document generation.
        </p>

        {/* Usage */}
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-white/60">Your usage</span>
            <span className="text-xs font-medium text-white">
              {user?.messageCount || 0} / {PLAN_FEATURES.free.messageLimit} messages
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-rose-500 to-orange-500"
              style={{ width: '100%' }}
            />
          </div>
        </div>

        {/* Upgrade CTA */}
        <div className="rounded-xl border border-orange-500/30 bg-gradient-to-br from-orange-500/10 to-transparent p-5 mb-4">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="h-4 w-4 text-orange-400" />
            <h3 className="text-lg font-bold text-white">Professional Plan</h3>
            <Badge className="bg-gradient-to-r from-orange-500 to-amber-600 text-white border-0 text-[10px]">
              Recommended
            </Badge>
          </div>
          <div className="flex items-baseline gap-1 mb-3">
            <span className="text-3xl font-bold text-white">$29</span>
            <span className="text-sm text-white/40">/month</span>
          </div>
          <ul className="space-y-1.5 mb-4">
            {[
              'Unlimited AI messages',
              'Unlimited document uploads',
              'Application document generation',
              'Tender comparison & charts',
            ].map((f, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-white/70">
                <Check className="h-3.5 w-3.5 text-emerald-400 mt-0.5 shrink-0" />
                {f}
              </li>
            ))}
          </ul>
          <Button
            onClick={handleUpgrade}
            className="w-full bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white h-11 shadow-lg shadow-orange-500/20"
          >
            <Zap className="h-4 w-4 mr-2" />
            Upgrade Now
          </Button>
        </div>

        <button
          onClick={() => {
            setShowPricingModal(true)
            onClose()
          }}
          className="w-full text-center text-xs text-white/40 hover:text-white/60 transition-colors"
        >
          Compare all plans →
        </button>
      </div>
    </div>
  )
}
