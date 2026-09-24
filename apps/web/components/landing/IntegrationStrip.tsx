import React from 'react';
import { Container } from './Container';
import { INTEGRATIONS } from '@/lib/constants';

export function IntegrationStrip() {
  return (
    <section id="integrations" className="border-y border-[#EDF1F7] bg-[#F8FAFC]">
      <Container>
        <div className="py-10">
          <div className="text-center">
            <p className="text-[12px] font-semibold uppercase tracking-[0.15em] text-[#94A3B8]">
              Works with the tools your team already uses
            </p>
          </div>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-10 gap-y-5">
            {INTEGRATIONS.map((name) => (
              <div key={name} className="text-[14px] font-semibold tracking-[-0.02em] text-[#64748B]">
                {name}
              </div>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
