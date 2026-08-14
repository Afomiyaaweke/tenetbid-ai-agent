'use client'

import { useState, useEffect } from 'react'
import { useAuthStore } from '@/lib/auth-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sparkles, X, Mail, Lock, User, ArrowRight, Github } from 'lucide-react'
import { toast } from 'sonner'

export function AuthModal() {
  const { showAuthModal, authMode, setShowAuthModal, setAuthMode, signIn } = useAuthStore()
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')

  // Load saved auth on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const raw = localStorage.getItem('tendermind_auth')
      if (raw) {
        try {
          const user = JSON.parse(raw)
          // Auto-sign-in if user exists
          useAuthStore.setState({ user, view: 'app' })
        } catch {}
      }
    }
  }, [])

  if (!showAuthModal) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) {
      toast.error('Please enter your email')
      return
    }
    if (authMode === 'signup' && !name.trim()) {
      toast.error('Please enter your name')
      return
    }
    signIn(email.trim(), name.trim() || undefined)
    toast.success(authMode === 'signup' ? 'Account created! Welcome to TenderMind.' : 'Welcome back!')
    setEmail('')
    setName('')
    setPassword('')
  }

  const handleDemo = () => {
    signIn('demo@tendermind.ai', 'Demo User')
    toast.success('Signed in as Demo User')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={() => setShowAuthModal(false)}
    >
      <div
        className="bg-[#0f1119] border border-white/10 rounded-2xl shadow-2xl max-w-md w-full p-8 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={() => setShowAuthModal(false)}
          className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 p-2.5 shadow-lg shadow-orange-500/20 mb-4">
            <Sparkles className="h-6 w-6 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-1">
            {authMode === 'signup' ? 'Create Your Account' : 'Welcome Back'}
          </h2>
          <p className="text-sm text-white/50">
            {authMode === 'signup'
              ? 'Start analyzing tenders with AI — free forever.'
              : 'Sign in to continue to TenderMind.'}
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {authMode === 'signup' && (
            <div>
              <Label className="text-xs text-white/60">Full Name</Label>
              <div className="relative mt-1">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/30" />
                <Input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="John Doe"
                  className="bg-white/5 border-white/10 text-white placeholder:text-white/30 pl-10 h-11"
                />
              </div>
            </div>
          )}
          <div>
            <Label className="text-xs text-white/60">Email</Label>
            <div className="relative mt-1">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/30" />
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="bg-white/5 border-white/10 text-white placeholder:text-white/30 pl-10 h-11"
              />
            </div>
          </div>
          <div>
            <Label className="text-xs text-white/60">Password</Label>
            <div className="relative mt-1">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/30" />
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="bg-white/5 border-white/10 text-white placeholder:text-white/30 pl-10 h-11"
              />
            </div>
          </div>

          <Button
            type="submit"
            className="w-full bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white h-11 shadow-lg shadow-orange-500/20"
          >
            {authMode === 'signup' ? 'Create Account' : 'Sign In'}
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </form>

        {/* Divider */}
        <div className="flex items-center gap-3 my-5">
          <div className="flex-1 h-px bg-white/10" />
          <span className="text-xs text-white/30">or</span>
          <div className="flex-1 h-px bg-white/10" />
        </div>

        {/* Demo & GitHub */}
        <div className="space-y-2">
          <Button
            variant="outline"
            className="w-full bg-white/5 border-white/10 text-white hover:bg-white/10 h-11"
            onClick={handleDemo}
          >
            <Sparkles className="h-4 w-4 mr-2 text-orange-400" />
            Try Demo Account
          </Button>
          <Button
            variant="outline"
            className="w-full bg-white/5 border-white/10 text-white hover:bg-white/10 h-11"
            onClick={() => toast.info('GitHub OAuth coming soon')}
          >
            <Github className="h-4 w-4 mr-2" />
            Continue with GitHub
          </Button>
        </div>

        {/* Switch mode */}
        <p className="text-center text-xs text-white/40 mt-5">
          {authMode === 'signup' ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button
            onClick={() => setAuthMode(authMode === 'signup' ? 'signin' : 'signup')}
            className="text-orange-400 hover:text-orange-300 font-medium"
          >
            {authMode === 'signup' ? 'Sign in' : 'Sign up'}
          </button>
        </p>
      </div>
    </div>
  )
}
