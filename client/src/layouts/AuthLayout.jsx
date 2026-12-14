import { CheckCircle2, Compass, ShieldCheck } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import ThemeToggle from '../components/ThemeToggle';

export default function AuthLayout() {
  return (
    <div className="grid min-h-screen bg-[var(--tw-bg-canvas)] lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-[var(--tw-border-subtle)] bg-[var(--tw-bg-sidebar)] p-12 text-[var(--tw-text-primary)] lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#EE703F]/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-[#5ECBB0]/10 blur-3xl"
        />

        <div className="relative flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EE703F] text-white shadow-[0_4px_16px_-4px_rgba(238,112,63,0.65)]">
            <Compass className="h-5 w-5" />
          </span>
          <span className="text-2xl font-bold tracking-tight text-[#F2F5F7]">AgileWise</span>
        </div>

        <div className="relative max-w-md space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#5ECBB0]/30 bg-[#5ECBB0]/10 px-3 py-1 text-xs font-semibold text-[#77D9C1]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#5ECBB0]" />
            14-Stage AI-Assisted Delivery Control
          </span>

          <h1 className="text-3xl font-bold leading-tight tracking-tight text-[#F2F5F7]">
            Structured Agile software delivery from Product Vision to QA release.
          </h1>
          <p className="text-[15px] leading-relaxed text-[#B7C3CA]">
            Capture business requirements, plan sprints, manage real development work on an
            interactive Kanban board, run QA verification, and iterate across sprints.
          </p>
          <ul className="space-y-3 text-sm text-[#B7C3CA]">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#5ECBB0]" />
              <span>Project-isolated workspaces &amp; role-based governance</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#5ECBB0]" />
              <span>Human-in-the-loop approvals across all 14 lifecycle stages</span>
            </li>
            <li className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#EE703F]" />
              <span>End-to-end traceability from Requirement to QA &amp; Reports</span>
            </li>
          </ul>
        </div>

        <p className="relative text-[13px] text-[#66757F]">
          &copy; 2026 AgileWise. All rights reserved.
        </p>
      </div>

      <div className="flex flex-col items-center justify-between bg-[var(--tw-bg-canvas)] px-6 py-10">
        <div className="flex w-full max-w-md items-center justify-between">
          <div className="flex items-center gap-2.5 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EE703F] text-white">
              <Compass className="h-4 w-4" />
            </span>
            <span className="text-2xl font-bold tracking-tight text-[var(--tw-text-primary)]">AgileWise</span>
          </div>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>
        <div className="tw-card tw-animate-enter w-full max-w-md p-8">
          <Outlet />
        </div>
        <p className="text-[13px] text-[#66757F]">
          {/* &copy; 2026 AgileWise. All rights reserved. */}
        </p>
      </div>
    </div>
  );
}
