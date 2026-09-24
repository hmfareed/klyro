import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Container } from './Container';

const STEPS = [
  { number: '01', title: 'Plan', text: 'Roadmaps, tasks and milestones' },
  { number: '02', title: 'Design', text: 'Figma, documents and decisions' },
  { number: '03', title: 'Develop', text: 'Repositories and development' },
  { number: '04', title: 'Review', text: 'Code reviews and collaboration' },
  { number: '05', title: 'Deploy', text: 'Previews and deployments' },
  { number: '06', title: 'Ship', text: 'Releases and production' },
];

export function WorkflowSection() {
  return (
    <section id="workflow" className="bg-[#F8FAFC]" aria-labelledby="workflow-heading">
      <Container>
        <div className="py-24 lg:py-32">
          <div className="grid items-center gap-16 lg:grid-cols-[0.75fr_1.25fr]">
            <div>
              <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#2563EB]">
                One connected workflow
              </p>
              <h2
                id="workflow-heading"
                className="mt-4 text-[40px] font-bold leading-[1.08] tracking-[-0.04em] text-[#0B1730] sm:text-[50px]"
              >
                From idea
                <br />
                to production.
              </h2>
              <p className="mt-5 max-w-[500px] text-[16px] leading-[1.7] text-[#64748B]">
                Klyro connects every stage of software delivery so your team always knows what is happening,
                why it matters, and what comes next.
              </p>
              <span className="mt-7 inline-flex items-center gap-2 text-[14px] font-semibold text-[#2563EB]">
                Explore the workflow
                <ArrowRight className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {STEPS.map((step, index) => (
                <div key={step.number} className="relative rounded-[14px] border border-[#E5EAF2] bg-white p-6">
                  <div className="text-[12px] font-bold text-[#2563EB]">{step.number}</div>
                  <h3 className="mt-6 text-[18px] font-bold text-[#0B1730]">{step.title}</h3>
                  <p className="mt-2 text-[13px] leading-[1.55] text-[#718096]">{step.text}</p>
                  {index < STEPS.length - 1 && (
                    <ArrowRight
                      className="absolute -right-5 top-1/2 z-10 hidden -translate-y-1/2 text-[#CBD5E1] lg:block w-[15px] h-[15px]"
                      aria-hidden="true"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
