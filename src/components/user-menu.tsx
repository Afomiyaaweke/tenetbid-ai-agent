'use client'

import { useState } from 'react'
import { useAuthStore, PLAN_FEATURES } from '@/lib/auth-store'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu'
import {
  User as UserIcon,
  Crown,
  Zap,
  LogOut,
  CreditCard,
  Settings,
  ChevronDown,
} from 'lucide-react'
import { cn } from '@/lib/utils'

export function UserMenu() {
  const { user, signOut, setShowPricingModal } = useAuthStore()
  const [open, setOpen] = useState(false)

  if (!user) return null

  const plan = PLAN_FEATURES[user.plan]

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button className="w-full flex items-center gap-2 p-2 rounded-lg hover:bg-muted/60 transition-colors">
          <div className={cn('rounded-full p-1.5 bg-gradient-to-br shrink-0', plan.color)}>
            <UserIcon className="h-3.5 w-3.5 text-white" />
          </div>
          <div className="flex-1 min-w-0 text-left">
            <p className="text-xs font-medium text-foreground truncate">{user.name}</p>
            <p className="text-[9px] text-muted-foreground truncate">{user.email}</p>
          </div>
          <ChevronDown className="h-3 w-3 text-muted-foreground shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none">{user.name}</p>
            <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <div className="px-2 py-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Current Plan</span>
            <Badge
              className={cn(
                'text-[10px] border-0 bg-gradient-to-r text-white',
                plan.color
              )}
            >
              {plan.name}
            </Badge>
          </div>
          {user.plan === 'free' && (
            <div className="mt-2">
              <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
                <span>Messages used</span>
                <span>{user.messageCount}/{plan.messageLimit}</span>
              </div>
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-600 transition-all"
                  style={{ width: `${Math.min(100, (user.messageCount / plan.messageLimit) * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
        <DropdownMenuSeparator />
        {user.plan !== 'enterprise' && (
          <DropdownMenuItem
            onClick={() => {
              setShowPricingModal(true)
              setOpen(false)
            }}
            className="cursor-pointer gap-2 text-orange-600 dark:text-orange-400"
          >
            <Zap className="h-4 w-4" />
            Upgrade Plan
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onClick={() => {
            setShowPricingModal(true)
            setOpen(false)
          }}
          className="cursor-pointer gap-2"
        >
          <CreditCard className="h-4 w-4" />
          Billing & Plans
        </DropdownMenuItem>
        <DropdownMenuItem className="cursor-pointer gap-2" disabled>
          <Settings className="h-4 w-4" />
          Settings
          <Badge variant="outline" className="ml-auto text-[9px]">Soon</Badge>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={signOut}
          className="cursor-pointer gap-2 text-rose-600 dark:text-rose-400"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
