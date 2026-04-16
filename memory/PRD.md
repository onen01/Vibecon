# AdaptIQ — PRD

## Overview
Personalised JEE exam preparation web app. Gives every student a completely different study plan based on their personal knowledge gaps. Rebuilds the plan every single day based on what they got wrong.

## Problem
1.5 million students appear for JEE every year. Every platform (BYJU's, Unacademy, Allen) gives the same content in the same order. 98.9% fail.

## Solution
AdaptIQ gives every student a completely different study plan based on their personal knowledge gaps. It rebuilds their plan every single day based on what they got wrong.

## Architecture
- **Frontend**: React (CRA → Vite migration done), Tailwind CSS, Supabase JS
- **Database & Auth**: Supabase (PostgreSQL + Auth)
- **AI**: Claude (Anthropic) via Emergent universal key
- **Routing**: React Router DOM v7
- **No backend server** — pure frontend + Supabase

## Environment Variables
- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — Supabase anon key
- `VITE_ANTHROPIC_API_KEY` — Emergent universal key (for Claude)

## Design System
- **Theme**: Claude.ai-inspired light theme (warm cream)
- **Background**: #F9F8F6 (canvas)
- **Text**: #2C2A29 (ink), #6B6661 (ink-muted)
- **Primary**: #C85A32 (terracotta/brand-400)
- **Fonts**: Spectral (serif, headings) + Outfit (sans-serif, body)
- **Border**: #EAE6E1 (stone-150)

## Routes Implemented
| Route | Status | Description |
|-------|--------|-------------|
| `/` | ✅ Stub | Landing page |
| `/auth` | ✅ Done | Login / Signup — split screen, pill tabs, Supabase auth |
| `/onboarding/step1` | ✅ Stub | Set exam date + name |
| `/onboarding/step2` | ✅ Stub | Diagnostic test (20 MCQs) |
| `/onboarding/step3` | ✅ Stub | Results + plan preview |
| `/today` | ✅ Stub | Daily task: video + MCQs |
| `/roadmap` | ✅ Stub | Chapter study timeline |
| `/progress` | ✅ Stub | Streak, scores, predictions |
| `/settings` | ✅ Stub | Profile, preferences |

## Auth Architecture
- `src/context/AuthContext.jsx` — `AuthProvider` + `useAuth` hook, wraps entire app
- `src/components/ProtectedRoute.jsx` — redirects to /auth if no session, full screen spinner if loading
- `src/lib/supabase.js` — Supabase client with VITE_ env vars

## Supabase Table Required
```sql
create table public.profiles (
  id uuid references auth.users on delete cascade not null primary key,
  name text,
  created_at timestamptz default now()
);
alter table profiles enable row level security;
create policy "Users can insert own profile" on profiles for insert with check (auth.uid() = id);
create policy "Users can read own profile" on profiles for select using (auth.uid() = id);
```

## What's Been Implemented
- [2026-04-16] Plan Chat Drawer — bottom sheet (60% height, slide-up animation, dark overlay), quick chips, textarea, AI response card with "Apply This Change" / "Never mind", saves to plan_chat Supabase table, updates study_plan on apply, success toast via sonner
- [2026-04-16] Vite setup (migrated from CRA), `allowedHosts: true`, JSX support via `.jsx` entry
- [2026-04-16] Supabase client configured in `src/lib/supabase.js`
- [2026-04-16] Global styles — CSS variables, Spectral + Outfit fonts via Google Fonts
- [2026-04-16] Tailwind extended with full brand color system + font families
- [2026-04-16] React Router DOM with all 9 routes (stubs)
- [2026-04-16] Auth page — Signup/Login with Supabase, split-screen, pill tabs, email verify OFF
- [2026-04-16] OnboardingStep1 — Name, exam date, hours/day form → saves to `profiles`
- [2026-04-16] Core AI agents — diagnosticAgent, plannerAgent, questionGenerator, adaptiveEngine, planChatAgent
- [2026-04-16] JSON data files in `public/data/` — syllabus, prerequisites, weightage
- [2026-04-16] OnboardingStep2 — 20-question diagnostic test, AI analysis, Supabase saves
- [2026-04-16] CORS fix — AI calls moved to FastAPI backend proxy `/api/ai/proxy` using emergentintegrations
- [2026-04-16] OnboardingStep3 — Results page: subject bars, chapter heatmap, summary, Start Learning CTA

## Prioritized Backlog

### P0 — Core User Flow (Next)
- [ ] Auth page — Supabase email/password login + signup
- [ ] Onboarding Step 1 — Name + exam date form
- [ ] Onboarding Step 2 — 20-question diagnostic test (real JEE questions)
- [ ] Onboarding Step 3 — AI analyses answers, generates chapter heatmap + study plan
- [ ] Today page — Daily chapter video (YouTube embed) + 5 AI-generated MCQs
- [ ] AI analyses wrong answers and updates tomorrow's plan

### P1 — Engagement Features
- [ ] Roadmap page — full chapter-by-chapter timeline
- [ ] Progress page — streak, subject scores, predicted JEE score
- [ ] AI chat to update plan ("I need 3 day break")
- [ ] Done / Skip / Too Hard / Mark Complete buttons

### P2 — Polish
- [ ] Settings page
- [ ] Landing page (full marketing)
- [ ] Mobile-responsive navbar
- [ ] Animations (Framer Motion page transitions)

## Target User
JEE aspirants aged 16-20, especially in tier-2 and tier-3 cities in India who cannot afford good coaching.
