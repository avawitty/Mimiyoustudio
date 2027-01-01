import React, { useEffect } from 'react';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { MimiWordmark } from './MimiWordmark';
import { LEGAL_METADATA } from '../data/openSourceLicenses';

export type LegalDocumentKind = 'privacy' | 'tos';

interface LegalSection {
  id: string;
  index: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

const PRIVACY_SECTIONS: readonly LegalSection[] = [
  {
    id: 'privacy-overview',
    index: '01',
    heading: 'Scope & Overview',
    paragraphs: [
      `This Privacy Policy explains how ${LEGAL_METADATA.serviceName} collects, stores, processes, and shares information when you visit ${LEGAL_METADATA.domain}, compose editions in the studio, save archives, or view published zines.`,
      'This document is written to reflect the current architecture of the application and serves as a practical starter policy. Have qualified legal counsel review it before broad commercial launch.',
    ],
  },
  {
    id: 'privacy-data-collected',
    index: '02',
    heading: 'Information We Collect',
    paragraphs: [
      'Depending on how you use the application—as a local guest or a signed-in creator—we may process the following categories of information:',
    ],
    bullets: [
      'Account & Identity: When you sign in with Google via Firebase Authentication, we receive your basic account profile (user ID, email address, display name, and avatar URL) as well as any custom handle or studio bio you choose to set.',
      'Creative Content & Uploads: Prompts, editorial drafts, essays, citations, images, audio snippets, and generated editions you create, import, or publish.',
      'Publication & Sharing Metadata: Visibility settings (private, unlisted share link, or public slug), attribution lineage, and titles associated with published editions.',
      'Payments & Commercial Licensing: If paid patronage plans or commercial licenses are enabled, billing and card details are collected and processed directly by Stripe. We receive only transaction identifiers, status, and tier metadata—never full card numbers.',
      'Usage & Diagnostics: Basic aggregate traffic analytics (via Vercel Analytics) and server-side error/rate-limit records needed to keep the service reliable and prevent abuse.',
    ],
  },
  {
    id: 'privacy-local-storage',
    index: '03',
    heading: 'Local Browser Storage & IndexedDB',
    paragraphs: [
      `${LEGAL_METADATA.serviceName} operates with a local-first workspace model so drafts remain responsive and recoverable even on intermittent connections. Your browser stores preferences and compact workspace records in localStorage, and larger offline archives, media blobs, sticky notes, and audio assets in IndexedDB.`,
      'Data kept solely in your browser stays on your device until you clear site storage or sign in to sync it with your account. Because browsers enforce per-origin storage quotas, clearing browser data can remove unsynced local drafts.',
    ],
  },
  {
    id: 'privacy-cloud-storage',
    index: '04',
    heading: 'Cloud Sync & Published Content',
    paragraphs: [
      'When you sign in and save or publish work, records sync to Cloud Firestore (database: memeindex) and uploaded or generated media assets are stored in cloud object storage (such as Firebase Storage or a configured CDN bucket).',
      'Private drafts are scoped to your authenticated account. Unlisted share links (/s/) carry a non-indexed token and should be shared only with intended recipients. Public editions (/z/ and /@handle stands) are intentionally accessible to visitors and search engines.',
    ],
  },
  {
    id: 'privacy-ai-processing',
    index: '05',
    heading: 'AI Features & Third-Party Processing',
    paragraphs: [
      'Optional generation, editing, and synthesis features route requests through server-side API endpoints to configured AI model providers (such as Google Gemini). Server API keys remain strictly server-side and are never exposed to the browser.',
      'Inputs you submit to an AI action—such as text prompts, references, or uploaded media selected for processing—are transmitted to the provider solely to fulfill that request. Avoid submitting sensitive personal, financial, or confidential third-party data into generative prompts unless you have reviewed the relevant provider terms.',
    ],
  },
  {
    id: 'privacy-keys-mcp',
    index: '06',
    heading: 'Optional BYOK & Account-Linking Tokens',
    paragraphs: [
      'If you supply a personal API key (BYOK) or issue an account-linking / MCP token from your Identity Vault, those credentials are used strictly to authenticate requests you authorize. You may revoke issued tokens at any time from your account settings.',
    ],
  },
  {
    id: 'privacy-sharing',
    index: '07',
    heading: 'How We Share Information',
    paragraphs: [
      'We do not sell your personal information. Information is shared only with infrastructure providers strictly required to operate the service (such as Firebase / Google Cloud, Stripe when billing is active, Vercel hosting and analytics, and configured media storage or AI providers), when you intentionally publish content publicly, or when required by applicable law.',
    ],
  },
  {
    id: 'privacy-retention-rights',
    index: '08',
    heading: 'Retention, Export & Your Choices',
    paragraphs: [
      'You can export your editions and archives as JSON, PDF, or ZIP packages from within the workspace, edit or unpublish public editions, clear local browser storage, revoke API/MCP tokens, and request account deletion from Account Access controls.',
      'Residual backup logs or legally required transaction records (for example, completed Stripe invoices) may be retained as required by tax, accounting, or security obligations.',
    ],
  },
  {
    id: 'privacy-contact',
    index: '09',
    heading: 'Changes & Contact',
    paragraphs: [
      'We may update this Privacy Policy as features evolve. Material changes will be reflected by an updated “Last Updated” date at the top of this page.',
      `For privacy questions, data export requests, or deletion inquiries, contact ${LEGAL_METADATA.contactEmail}.`,
    ],
  },
];

const TOS_SECTIONS: readonly LegalSection[] = [
  {
    id: 'tos-acceptance',
    index: '01',
    heading: 'Acceptance of Terms',
    paragraphs: [
      `By accessing or using ${LEGAL_METADATA.serviceName} (${LEGAL_METADATA.domain}), you agree to be bound by these Terms of Service and our Privacy Policy. If you do not agree, do not use the service.`,
      'This document is a practical starter template aligned with the application’s current functionality. Have qualified legal counsel review it prior to broad commercial launch.',
    ],
  },
  {
    id: 'tos-service',
    index: '02',
    heading: 'Description of the Service',
    paragraphs: [
      `${LEGAL_METADATA.serviceName} is a digital zine studio, visual archive, and editorial publishing tool enabling creators to collect references, compose structured editions, manage local and cloud archives, and share or publish finished works.`,
      'We may modify, improve, pause, or discontinue individual features from time to time while taking reasonable care to support export of your work.',
    ],
  },
  {
    id: 'tos-accounts',
    index: '03',
    heading: 'Eligibility & Accounts',
    paragraphs: [
      'You must be old enough to enter a binding agreement in your jurisdiction to create an account or make purchases. When signing in, you agree to provide accurate account information and to keep your sessions and any issued API or MCP tokens secure.',
      'You are responsible for activity conducted through your account and should notify us promptly if you suspect unauthorized access.',
    ],
  },
  {
    id: 'tos-user-content',
    index: '04',
    heading: 'Your Content & License to Host',
    paragraphs: [
      'As between you and us, you retain ownership of the original writing, uploads, layouts, and creative work you bring to the service.',
      `To operate the service—such as saving cloud backups, generating thumbnails, or serving pages you choose to publish—you grant ${LEGAL_METADATA.serviceName} a limited, non-exclusive, worldwide, royalty-free license to host, store, resize, transmit, and display your content strictly as directed by your workspace settings and visibility choices.`,
      'You represent that you hold the necessary rights or permissions for any images, text, trademarks, or third-party material you upload or publish.',
    ],
  },
  {
    id: 'tos-ai-outputs',
    index: '05',
    heading: 'AI-Assisted Outputs & Review',
    paragraphs: [
      'Certain studio tools invoke generative AI models to draft copy, propose visual treatments, or synthesize imagery. AI outputs may contain factual inaccuracies, stylistic echoes of common tropes, or unintended similarities to existing works.',
      'You are responsible for reviewing, verifying, and editing outputs before publishing or relying on them commercially, legally, or professionally. We make no guarantee regarding the uniqueness, non-infringement, or copyright registrability of AI-generated material.',
    ],
  },
  {
    id: 'tos-acceptable-use',
    index: '06',
    heading: 'Acceptable Use',
    paragraphs: ['You agree not to use the service to:'],
    bullets: [
      'Violate applicable law, infringe intellectual property, privacy, or publicity rights, or publish unlawful or non-consensual content.',
      'Upload malware, probe or bypass authentication or security boundaries, or overload server or AI endpoints through automated abuse.',
      'Impersonate another individual, brand, or publication in a deceptive manner, or misrepresent sponsored content without appropriate disclosure.',
      'Circumvent usage limits, billing checks, or key revocation controls.',
    ],
  },
  {
    id: 'tos-payments',
    index: '07',
    heading: 'Patronage, Subscriptions & Commercial Licenses',
    paragraphs: [
      'Where optional paid patronage plans or direct commercial edition licenses are offered, pricing, billing cadence, and license scope are presented before checkout and processed via Stripe. Subscriptions renew according to the selected billing interval until canceled through the billing portal.',
      'Commercial edition licenses grant only the specific non-exclusive usage scope described at checkout and do not transfer underlying ownership unless explicitly stated in a separate signed agreement.',
      'Any commercial use of outputs generated with third-party AI features remains subject to applicable law, third-party rights, and the relevant upstream provider terms (such as Google Gemini API terms). For multi-seat team or custom commercial licensing inquiries, contact corps@mimi.you.',
    ],
  },
  {
    id: 'tos-ip-oss',
    index: '08',
    heading: 'Platform IP & Open-Source Software',
    paragraphs: [
      `The ${LEGAL_METADATA.serviceName} interface, original editorial software, branding, and custom design systems are protected by copyright and related laws. Third-party open-source packages bundled or used at runtime remain licensed under their respective upstream terms.`,
      'You can inspect our verified open-source license ledger—including dual-license elections and the LGPL-3.0 notice for client-side HEIC decoding—in the License Notices tab of the Colophon.',
    ],
  },
  {
    id: 'tos-disclaimers',
    index: '09',
    heading: 'Disclaimers & Limitation of Liability',
    paragraphs: [
      'The service is provided on an “as is” and “as available” basis without warranties of any kind, whether express or implied, including merchantability, fitness for a particular purpose, uninterrupted availability, or permanent data retention.',
      `To the maximum extent permitted by law, ${LEGAL_METADATA.serviceName} and its operator shall not be liable for indirect, incidental, special, consequential, or punitive damages, or loss of data, revenue, or goodwill arising from your use of the service. Keep independent local backups of irreplaceable work.`,
    ],
  },
  {
    id: 'tos-termination-law',
    index: '10',
    heading: 'Termination, Governing Law & Contact',
    paragraphs: [
      'You may stop using the service at any time. We may suspend or terminate accounts that materially breach these Terms or pose a security or legal risk to the platform.',
      `These Terms are governed by the laws of ${LEGAL_METADATA.jurisdiction}, without regard to conflict-of-law principles, except where mandatory consumer or privacy laws in your country of residence apply.`,
      `Questions about these Terms or intellectual property notices may be sent to ${LEGAL_METADATA.contactEmail}.`,
    ],
  },
];

interface LegalDocumentViewProps {
  document: LegalDocumentKind;
  onNavigate: (path: string) => void;
}

export const LegalDocumentView: React.FC<LegalDocumentViewProps> = ({
  document: docKind,
  onNavigate,
}) => {
  const isPrivacy = docKind === 'privacy';
  const title = isPrivacy ? 'Privacy Policy' : 'Terms of Service';
  const kicker = isPrivacy ? 'Data Stewardship · Privacy' : 'Platform Agreement · Terms';
  const subtitle = isPrivacy
    ? 'How local storage, cloud sync, AI endpoints, and optional billing handle your information.'
    : 'Terms governing access to the studio, ownership of your editions, and responsible use.';
  const sections = isPrivacy ? PRIVACY_SECTIONS : TOS_SECTIONS;

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.document.title = `Mimi::you · ${title}`;
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [title]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  const scrollToSection = (id: string) => {
    const el = window.document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div
      data-testid={`legal-page-${docKind}`}
      className="min-h-screen bg-nous-base text-nous-text flex flex-col"
    >
      {/* Clean Three-Zone Top Bar */}
      <header className="border-b border-nous-border/70 bg-nous-base/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 md:px-10 h-16 flex items-center justify-between gap-6">
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/')}
            className="flex items-center shrink-0 hover:opacity-80 transition-opacity"
            aria-label="Mimi.you Home"
          >
            <MimiWordmark height={20} title="Mimi::you" className="text-nous-text" />
          </a>

          <nav
            aria-label="Legal navigation"
            className="flex items-center gap-4 sm:gap-6 text-xs font-sans overflow-x-auto"
          >
            <a
              href="/privacy"
              onClick={(e) => handleNavClick(e, '/privacy')}
              aria-current={isPrivacy ? 'page' : undefined}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                isPrivacy
                  ? 'text-nous-text font-semibold underline underline-offset-4'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              Privacy
            </a>
            <a
              href="/tos"
              onClick={(e) => handleNavClick(e, '/tos')}
              aria-current={!isPrivacy ? 'page' : undefined}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                !isPrivacy
                  ? 'text-nous-text font-semibold underline underline-offset-4'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              Terms
            </a>
            <a
              href="/colophon?tab=licenses"
              onClick={(e) => handleNavClick(e, '/colophon?tab=licenses')}
              className="whitespace-nowrap shrink-0 text-nous-subtle hover:text-nous-text transition-colors"
            >
              Licenses
            </a>
          </nav>

          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/')}
            className="min-h-[38px] px-3.5 py-2 rounded-xl border border-nous-border/80 hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft size={13} aria-hidden="true" />
            <span className="hidden sm:inline">Back to Studio</span>
            <span className="sm:hidden">Back</span>
          </a>
        </div>
      </header>

      {/* Editorial Reading Plate */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-12">
        <article className="paper-card rounded-3xl border border-nous-border/80 shadow-xs p-6 sm:p-11 lg:p-14">
          {/* Masthead */}
          <header className="pb-8 border-b border-nous-border/70 space-y-4">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] uppercase tracking-[0.18em] text-nous-subtle">
              <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">{kicker}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Updated {LEGAL_METADATA.lastUpdated}</span>
            </div>
            <h1
              style={{ textWrap: 'balance' }}
              className="font-serif italic font-normal text-4xl sm:text-5xl text-nous-text leading-[1.08]"
            >
              {title}
            </h1>
            <p className="font-serif italic text-lg sm:text-xl text-nous-subtle leading-relaxed max-w-2xl">
              {subtitle}
            </p>
          </header>

          {/* Two-Column Editorial Split: Reading Column + Quiet Index Rail */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 pt-8 sm:pt-10">
            <div className="lg:col-span-8 space-y-9 max-w-[65ch]">
              {/* Starter Template Notice */}
              <div className="rounded-2xl border border-nous-border/70 bg-nous-base/60 p-4 sm:p-5 text-xs font-sans text-nous-subtle leading-relaxed">
                <strong className="text-nous-text font-medium">Review notice:</strong> This starter
                policy matches {LEGAL_METADATA.serviceName}’s current technical stack. Before broad
                commercial launch, have legal counsel review the final wording for your operations
                and applicable regions. Contact:{' '}
                <a
                  href={`mailto:${LEGAL_METADATA.contactEmail}`}
                  className="text-nous-text underline underline-offset-4 hover:text-[#0D7A53] dark:hover:text-emerald-400 transition-colors"
                >
                  {LEGAL_METADATA.contactEmail}
                </a>
                .
              </div>

              {sections.map((section) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="space-y-3.5 pb-8 border-b border-nous-border/50 last:border-b-0 last:pb-0 scroll-mt-24"
                >
                  <div className="space-y-1">
                    <span className="font-mono text-[10.5px] tabular-nums tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400">
                      {section.index}.
                    </span>
                    <h2 className="font-serif italic text-2xl sm:text-[26px] text-nous-text leading-snug">
                      {section.heading}
                    </h2>
                  </div>

                  {section.paragraphs.map((paragraph, idx) => (
                    <p
                      key={idx}
                      className="font-sans text-[15px] leading-[1.75] text-nous-text/90"
                    >
                      {paragraph}
                    </p>
                  ))}

                  {(section.id === 'privacy-contact' || section.id === 'tos-termination-law') && (
                    <p className="font-sans text-sm">
                      <a
                        href={`mailto:${LEGAL_METADATA.contactEmail}`}
                        className="font-medium text-[#0D7A53] dark:text-emerald-400 hover:underline underline-offset-4"
                      >
                        {LEGAL_METADATA.contactEmail}
                      </a>
                    </p>
                  )}

                  {section.bullets && (
                    <ul className="space-y-2.5 pt-1 font-sans text-[14.5px] leading-[1.7] text-nous-text/85">
                      {section.bullets.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-3">
                          <span
                            className="font-mono text-[10px] tabular-nums text-nous-subtle mt-1.5 shrink-0"
                            aria-hidden="true"
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {!isPrivacy && section.id === 'tos-ip-oss' && (
                    <div className="pt-1">
                      <a
                        href="/colophon?tab=licenses"
                        onClick={(e) => handleNavClick(e, '/colophon?tab=licenses')}
                        className="inline-flex items-center gap-1.5 font-sans text-sm font-medium text-[#0D7A53] dark:text-emerald-400 hover:underline underline-offset-4"
                      >
                        <span>View Open-Source License Notices in Colophon</span>
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </section>
              ))}
            </div>

            {/* Quiet Margin Index */}
            <aside
              aria-label="Document sections"
              className="lg:col-span-4 lg:border-l lg:border-nous-border/60 lg:pl-8 pt-6 lg:pt-1 border-t lg:border-t-0 border-nous-border/60 space-y-6"
            >
              <div className="lg:sticky lg:top-24 space-y-6">
                <div className="space-y-3">
                  <h2 className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                    Contents
                  </h2>
                  <ol className="space-y-2 text-xs font-sans">
                    {sections.map((section) => (
                      <li key={section.id}>
                        <button
                          type="button"
                          onClick={() => scrollToSection(section.id)}
                          className="text-left text-nous-subtle hover:text-nous-text transition-colors inline-flex items-baseline gap-2 cursor-pointer leading-snug"
                        >
                          <span className="font-mono text-[10px] tabular-nums opacity-75">
                            {section.index}
                          </span>
                          <span>{section.heading}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="pt-5 border-t border-nous-border/60 space-y-2.5 text-xs font-sans">
                  <h2 className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                    Related Records
                  </h2>
                  <div className="flex flex-col items-start gap-2">
                    <a
                      href={isPrivacy ? '/tos' : '/privacy'}
                      onClick={(e) => handleNavClick(e, isPrivacy ? '/tos' : '/privacy')}
                      className="text-nous-text hover:text-[#0D7A53] dark:hover:text-emerald-400 underline underline-offset-4 transition-colors"
                    >
                      {isPrivacy ? 'Terms of Service' : 'Privacy Policy'}
                    </a>
                    <a
                      href="/colophon?tab=licenses"
                      onClick={(e) => handleNavClick(e, '/colophon?tab=licenses')}
                      className="text-nous-text hover:text-[#0D7A53] dark:hover:text-emerald-400 underline underline-offset-4 transition-colors"
                    >
                      Open-Source License Notices
                    </a>
                    <a
                      href="/colophon"
                      onClick={(e) => handleNavClick(e, '/colophon')}
                      className="text-nous-text hover:text-[#0D7A53] dark:hover:text-emerald-400 underline underline-offset-4 transition-colors"
                    >
                      Colophon &amp; Reader’s Guide
                    </a>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </article>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-nous-border/60 text-nous-subtle">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 md:px-10 py-6 flex flex-wrap items-center justify-between gap-4 font-mono text-[10.5px] uppercase tracking-[0.14em]">
          <span>{LEGAL_METADATA.serviceName} · Editorial Legal Notices</span>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="/privacy"
              onClick={(e) => handleNavClick(e, '/privacy')}
              className="hover:text-nous-text hover:underline underline-offset-4"
            >
              Privacy
            </a>
            <a
              href="/tos"
              onClick={(e) => handleNavClick(e, '/tos')}
              className="hover:text-nous-text hover:underline underline-offset-4"
            >
              Terms
            </a>
            <a
              href="/colophon?tab=licenses"
              onClick={(e) => handleNavClick(e, '/colophon?tab=licenses')}
              className="hover:text-nous-text hover:underline underline-offset-4"
            >
              Licenses
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
