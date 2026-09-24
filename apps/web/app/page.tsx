import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Code2,
  Users,
  Kanban,
  HardDrive,
  Sparkles,
  Bot,
  Play,
  ArrowRight,
  ShieldCheck,
  Zap,
  Globe2,
  Layers,
  Search,
  ChevronDown,
  Quote,
  Check,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Logo } from '@/components/Logo';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans antialiased">
      {/* ---------------- NAVIGATION BAR ---------------- */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          {/* Official Logo */}
          <Link href="/" className="flex items-center">
            <Logo size="sm" theme="light" showTagline={false} />
          </Link>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <div className="flex items-center gap-1 hover:text-indigo-600 cursor-pointer transition">
              <span>Product</span>
              <ChevronDown className="w-4 h-4 opacity-70" />
            </div>
            <div className="flex items-center gap-1 hover:text-indigo-600 cursor-pointer transition">
              <span>Solutions</span>
              <ChevronDown className="w-4 h-4 opacity-70" />
            </div>
            <a href="#pricing" className="hover:text-indigo-600 cursor-pointer transition">
              Pricing
            </a>
            <div className="flex items-center gap-1 hover:text-indigo-600 cursor-pointer transition">
              <span>Resources</span>
              <ChevronDown className="w-4 h-4 opacity-70" />
            </div>
          </nav>

          {/* Right Header Actions */}
          <div className="flex items-center gap-4">
            <button
              type="button"
              className="p-2 text-slate-500 hover:text-slate-800 transition rounded-full hover:bg-slate-100"
              aria-label="Search"
            >
              <Search className="w-4 h-4" />
            </button>
            <Link
              href="/workspace"
              className="text-xs font-semibold text-blue-600 border border-blue-200 hover:border-blue-400 bg-white px-4 py-2 rounded-lg transition"
            >
              Sign in
            </Link>
            <Link
              href="/workspace"
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-sm transition-all"
            >
              Get started free
            </Link>
          </div>
        </div>
      </header>

      {/* ---------------- HERO SECTION ---------------- */}
      <section className="relative overflow-hidden pt-12 pb-20 lg:pt-16 lg:pb-28 bg-gradient-to-b from-slate-50/60 via-white to-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Content */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[#F3E8FF] text-[#7C3AED]">
                The all-in-one platform for developers and teams
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.12]">
                Build. Collaborate. <br />
                Ship <span className="text-[#4F46E5]">Faster.</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
                Klyro brings your code, teams, and projects together in one powerful platform.
                From Git hosting to real-time collaboration, everything you need to build great
                software — in one place.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-2">
                <Link
                  href="/workspace"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all text-sm"
                >
                  Get started free
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 transition-all text-sm shadow-sm"
                >
                  <div className="w-5 h-5 rounded-full bg-blue-50 flex items-center justify-center">
                    <Play className="w-3 h-3 text-blue-600 fill-blue-600 ml-0.5" />
                  </div>
                  Watch demo
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-3 text-xs font-medium text-slate-500">
                <div className="flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-blue-600 stroke-[3]" />
                  <span>Free forever plan</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-blue-600 stroke-[3]" />
                  <span>No credit card required</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-blue-600 stroke-[3]" />
                  <span>Set up in minutes</span>
                </div>
              </div>
            </div>

            {/* Right Hero Graphic from Design */}
            <div className="lg:col-span-6 relative flex justify-center">
              <div className="w-full max-w-lg lg:max-w-none">
                <Image
                  src="/brand/hero-illustration.png"
                  alt="Klyro Workspace preview"
                  width={680}
                  height={500}
                  className="w-full h-auto object-contain drop-shadow-2xl"
                  priority
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- SOCIAL PROOF LOGOS ---------------- */}
      <section className="py-12 border-y border-slate-100 bg-white">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-8">
            Trusted by innovative teams worldwide
          </p>
          <div className="flex flex-wrap items-center justify-center gap-8 md:gap-14 text-slate-500 opacity-70">
            <span className="font-bold text-lg tracking-tight">Google</span>
            <span className="font-bold text-lg tracking-tight">Microsoft</span>
            <span className="font-bold text-lg tracking-tight">Spotify</span>
            <span className="font-bold text-lg tracking-tight">Notion</span>
            <span className="font-bold text-lg tracking-tight">Figma</span>
            <span className="font-bold text-lg tracking-tight">Discord</span>
            <span className="font-bold text-lg tracking-tight">Adobe</span>
          </div>
        </div>
      </section>

      {/* ---------------- EVERYTHING YOU NEED (6 CARDS) ---------------- */}
      <section className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
            <span className="text-xs font-bold tracking-widest text-blue-600 uppercase">
              Everything You Need
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              More than just Git. It&apos;s your complete development workspace.
            </h2>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              Klyro combines the best of Git hosting, team collaboration, and project management
              — so your team can move faster, stay aligned, and build better.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {/* Card 1: Code hosting */}
            <div className="p-8 rounded-2xl bg-white border border-slate-100 hover:border-purple-200 hover:shadow-lg transition-all">
              <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-6">
                <Code2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Code hosting</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Host your repositories, manage branches, review code, and keep your projects organized
                — just like GitHub, but better.
              </p>
            </div>

            {/* Card 2: Team collaboration */}
            <div className="p-8 rounded-2xl bg-white border border-slate-100 hover:border-cyan-200 hover:shadow-lg transition-all">
              <div className="w-12 h-12 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center mb-6">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Team collaboration</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Chat, voice &amp; video calls, and real-time workspaces to keep your team connected
                and productive.
              </p>
            </div>

            {/* Card 3: Project management */}
            <div className="p-8 rounded-2xl bg-white border border-slate-100 hover:border-emerald-200 hover:shadow-lg transition-all">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-6">
                <Kanban className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Project management</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Plan, track, and deliver with powerful boards, milestones, and issue tracking.
              </p>
            </div>

            {/* Card 4: Secure file storage */}
            <div className="p-8 rounded-2xl bg-white border border-slate-100 hover:border-amber-200 hover:shadow-lg transition-all">
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-6">
                <HardDrive className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Secure file storage</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Store and share files, documents, and resources with your team, securely and effortlessly.
              </p>
            </div>

            {/* Card 5: Powerful integrations */}
            <div className="p-8 rounded-2xl bg-white border border-slate-100 hover:border-indigo-200 hover:shadow-lg transition-all">
              <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-6">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Powerful integrations</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Connect with your favorite tools and services to streamline your workflow.
              </p>
            </div>

            {/* Card 6: AI assistant */}
            <div className="p-8 rounded-2xl bg-white border border-slate-100 hover:border-teal-200 hover:shadow-lg transition-all">
              <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center mb-6">
                <Bot className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">AI assistant</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Get help with coding, documentation, and more — right inside Klyro.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- BUILT FOR MODERN TEAMS (SPLIT SECTION) ---------------- */}
      <section className="py-24 bg-white border-t border-slate-100">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Content */}
            <div className="lg:col-span-6 space-y-6">
              <span className="text-xs font-bold tracking-widest text-blue-600 uppercase">
                Built For Modern Teams
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Everything works together
              </h2>
              <p className="text-slate-600 text-sm leading-relaxed">
                Switch between code, chat, tasks, and meetings without breaking your flow.
                Klyro puts your entire workflow in one place.
              </p>

              <div className="space-y-3 pt-2">
                {[
                  'Git repositories & pull requests',
                  'Team chat & video meetings',
                  'Project boards & issue tracking',
                  'File sharing & document management',
                  'Role-based access & permissions',
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <Check className="w-4 h-4 text-blue-600 stroke-[3] flex-shrink-0" />
                    <span className="text-xs font-medium text-slate-700">{item}</span>
                  </div>
                ))}
              </div>

              <div className="pt-4">
                <Link
                  href="/workspace"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  Explore all features
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Right Graphic from Design */}
            <div className="lg:col-span-6 flex justify-center">
              <div className="w-full max-w-lg lg:max-w-none">
                <Image
                  src="/brand/workflow-illustration.png"
                  alt="Everything works together mockup"
                  width={640}
                  height={480}
                  className="w-full h-auto object-contain drop-shadow-xl"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- WHY KLYRO: PERFORMANCE, SECURITY, SCALE ---------------- */}
      <section className="py-24 bg-white border-t border-slate-100">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left AI Graphic from Design */}
            <div className="lg:col-span-6 order-2 lg:order-1 flex justify-center">
              <div className="w-full max-w-lg lg:max-w-none">
                <Image
                  src="/brand/ai-illustration.png"
                  alt="Klyro AI Assistant"
                  width={600}
                  height={440}
                  className="w-full h-auto object-contain drop-shadow-xl"
                />
              </div>
            </div>

            {/* Right Content */}
            <div className="lg:col-span-6 order-1 lg:order-2 space-y-6">
              <span className="text-xs font-bold tracking-widest text-blue-600 uppercase">
                Why Klyro
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Built for performance, <br />
                security and scale.
              </h2>
              <p className="text-slate-600 text-sm leading-relaxed">
                We take security seriously. Your data, your code, and your team&apos;s work are
                always protected with enterprise-grade infrastructure.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                      <ShieldCheck className="w-3.5 h-3.5" />
                    </div>
                    <h4 className="text-xs font-bold text-slate-900">Enterprise-grade security</h4>
                  </div>
                  <p className="text-[11px] text-slate-500 pl-8">SOC 2 compliant &amp; data encryption</p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                      <Zap className="w-3.5 h-3.5" />
                    </div>
                    <h4 className="text-xs font-bold text-slate-900">99.9% uptime</h4>
                  </div>
                  <p className="text-[11px] text-slate-500 pl-8">Reliable and always on</p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                      <Globe2 className="w-3.5 h-3.5" />
                    </div>
                    <h4 className="text-xs font-bold text-slate-900">Global infrastructure</h4>
                  </div>
                  <p className="text-[11px] text-slate-500 pl-8">Fast and secure worldwide</p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                      <Layers className="w-3.5 h-3.5" />
                    </div>
                    <h4 className="text-xs font-bold text-slate-900">Scales with your team</h4>
                  </div>
                  <p className="text-[11px] text-slate-500 pl-8">From startups to enterprises</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- TESTIMONIAL BANNER ---------------- */}
      <section className="py-24 bg-gradient-to-r from-[#0C1226] via-[#10183B] to-[#0C1226] text-white">
        <div className="max-w-4xl mx-auto px-6 text-center space-y-8">
          <h3 className="text-xs font-bold tracking-widest text-slate-400 uppercase">
            What our customers say
          </h3>

          <div className="relative bg-[#141B38]/80 border border-slate-700/40 rounded-2xl p-8 sm:p-12 shadow-2xl flex items-center justify-between">
            <button
              type="button"
              className="p-2 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition"
              aria-label="Previous quote"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="max-w-2xl mx-auto px-4 space-y-6">
              <Quote className="w-8 h-8 text-blue-400 opacity-60" />
              <p className="text-base sm:text-lg font-medium leading-relaxed text-slate-200">
                &ldquo;Klyro has completely transformed the way our team works. The combination of
                Git, chat, and project management is exactly what we needed. It&apos;s fast,
                reliable, and incredibly intuitive.&rdquo;
              </p>

              <div className="flex items-center justify-center gap-3 pt-2">
                <Image
                  src="/brand/david-mensah.png"
                  alt="David Mensah"
                  width={36}
                  height={36}
                  className="rounded-full ring-2 ring-indigo-400/40 object-cover"
                />
                <div className="text-left">
                  <div className="text-xs font-bold text-white leading-tight">David Mensah</div>
                  <div className="text-[10px] text-slate-400 leading-tight">CTO, NovaTech</div>
                </div>
              </div>
            </div>

            <button
              type="button"
              className="p-2 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition"
              aria-label="Next quote"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex justify-center gap-2 pt-2">
            <span className="w-2 h-2 rounded-full bg-slate-600" />
            <span className="w-2 h-2 rounded-full bg-white" />
            <span className="w-2 h-2 rounded-full bg-slate-600" />
          </div>
        </div>
      </section>

      {/* ---------------- PRICING SECTION ---------------- */}
      <section id="pricing" className="py-24 bg-white border-t border-slate-100">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
            <span className="text-xs font-bold tracking-widest text-blue-600 uppercase">
              Simple &amp; Transparent
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Simple, flexible pricing
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Choose the plan that fits your team&apos;s needs. Upgrade or downgrade anytime.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
            {/* Free Tier */}
            <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900 mb-1">Free</h3>
                <p className="text-xs text-slate-500 mb-6">Perfect for individuals and small teams</p>
                <div className="flex items-baseline gap-1 mb-6">
                  <span className="text-3xl font-extrabold text-slate-900">$0</span>
                  <span className="text-xs text-slate-500">/month</span>
                </div>
                <ul className="space-y-3 text-xs text-slate-600 mb-8">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-600 stroke-[3]" /> Up to 5 members
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-600 stroke-[3]" /> 1 private repository
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-600 stroke-[3]" /> Basic collaboration tools
                  </li>
                </ul>
              </div>
              <Link
                href="/workspace"
                className="w-full py-2.5 rounded-lg border border-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-50 text-center transition"
              >
                Get started
              </Link>
            </div>

            {/* Pro Tier (Highlighted) */}
            <div className="bg-white p-8 rounded-2xl border-2 border-blue-600 shadow-xl shadow-blue-500/10 flex flex-col justify-between relative">
              <span className="absolute -top-3 right-6 bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full">
                Most popular
              </span>
              <div>
                <h3 className="text-lg font-bold text-slate-900 mb-1">Pro</h3>
                <p className="text-xs text-slate-500 mb-6">For growing teams and startups</p>
                <div className="flex items-baseline gap-1 mb-6">
                  <span className="text-3xl font-extrabold text-slate-900">$12</span>
                  <span className="text-xs text-slate-500">/user/month</span>
                </div>
                <ul className="space-y-3 text-xs text-slate-600 mb-8">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-600 stroke-[3]" /> Unlimited repositories
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-600 stroke-[3]" /> Advanced collaboration
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-600 stroke-[3]" /> Project management
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-600 stroke-[3]" /> 10 GB storage per user
                  </li>
                </ul>
              </div>
              <Link
                href="/workspace"
                className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 text-center transition shadow-md shadow-blue-200"
              >
                Start free trial
              </Link>
            </div>

            {/* Enterprise Tier */}
            <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900 mb-1">Enterprise</h3>
                <p className="text-xs text-slate-500 mb-6">For large organisations</p>
                <div className="flex items-baseline gap-1 mb-6">
                  <span className="text-2xl font-extrabold text-slate-900">Custom pricing</span>
                </div>
                <ul className="space-y-3 text-xs text-slate-600 mb-8">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-600 stroke-[3]" /> SSO &amp; advanced security
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-600 stroke-[3]" /> Dedicated support
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-600 stroke-[3]" /> Custom integrations
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-600 stroke-[3]" /> Unlimited storage
                  </li>
                </ul>
              </div>
              <button
                type="button"
                className="w-full py-2.5 rounded-lg border border-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-50 text-center transition"
              >
                Contact sales
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- BOTTOM BANNER ---------------- */}
      <section className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 py-16 text-white text-center">
        <div className="max-w-4xl mx-auto px-6 space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Ready to build something great?
          </h2>
          <p className="text-blue-100 text-sm max-w-xl mx-auto">
            Join thousands of developers and teams already using Klyro.
          </p>
          <div className="pt-2">
            <Link
              href="/workspace"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg font-bold bg-white text-slate-900 hover:bg-slate-100 transition shadow-lg text-xs"
            >
              Get started free
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* ---------------- FOOTER ---------------- */}
      <footer className="bg-[#0B0F19] text-slate-400 py-16 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-10 pb-12 border-b border-slate-800">
            {/* Left Brand Col */}
            <div className="md:col-span-2 space-y-4">
              <Logo size="sm" theme="dark" showTagline={false} />
              <p className="text-xs text-slate-500">
                Build. Collaborate. Ship.
              </p>
              <div className="flex items-center gap-3 pt-2">
                <a
                  href="#"
                  className="w-8 h-8 rounded-lg bg-slate-800/80 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition text-xs font-bold"
                >
                  𝕏
                </a>
                <a
                  href="#"
                  className="w-8 h-8 rounded-lg bg-slate-800/80 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition text-xs font-bold"
                >
                  GH
                </a>
                <a
                  href="#"
                  className="w-8 h-8 rounded-lg bg-slate-800/80 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition text-xs font-bold"
                >
                  in
                </a>
                <a
                  href="#"
                  className="w-8 h-8 rounded-lg bg-slate-800/80 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition text-xs font-bold"
                >
                  👾
                </a>
              </div>
            </div>

            {/* Product */}
            <div>
              <h4 className="text-xs font-bold text-slate-200 mb-4">Product</h4>
              <ul className="space-y-2.5 text-xs text-slate-400">
                <li><a href="#" className="hover:text-white transition">Features</a></li>
                <li><a href="#pricing" className="hover:text-white transition">Pricing</a></li>
                <li><a href="#" className="hover:text-white transition">Integrations</a></li>
                <li><a href="#" className="hover:text-white transition">Changelog</a></li>
              </ul>
            </div>

            {/* Solutions */}
            <div>
              <h4 className="text-xs font-bold text-slate-200 mb-4">Solutions</h4>
              <ul className="space-y-2.5 text-xs text-slate-400">
                <li><a href="#" className="hover:text-white transition">For Developers</a></li>
                <li><a href="#" className="hover:text-white transition">For Teams</a></li>
                <li><a href="#" className="hover:text-white transition">For Enterprises</a></li>
                <li><a href="#" className="hover:text-white transition">Education</a></li>
              </ul>
            </div>

            {/* Resources & Newsletter */}
            <div>
              <h4 className="text-xs font-bold text-slate-200 mb-4">Resources</h4>
              <ul className="space-y-2.5 text-xs text-slate-400 mb-6">
                <li><a href="#" className="hover:text-white transition">Documentation</a></li>
                <li><a href="#" className="hover:text-white transition">Blog</a></li>
                <li><a href="#" className="hover:text-white transition">Help Center</a></li>
                <li><a href="#" className="hover:text-white transition">Community</a></li>
              </ul>

              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-300 block">Stay in the loop</span>
                <p className="text-[11px] text-slate-500">Get the latest updates and news.</p>
                <div className="flex items-center gap-1.5 pt-1">
                  <input
                    type="email"
                    placeholder="Enter your email"
                    className="w-full bg-[#141A28] border border-slate-700/60 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs"
                  >
                    &gt;
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
            <div>© 2025 Klyro. All rights reserved.</div>
            <div className="flex gap-6">
              <a href="#" className="hover:text-slate-400 transition">Privacy Policy</a>
              <a href="#" className="hover:text-slate-400 transition">Terms of Service</a>
              <a href="#" className="hover:text-slate-400 transition">Cookies</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
