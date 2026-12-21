import { PricingCards } from "@/components/PricingCards";

export function Pricing() {
  return (
    <section id="pricing" className="scroll-mt-24 bg-[#F3F0E7] px-6 py-16 lg:py-24" style={{ fontFamily: "var(--font-mono-var), monospace" }}>
      <div className="mx-auto max-w-7xl">
        <div className="mb-12 text-center text-[#111]">
          <h2 className="mb-6 text-4xl font-bold tracking-tight md:text-6xl">Alege cum cauți.</h2>
          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-[#111]/70">Începe gratuit sau alege Premium pentru comparații extinse. Serviciul de negociere este în pregătire.</p>
        </div>
        <PricingCards />
      </div>
    </section>
  );
}
