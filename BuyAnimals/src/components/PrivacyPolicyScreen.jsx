import { Building2, Mail, Phone, ShieldCheck } from 'lucide-react';
import SubpageHeader from './SubpageHeader';

export default function PrivacyPolicyScreen({ onBack, onOpenTerms }) {
  return (
    <>
      <SubpageHeader
        title="Privacy Policy"
        subtitle="BuyAnimals Open-Source Marketplace"
        onBack={onBack}
        rightContent={
          <button
            type="button"
            onClick={onOpenTerms}
            className="inline-flex min-h-[40px] items-center rounded-full border border-[#D8CFBE] bg-white px-3.5 py-1.5 text-xs font-bold text-[#2D5A3D] shadow-xs transition-colors hover:border-[#2D5A3D] hover:bg-[#EAF2EC] sm:text-sm"
          >
            Terms &amp; Conditions →
          </button>
        }
      />

      <div className="mx-auto w-full max-w-[1640px] px-3 py-5 sm:px-6 sm:py-7 lg:px-8">

      {/* Policy Card */}
      <div className="rounded-3xl border border-[#E5DEC9] bg-white p-5 shadow-xs sm:p-8">
        <div className="flex items-center gap-3 border-b border-[#EFEAE0] pb-5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EAF2EC] text-[#2D5A3D]">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#1F2933] sm:text-3xl">
              Privacy Policy
            </h1>
            <p className="mt-0.5 text-xs font-semibold text-[#5F6C72] sm:text-sm">
              BuyAnimals Open-Source Marketplace • All rights reserved 1999–2027 by BuyAnimals
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#EFEAE0] bg-[#FAF7F2] p-5">
            <h2 className="text-base font-extrabold text-[#1F2933]">
              1. Open-Source &amp; Local-First Platform
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#4A555B]">
              BuyAnimals is an open-source, community-driven platform that runs directly in your web browser without user accounts or central database tracking. Any animal listings you post, uploaded photos, and selected location preferences are stored locally in your own browser&apos;s <code className="rounded bg-[#EFEAE0] px-1.5 py-0.5 text-xs font-bold">localStorage</code>.
            </p>
          </section>

          <section className="rounded-2xl border border-[#EFEAE0] bg-[#FAF7F2] p-5">
            <h2 className="text-base font-extrabold text-[#1F2933]">
              2. Location &amp; Contact Information
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#4A555B]">
              When you grant GPS permission or choose a pin on the map, coordinates are sent only to OpenStreetMap Nominatim to look up a readable area name for sorting nearby listings. Phone numbers and WhatsApp numbers entered in a listing are displayed publicly so interested buyers can contact you directly.
            </p>
          </section>

          <section className="rounded-2xl border border-[#F5D0A9] bg-[#FFF9F0] p-5 lg:col-span-2">
            <h2 className="text-base font-extrabold text-[#9A3412]">
              3. Platform Liability Disclaimer
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#7C2D12]">
              BuyAnimals is strictly an open-source listing platform. <strong>We are not responsible for buying, selling, pricing, payments, animal health, ownership verification, delivery, or any issue or dispute</strong> arising between buyers, sellers, or adopters. All transactions and communications happen directly between users at their own discretion and responsibility.
            </p>
          </section>

          <section className="rounded-2xl border border-[#EFEAE0] bg-[#FAF7F2] p-5 lg:col-span-2">
            <h2 className="text-base font-extrabold text-[#1F2933]">
              4. Contact &amp; Head Office
            </h2>
            <div className="mt-3 flex flex-wrap gap-4 text-sm font-semibold text-[#1F2933]">
              <a
                href="mailto:gamyam.app.pvtltd@gmail.com"
                className="inline-flex items-center gap-2 rounded-xl border border-[#D8CFBE] bg-white px-4 py-2.5 hover:border-[#2D5A3D] hover:text-[#2D5A3D]"
              >
                <Mail className="h-4 w-4 text-[#2D5A3D]" />
                <span>gamyam.app.pvtltd@gmail.com</span>
              </a>
              <a
                href="tel:+916305784457"
                className="inline-flex items-center gap-2 rounded-xl border border-[#D8CFBE] bg-white px-4 py-2.5 hover:border-[#2D5A3D] hover:text-[#2D5A3D]"
              >
                <Phone className="h-4 w-4 text-[#2D5A3D]" />
                <span>+91 6305784457</span>
              </a>
              <span className="inline-flex items-center gap-2 rounded-xl border border-[#D8CFBE] bg-white px-4 py-2.5">
                <Building2 className="h-4 w-4 text-[#2D5A3D]" />
                <span>Head Office: Hyderabad</span>
              </span>
            </div>
          </section>
        </div>
      </div>
      </div>
    </>
  );
}
