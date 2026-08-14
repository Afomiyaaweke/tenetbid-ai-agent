'use client'

import { useAuthStore, PLAN_FEATURES, Plan } from '@/lib/auth-store'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Check, X, Zap, Globe, Building2, Crown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

export function PricingModal() {
  const { showPricingModal, setShowPricingModal, user, upgradePlan } = useAuthStore()

  if (!showPricingModal) return null

  const handleUpgrade = (plan: Plan) => {
    if (plan === 'free') {
      toast.info('You are on the Starter plan')
      setShowPricingModal(false)
      return
    }
    upgradePlan(plan)
    toast.success(`Upgraded to ${PLAN_FEATURES[plan].name}! 🎉`)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={() => setShowPricingModal(false)}
    >
      <div
        className="bg-[#0f1119] border border-white/10 rounded-2xl shadow-2xl max-w-4xl w-full p-8 my-8 relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="text-center mb-8">
          <button
            onClick={() => setShowPricingModal(false)}
            className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
          <Badge variant="outline" className="border-orange-500/30 text-orange-300 bg-orange-500/10 mb-3">
            Choose Your Plan
          </Badge>
          <h2 className="text-2xl font-bold text-white mb-2">Upgrade Your TenderMind</h2>
          <p className="text-sm text-white/50">
            {user?.plan === 'free'
              ? `You've used ${user?.messageCount || 0} of your free messages. Upgrade for unlimited access.`
              : 'Switch to a different plan anytime.'}
          </p>
        </div>

        {/* Plans */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(Object.keys(PLAN_FEATURES) as Plan[]).map((planKey) => {
            const plan = PLAN_FEATURES[planKey]
            const isCurrent = user?.plan === planKey
            return (
              <div
                key={planKey}
                className={cn(
                  'relative rounded-2xl border p-6 transition-all',
                  plan.highlighted
                    ? 'border-orange-500/50 bg-gradient-to-b from-orange-500/10 to-transparent'
                    : 'border-white/10 bg-white/[0.02]'
                )}
              >
                {plan.highlighted && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="bg-gradient-to-r from-orange-500 to-amber-600 text-white border-0 px-3 py-1">
                      Most Popular
                    </Badge>
                  </div>
                )}
                <div className="flex items-center gap-2 mb-3">
                  <div className={cn('rounded-lg bg-gradient-to-br p-1.5', plan.color)}>
                    {planKey === 'free' && <Globe className="h-4 w-4 text-white" />}
                    {planKey === 'pro' && <Zap className="h-4 w-4 text-white" />}
                    {planKey === 'enterprise' && <Building2 className="h-4 w-4 text-white" />}
                  </div>
                  <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                  {isCurrent && (
                    <Badge variant="outline" className="ml-auto text-[9px] border-emerald-500/30 text-emerald-300 bg-emerald-500/10">
                      Current
                    </Badge>
                  )}
                </div>
                <div className="flex items-baseline gap-1 mb-4">
                  <span className="text-3xl font-bold text-white">{plan.price}</span>
                  <span className="text-xs text-white/40">/{plan.period}</span>
                </div>
                <Button
                  disabled={isCurrent}
                  className={cn(
                    'w-full mb-5 h-9 text-sm',
                    isCurrent
                      ? 'bg-white/5 text-white/40 cursor-default'
                      : plan.highlighted
                      ? 'bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white'
                      : 'bg-white/10 hover:bg-white/20 text-white border border-white/10'
                  )}
                  onClick={() => handleUpgrade(planKey)}
                >
                  {isCurrent ? (
                    <><Crown className="h-3.5 w-3.5 mr-1" /> Current Plan</>
                  ) : planKey === 'free' ? (
                    'Downgrade'
                  ) : (
                    <>Upgrade <Zap className="h-3.5 w-3.5 ml-1" /></>
                  )}
                </Button>
                <ul className="space-y-2">
                  {plan.features.map((f, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs">
                      <Check className="h-3.5 w-3.5 text-emerald-400 mt-0.5 shrink-0" />
                      <span className="text-white/70">{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>

        {/* Comparison note */}
        <div className="mt-6 pt-6 border-t border-white/5 text-center">
          <p className="text-xs text-white/30">
            All plans include page-cited extraction, Excel export, and access to the AI agent.
            Cancel anytime. Secure payment processing.
          </p>
        </div>
      </div>
    </div>
  )
}
