import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | AdPilot(e) & Partner Campaigns",
  description:
    "Privacy Policy covering AdPilot(e), Dream2Way Digital Innovation, and Meta Lead Ads campaigns including O2 Fitness Health Care.",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-[#f8fafc] px-4 py-10 text-slate-800 dark:bg-[#090d16] dark:text-slate-200">
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-10 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1456db] text-sm font-bold text-white">
              AP
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
                Privacy Policy
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                AdPilot(e) · Dream2Way Digital Innovation · Effective Date: December 29, 2026
              </p>
            </div>
          </div>
          <Link
            href="/"
            className="text-xs font-semibold text-[#1456db] hover:underline dark:text-blue-400"
          >
            AdPilot(e) Home
          </Link>
        </div>

        <div className="mt-6 space-y-6 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              1. Who We Are
            </h2>
            <p>
              This Privacy Policy applies to <strong>AdPilot(e)</strong> (operated by{" "}
              <strong>Dream2Way Digital Innovation</strong> at{" "}
              <span className="font-medium">adpilotboost.com</span>) and the Meta Lead Ads
              campaigns managed through our platform for partner businesses, including{" "}
              <strong>O2 Fitness Health Care</strong>.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              2. Information We Collect
            </h2>
            <p>
              When you submit a Meta Instant Lead Form, request a quote, or use our platform, we
              may collect only the information you voluntarily provide:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Full Name</li>
              <li>Phone Number / WhatsApp Number</li>
              <li>City or Delivery Location</li>
              <li>Email Address (when requested)</li>
              <li>
                Product inquiry responses (such as budget range, showroom demo preference, and
                purchase timeline)
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              3. How We Use Your Information
            </h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                To contact you via phone call or WhatsApp with requested product brochures, pricing
                quotes, and special offers.
              </li>
              <li>
                To schedule showroom demonstrations (such as Chennai – Manapakkam and Salem –
                Junction) or coordinate product delivery and after-sales service.
              </li>
              <li>
                To route your inquiry accurately into our Lead CRM for timely customer support.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              4. Data Sharing &amp; Protection
            </h2>
            <p>
              We do <strong>not</strong> sell, rent, or trade your personal contact details to third
              parties. Your inquiry information is shared solely with the authorized business team
              whose product or service you requested, and is protected using encrypted connections
              and access-controlled cloud storage.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              5. Data Retention &amp; Deletion Requests
            </h2>
            <p>
              We retain inquiry records only as long as necessary to fulfill your request, provide
              warranty or after-sales service, or meet legal obligations. You may request access,
              correction, or permanent deletion of your personal data at any time using the contact
              details below.
            </p>
          </section>

          <section className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              6. Contact Us
            </h2>
            <p className="text-xs sm:text-sm">
              For privacy questions or data deletion requests, contact:
            </p>
            <ul className="space-y-1 text-xs sm:text-sm">
              <li>
                <strong>Email:</strong>{" "}
                <a
                  href="mailto:dream2waydigitalinnovation@gmail.com"
                  className="font-medium text-[#1456db] hover:underline dark:text-blue-400"
                >
                  dream2waydigitalinnovation@gmail.com
                </a>
              </li>
              <li>
                <strong>O2 Fitness Health Care Inquiry / Support Phone:</strong> +91 6380907315 / +91
                9750059375
              </li>
              <li>
                <strong>Website:</strong> https://www.adpilotboost.com
              </li>
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
