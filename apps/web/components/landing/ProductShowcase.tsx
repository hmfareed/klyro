import React from 'react';
import { Check } from 'lucide-react';
import { Container } from './Container';

const BARS = [35, 55, 43, 75, 62, 90, 78, 96, 72, 88, 100, 84];

const CHECKLIST = [
  'Every task has context',
  'Every project has a clear timeline',
  'Every deployment can be traced back to the work',
];

export function ProductShowcase() {
  return (
    <section className="bg-white" aria-labelledby="showcase-heading">
      <Container>
        <div className="py-24 lg:py-32">
          <div className="grid items-center gap-16 lg:grid-cols-2">
            <div className="order-2 lg:order-1">
              <div className="overflow-hidden rounded-[18px] border border-[#E5EAF2] bg-white shadow-[0_20px_60px_rgba(15,23,42,0.06)]">
                <div className="border-b border-[#EDF1F7] px-5 py-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-semibold text-[#94A3B8]">PROJECT</p>
                      <h3 className="mt-1 text-[15px] font-bold text-[#0B1730]">Klyro Platform</h3>
                    </div>
                    <span className="rounded-full bg-[#ECFDF5] px-2.5 py-1 text-[9px] font-semibold text-[#059669]">
                      On track
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-3 divide-x divide-[#EDF1F7]">
                  {[
                    ['Tasks', '128'],
                    ['Completed', '84%'],
                    ['Milestones', '7'],
                  ].map(([label, value]) => (
                    <div key={label} className="p-5">
                      <div className="text-[9px] font-medium text-[#94A3B8]">{label}</div>
                      <div className="mt-2 text-[23px] font-bold text-[#0B1730]">{value}</div>
                    </div>
                  ))}
                </div>
                <div className="border-t border-[#EDF1F7] p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-[10px] font-bold text-[#26354D]">Development activity</span>
                    <span className="text-[9px] text-[#94A3B8]">Last 7 days</span>
                  </div>
                  <div className="flex h-[110px] items-end gap-2">
                    {BARS.map((height, index) => (
                      <div key={index} className="flex-1 rounded-t-[3px] bg-[#DBEAFE]" style={{ height: `${height}%` }}>
                        <div
                          className="h-full rounded-t-[3px] bg-[#2563EB]"
                          style={{ opacity: 0.4 + index / 20 }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="order-1 lg:order-2">
              <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#2563EB]">
                Your work, connected
              </p>
              <h2
                id="showcase-heading"
                className="mt-4 text-[40px] font-bold leading-[1.08] tracking-[-0.04em] text-[#0B1730] sm:text-[50px]"
              >
                Understand the entire
                <br />
                project at a glance.
              </h2>
              <p className="mt-5 max-w-[560px] text-[16px] leading-[1.7] text-[#64748B]">
                See the relationship between your roadmap, tasks, discussions, development work, deployments,
                and releases without constantly jumping between different applications.
              </p>
              <div className="mt-7 space-y-4">
                {CHECKLIST.map((item) => (
                  <div key={item} className="flex items-center gap-3 text-[14px] font-medium text-[#26354D]">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB]">
                      <Check className="w-[13px] h-[13px]" strokeWidth={3} aria-hidden="true" />
                    </span>
                    {item}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
