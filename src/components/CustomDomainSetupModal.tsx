import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  RefreshCw,
  Rss,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { TailorCalibrationInput, UserProfile, ZineMetadata } from '../types';
import {
  buildStandRssUrls,
  DEFAULT_CUSTOM_DOMAIN_CNAME_TARGET,
  formatIssnSerial,
  generateDnsRecordsForDomain,
  isCustomDomainVerified,
  normalizeStandDomain,
  validateStandDomain,
  type CustomDomainStatus,
  type UserStandConfig,
} from '../utils/standConfig';
import {
  saveUserStandConfig,
  verifyStandCustomDomainDns,
  type DnsVerificationResponse,
} from '../services/standService';

interface CustomDomainSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  standConfig: UserStandConfig;
  profile?: UserProfile | null;
  calibration?: TailorCalibrationInput | null;
  editions?: ZineMetadata[];
  onStandConfigSaved: (updated: UserStandConfig) => void;
}

type ProviderKey = 'cloudflare' | 'namecheap' | 'godaddy' | 'vercel';

interface ProviderGuide {
  id: ProviderKey;
  name: string;
  badge: string;
  callout?: string;
  steps: string[];
}

const STATUS_META: Record<
  CustomDomainStatus,
  { label: string; sublabel: string; toneClass: string }
> = {
  unconfigured: {
    label: 'Not Connected',
    sublabel: 'Enter a domain you own to generate tailored DNS records.',
    toneClass: 'border-[#DDD6C8] bg-[#F1ECE2] text-[#5E5A52]',
  },
  pending_dns: {
    label: 'Pending DNS Propagation',
    sublabel: 'We have not detected both required records yet. DNS changes usually settle within 5–30 minutes.',
    toneClass: 'border-[#D5B56E] bg-[#FBF4E2] text-[#7A5410]',
  },
  verified_ssl_provisioning: {
    label: 'Verified — Provisioning SSL',
    sublabel: 'Ownership and routing records are confirmed. Google Cloud Run is issuing your managed TLS certificate.',
    toneClass: 'border-[#7AA6C2] bg-[#EDF5FA] text-[#1E4F6E]',
  },
  active_https: {
    label: 'Active (HTTPS Secured)',
    sublabel: 'Your Stand, Open Graph cards, and RSS feed are live over HTTPS on your custom domain.',
    toneClass: 'border-[#5BA586] bg-[#E8F5EF] text-[#0D5B3E]',
  },
};

export const CustomDomainSetupModal: React.FC<CustomDomainSetupModalProps> = ({
  isOpen,
  onClose,
  standConfig,
  profile,
  calibration,
  editions,
  onStandConfigSaved,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [domainInput, setDomainInput] = useState<string>(standConfig.customDomain.domain || '');
  const [expandedProvider, setExpandedProvider] = useState<ProviderKey | null>('cloudflare');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verificationResult, setVerificationResult] = useState<DnsVerificationResponse | null>(null);
  const [workingConfig, setWorkingConfig] = useState<UserStandConfig>(standConfig);

  useEffect(() => {
    if (!isOpen) return;
    setWorkingConfig(standConfig);
    setDomainInput(standConfig.customDomain.domain || '');
    setVerifyError(null);
    setVerificationResult(null);
    if (standConfig.customDomain.domain) {
      setStep(isCustomDomainVerified(standConfig.customDomain) ? 3 : 2);
    } else {
      setStep(1);
    }
  }, [isOpen, standConfig]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const validation = useMemo(() => validateStandDomain(domainInput), [domainInput]);

  const generatedRecords = useMemo(() => {
    const targetDomain = validation.valid
      ? validation.normalized
      : workingConfig.customDomain.domain || 'zine.yourname.com';
    return generateDnsRecordsForDomain(
      targetDomain,
      workingConfig.ownerId || 'anon',
      workingConfig.customDomain.cnameTarget || DEFAULT_CUSTOM_DOMAIN_CNAME_TARGET
    );
  }, [validation, workingConfig.ownerId, workingConfig.customDomain.domain, workingConfig.customDomain.cnameTarget]);

  const providerGuides: ProviderGuide[] = useMemo(
    () => [
      {
        id: 'cloudflare',
        name: 'Cloudflare',
        badge: 'Set DNS Only (Grey Cloud)',
        callout:
          'IMPORTANT: Set the CNAME Proxy status to "DNS Only" (Grey Cloud) during initial SSL provisioning so Google Cloud Run can complete the TLS handshake.',
        steps: [
          'Open your domain in Cloudflare and select DNS → Records.',
          `Click Add record → Type: CNAME, Name: ${generatedRecords.cname.host}, Target: ${generatedRecords.cname.target}, Proxy status: DNS Only (Grey Cloud).`,
          `Click Add record → Type: TXT, Name: ${generatedRecords.txt.host}, Content: ${generatedRecords.txt.value}, TTL: Auto.`,
          'Save both records, wait 1–3 minutes, then run Verify DNS Records in Step 3.',
        ],
      },
      {
        id: 'namecheap',
        name: 'Namecheap',
        badge: 'Advanced DNS',
        steps: [
          'Go to Domain List → Manage → Advanced DNS.',
          `Under Host Records, add a CNAME Record with Host "${generatedRecords.cname.host}" and Value "${generatedRecords.cname.target}".`,
          `Add a TXT Record with Host "${generatedRecords.txt.host}" and Value "${generatedRecords.txt.value}".`,
          'Set TTL to Automatic (or 5 min) and click the green checkmark to save.',
        ],
      },
      {
        id: 'godaddy',
        name: 'GoDaddy',
        badge: 'DNS Management',
        steps: [
          'Open My Products → select your domain → DNS → Manage Zones.',
          `Add a CNAME record with Name "${generatedRecords.cname.host}" pointing to "${generatedRecords.cname.target}".`,
          `Add a TXT record with Name "${generatedRecords.txt.host}" and Value "${generatedRecords.txt.value}".`,
          'Remove any conflicting A or parking CNAME record on the same host name, then save.',
        ],
      },
      {
        id: 'vercel',
        name: 'Vercel DNS',
        badge: 'Project / Team Domains',
        steps: [
          'Open Vercel Dashboard → Domains → select your root domain.',
          `Add a CNAME record: Name "${generatedRecords.cname.host}", Value "${generatedRecords.cname.target}".`,
          `Add a TXT record: Name "${generatedRecords.txt.host}", Value "${generatedRecords.txt.value}".`,
          'Vercel DNS typically propagates within 60 seconds; return here and click Verify DNS Records.',
        ],
      },
    ],
    [generatedRecords]
  );

  if (!isOpen) return null;

  const activeOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://www.mimi.you';
  const rssUrls = buildStandRssUrls(workingConfig, activeOrigin);
  const currentStatus: CustomDomainStatus = workingConfig.customDomain.status || 'unconfigured';
  const statusMeta = STATUS_META[currentStatus];

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const persistPendingDomainAndAdvance = async () => {
    if (!validation.valid) return;
    setIsSaving(true);
    setVerifyError(null);
    const previousDomain = standConfig.customDomain.domain;
    const isSameDomain =
      normalizeStandDomain(previousDomain) === validation.normalized;
    const nextConfig: UserStandConfig = {
      ...workingConfig,
      customDomain: {
        domain: validation.normalized,
        status: isSameDomain && workingConfig.customDomain.status !== 'unconfigured'
          ? workingConfig.customDomain.status
          : 'pending_dns',
        cnameHost: generatedRecords.cname.host,
        cnameTarget: generatedRecords.cname.target,
        txtHost: generatedRecords.txt.host,
        txtValue: generatedRecords.txt.value,
        verifiedAt: isSameDomain ? workingConfig.customDomain.verifiedAt || null : null,
        lastCheckedAt: isSameDomain ? workingConfig.customDomain.lastCheckedAt || null : null,
        lastCheckDetail: isSameDomain ? workingConfig.customDomain.lastCheckDetail || null : null,
      },
    };
    try {
      const saved = await saveUserStandConfig(nextConfig, {
        profile,
        calibration,
        previousDomain,
        editions,
      });
      setWorkingConfig(saved);
      onStandConfigSaved(saved);
      setStep(2);
    } finally {
      setIsSaving(false);
    }
  };

  const handleVerifyDns = async () => {
    const targetDomain = validation.valid
      ? validation.normalized
      : normalizeStandDomain(workingConfig.customDomain.domain);
    if (!targetDomain) {
      setVerifyError('Enter a valid custom domain in Step 1 before verifying.');
      return;
    }

    setIsVerifying(true);
    setVerifyError(null);
    try {
      const result = await verifyStandCustomDomainDns({
        domain: targetDomain,
        uid: workingConfig.ownerId || 'anon',
        handle: workingConfig.handle,
        expectedTxtValue: generatedRecords.txt.value,
        expectedCnameTarget: generatedRecords.cname.target,
      });
      setVerificationResult(result);

      const nextConfig: UserStandConfig = {
        ...workingConfig,
        customDomain: {
          domain: result.domain,
          status: result.status,
          cnameHost: generatedRecords.cname.host,
          cnameTarget: generatedRecords.cname.target,
          txtHost: generatedRecords.txt.host,
          txtValue: generatedRecords.txt.value,
          verifiedAt:
            result.status === 'verified_ssl_provisioning' || result.status === 'active_https'
              ? workingConfig.customDomain.verifiedAt || result.checkedAt
              : null,
          lastCheckedAt: result.checkedAt,
          lastCheckDetail: result.detail,
        },
      };

      const saved = await saveUserStandConfig(nextConfig, {
        profile,
        calibration,
        previousDomain: standConfig.customDomain.domain,
        editions,
      });
      setWorkingConfig(saved);
      onStandConfigSaved(saved);
    } catch (err) {
      setVerifyError(
        err instanceof Error ? err.message : 'Unable to complete live DNS lookup.'
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleDisconnectDomain = async () => {
    setIsSaving(true);
    setVerifyError(null);
    const previousDomain = workingConfig.customDomain.domain;
    const cleared: UserStandConfig = {
      ...workingConfig,
      customDomain: {
        domain: '',
        status: 'unconfigured',
        cnameHost: '',
        cnameTarget: DEFAULT_CUSTOM_DOMAIN_CNAME_TARGET,
        txtHost: '_mimi-verify',
        txtValue: '',
        verifiedAt: null,
        lastCheckedAt: null,
        lastCheckDetail: null,
      },
    };
    try {
      const saved = await saveUserStandConfig(cleared, {
        profile,
        calibration,
        previousDomain,
        editions,
      });
      setWorkingConfig(saved);
      setDomainInput('');
      setVerificationResult(null);
      onStandConfigSaved(saved);
      setStep(1);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#141311]/75 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-domain-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-md border border-[#CFC7B8] bg-[#F7F4ED] text-[#171614] shadow-2xl"
        style={{ fontFamily: '"Inter", system-ui, sans-serif' }}
      >
        {/* Editorial Print-House Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#DDD6C8] bg-[#F2EDE3] px-6 py-5">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#5E5A52]">
              <Globe className="h-3.5 w-3.5 text-[#0D7A53]" />
              <span>{formatIssnSerial(workingConfig.handle)}</span>
              <span>·</span>
              <span>Custom Domain Routing</span>
            </div>
            <h2
              id="custom-domain-modal-title"
              className="mt-1 text-2xl font-normal leading-tight text-[#171614] sm:text-3xl"
              style={{ fontFamily: '"Cormorant Garamond", "IM Fell English", Georgia, serif' }}
            >
              Route Your Own Domain to Your Stand
            </h2>
            <p className="mt-1 text-xs text-[#5E5A52]">
              Point any domain or subdomain you already own to your Mimi Zine publication, Open Graph cards, and RSS feed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close custom domain setup"
            className="rounded-md border border-[#D4CCB9] bg-[#F7F4ED] p-1.5 text-[#5E5A52] transition-colors hover:border-[#171614] hover:text-[#171614]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Hairline 3-Step Ledger Bar */}
        <div className="grid grid-cols-3 border-b border-[#DDD6C8] bg-[#F7F4ED]">
          {(
            [
              { num: 1 as const, label: '01 · Domain Input' },
              { num: 2 as const, label: '02 · DNS Records' },
              { num: 3 as const, label: '03 · Verify & Status' },
            ] as const
          ).map((item) => {
            const isCurrent = step === item.num;
            const isDone = step > item.num;
            const canClick =
              item.num === 1 ||
              validation.valid ||
              Boolean(workingConfig.customDomain.domain);
            return (
              <button
                key={item.num}
                type="button"
                disabled={!canClick}
                onClick={() => canClick && setStep(item.num)}
                className={`flex items-center justify-center gap-2 border-b-2 px-3 py-2.5 font-mono text-[10px] uppercase tracking-[0.16em] transition-colors ${
                  isCurrent
                    ? 'border-[#0D7A53] bg-[#F2EDE3]/70 font-semibold text-[#171614]'
                    : isDone
                    ? 'border-transparent text-[#0D7A53] hover:bg-[#F2EDE3]/40'
                    : 'border-transparent text-[#7C766C] disabled:opacity-50'
                }`}
              >
                {isDone && <Check className="h-3 w-3" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Modal Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* STEP 1 — DOMAIN INPUT */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label
                  htmlFor="mimi-custom-domain-input"
                  className="block font-mono text-[10px] uppercase tracking-[0.2em] text-[#5E5A52]"
                >
                  Custom Domain or Subdomain
                </label>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-[#7C766C]">
                      https://
                    </span>
                    <input
                      id="mimi-custom-domain-input"
                      type="text"
                      value={domainInput}
                      onChange={(e) => setDomainInput(e.target.value)}
                      placeholder="zine.yourname.com or yourname.com"
                      spellCheck={false}
                      autoComplete="off"
                      className="w-full rounded-md border border-[#CFC7B8] bg-white py-2.5 pl-[68px] pr-3 font-mono text-sm text-[#171614] outline-none transition-colors focus:border-[#0D7A53]"
                    />
                  </div>
                </div>

                {/* Live Validation Feedback */}
                {domainInput.trim().length > 0 && (
                  <div className="mt-2 flex items-start gap-2 text-xs">
                    {validation.valid ? (
                      <>
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D7A53]" />
                        <span className="text-[#0D5B3E]">
                          Valid {validation.isApex ? 'apex domain' : 'subdomain'}:{' '}
                          <strong className="font-mono">{validation.normalized}</strong>. Ready to generate CNAME &amp; TXT records.
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9B2C2C]" />
                        <span className="text-[#9B2C2C]">{validation.error}</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Resulting Canonical Endpoints Preview */}
              <div className="rounded-md border border-[#DDD6C8] bg-[#F2EDE3]/70 p-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#5E5A52]">
                  Canonical Publication Routes After Verification
                </div>
                <dl className="mt-3 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3DDD1] pb-2">
                    <dt className="font-mono text-[11px] text-[#5E5A52]">Public Stand Root</dt>
                    <dd className="font-mono text-[11px] font-medium text-[#171614]">
                      https://{validation.valid ? validation.normalized : 'zine.yourname.com'}
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3DDD1] pb-2">
                    <dt className="font-mono text-[11px] text-[#5E5A52]">Auto-Generated RSS Feed</dt>
                    <dd className="font-mono text-[11px] font-medium text-[#0D7A53]">
                      https://{validation.valid ? validation.normalized : 'zine.yourname.com'}/feed.xml
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <dt className="font-mono text-[11px] text-[#5E5A52]">JSON Feed 1.1</dt>
                    <dd className="font-mono text-[11px] font-medium text-[#171614]">
                      https://{validation.valid ? validation.normalized : 'zine.yourname.com'}/feed.json
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-md border border-[#DDD6C8] bg-white/70 p-3.5 text-xs leading-relaxed text-[#5E5A52]">
                <strong className="font-medium text-[#171614]">Subdomain tip:</strong> Using a subdomain like{' '}
                <span className="font-mono text-[#171614]">zine.yourname.com</span> or{' '}
                <span className="font-mono text-[#171614]">press.yourname.com</span> lets you keep your main portfolio intact while mapping your zine shelf directly via a single CNAME record.
              </div>
            </div>
          )}

          {/* STEP 2 — DYNAMIC DNS RECORDS GENERATOR */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#5E5A52]">
                    Tailored DNS Records for
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-[#171614]">
                    {generatedRecords.domain}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="rounded-md border border-[#CFC7B8] bg-white px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#5E5A52] hover:border-[#171614] hover:text-[#171614]"
                >
                  Change Domain
                </button>
              </div>

              {/* Record 1: CNAME */}
              <div className="rounded-md border border-[#CFC7B8] bg-white">
                <div className="flex items-center justify-between border-b border-[#E6E0D5] bg-[#F2EDE3] px-4 py-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#171614]">
                    Record 1 · CNAME (Cloud Run Traffic Routing)
                  </span>
                  <span className="rounded-md border border-[#CFC7B8] bg-[#F7F4ED] px-2 py-0.5 font-mono text-[10px] text-[#0D7A53]">
                    CNAME
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#7C766C]">
                      Host / Name
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 rounded-md border border-[#E2DCD0] bg-[#FAF8F4] px-2.5 py-2">
                      <code className="truncate font-mono text-xs text-[#171614]">
                        {generatedRecords.cname.host}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopy('cname-host', generatedRecords.cname.host)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#CFC7B8] bg-white px-2 py-1 font-mono text-[10px] text-[#171614] hover:border-[#0D7A53]"
                      >
                        {copiedField === 'cname-host' ? (
                          <Check className="h-3 w-3 text-[#0D7A53]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedField === 'cname-host' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#7C766C]">
                      Target / Value
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 rounded-md border border-[#E2DCD0] bg-[#FAF8F4] px-2.5 py-2">
                      <code className="truncate font-mono text-xs text-[#171614]">
                        {generatedRecords.cname.target}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopy('cname-target', generatedRecords.cname.target)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#CFC7B8] bg-white px-2 py-1 font-mono text-[10px] text-[#171614] hover:border-[#0D7A53]"
                      >
                        {copiedField === 'cname-target' ? (
                          <Check className="h-3 w-3 text-[#0D7A53]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedField === 'cname-target' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                </div>
                <p className="border-t border-[#EFEAE0] px-4 py-2 text-[11px] text-[#5E5A52]">
                  {generatedRecords.cname.note}
                </p>
              </div>

              {/* Record 2: TXT */}
              <div className="rounded-md border border-[#CFC7B8] bg-white">
                <div className="flex items-center justify-between border-b border-[#E6E0D5] bg-[#F2EDE3] px-4 py-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#171614]">
                    Record 2 · TXT (Ownership Verification)
                  </span>
                  <span className="rounded-md border border-[#CFC7B8] bg-[#F7F4ED] px-2 py-0.5 font-mono text-[10px] text-[#171614]">
                    TXT
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#7C766C]">
                      Host / Name
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 rounded-md border border-[#E2DCD0] bg-[#FAF8F4] px-2.5 py-2">
                      <code className="truncate font-mono text-xs text-[#171614]">
                        {generatedRecords.txt.host}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopy('txt-host', generatedRecords.txt.host)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#CFC7B8] bg-white px-2 py-1 font-mono text-[10px] text-[#171614] hover:border-[#0D7A53]"
                      >
                        {copiedField === 'txt-host' ? (
                          <Check className="h-3 w-3 text-[#0D7A53]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedField === 'txt-host' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#7C766C]">
                      Value
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 rounded-md border border-[#E2DCD0] bg-[#FAF8F4] px-2.5 py-2">
                      <code className="truncate font-mono text-xs text-[#171614]">
                        {generatedRecords.txt.value}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopy('txt-value', generatedRecords.txt.value)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#CFC7B8] bg-white px-2 py-1 font-mono text-[10px] text-[#171614] hover:border-[#0D7A53]"
                      >
                        {copiedField === 'txt-value' ? (
                          <Check className="h-3 w-3 text-[#0D7A53]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedField === 'txt-value' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                </div>
                <p className="border-t border-[#EFEAE0] px-4 py-2 text-[11px] text-[#5E5A52]">
                  {generatedRecords.txt.note}
                </p>
              </div>

              {/* Collapsible Provider-Specific Quick Tips */}
              <div className="space-y-2">
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#5E5A52]">
                  Registrar &amp; DNS Provider Guides
                </div>
                <div className="divide-y divide-[#DDD6C8] overflow-hidden rounded-md border border-[#DDD6C8] bg-white">
                  {providerGuides.map((guide) => {
                    const isExpanded = expandedProvider === guide.id;
                    return (
                      <div key={guide.id}>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedProvider((prev) => (prev === guide.id ? null : guide.id))
                          }
                          className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-[#FAF8F4]"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="text-sm font-medium text-[#171614]">{guide.name}</span>
                            <span className="rounded-md border border-[#E2DCD0] bg-[#F7F4ED] px-2 py-0.5 font-mono text-[10px] text-[#5E5A52]">
                              {guide.badge}
                            </span>
                          </div>
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4 text-[#5E5A52]" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-[#5E5A52]" />
                          )}
                        </button>
                        {isExpanded && (
                          <div className="space-y-2.5 border-t border-[#EFEAE0] bg-[#FAF8F4] px-4 py-3 text-xs text-[#3F3C36]">
                            {guide.callout && (
                              <div className="rounded-md border border-[#D5B56E] bg-[#FBF4E2] px-3 py-2 text-[11px] font-medium text-[#7A5410]">
                                {guide.callout}
                              </div>
                            )}
                            <ol className="list-decimal space-y-1.5 pl-4">
                              {guide.steps.map((s, idx) => (
                                <li key={idx} className="leading-relaxed">
                                  {s}
                                </li>
                              ))}
                            </ol>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3 — LIVE VERIFICATION & STATUS */}
          {step === 3 && (
            <div className="space-y-5">
              {/* Current Status Ledger Card */}
              <div className={`rounded-md border p-4 ${statusMeta.toneClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em]">
                      {statusMeta.label}
                    </span>
                  </div>
                  {workingConfig.customDomain.domain && (
                    <span className="font-mono text-xs underline decoration-dotted underline-offset-4">
                      {workingConfig.customDomain.domain}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed opacity-90">
                  {workingConfig.customDomain.lastCheckDetail || statusMeta.sublabel}
                </p>
              </div>

              {/* Verification Action Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#DDD6C8] bg-white p-4">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#5E5A52]">
                    Live DNS Lookup
                  </div>
                  <p className="mt-0.5 text-xs text-[#3F3C36]">
                    Queries live TXT and CNAME records via DNS &amp; DNS-over-HTTPS and saves your verified domain to your Stand profile.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleVerifyDns}
                  disabled={isVerifying}
                  className="inline-flex items-center gap-2 rounded-md border border-[#0D7A53] bg-[#0D7A53] px-4 py-2 font-mono text-xs uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#0A6343] disabled:opacity-60"
                >
                  {isVerifying ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  <span>{isVerifying ? 'Checking DNS…' : 'Verify DNS Records'}</span>
                </button>
              </div>

              {verifyError && (
                <div className="flex items-start gap-2 rounded-md border border-[#E2A9A9] bg-[#FDF2F2] px-3.5 py-2.5 text-xs text-[#9B2C2C]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{verifyError}</span>
                </div>
              )}

              {/* Diagnostic Breakdown from Last Lookup */}
              {verificationResult && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-md border border-[#DDD6C8] bg-white p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5E5A52]">
                        TXT Verification
                      </span>
                      <span
                        className={`font-mono text-[10px] font-semibold uppercase ${
                          verificationResult.txtVerified ? 'text-[#0D7A53]' : 'text-[#8A5A12]'
                        }`}
                      >
                        {verificationResult.txtVerified ? 'Matched' : 'Not Detected'}
                      </span>
                    </div>
                    <div className="mt-2 font-mono text-[11px] text-[#3F3C36]">
                      Expected: <span className="break-all">{verificationResult.expectedTxtValue}</span>
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-[#7C766C]">
                      Found:{' '}
                      {verificationResult.foundTxtRecords.length > 0
                        ? verificationResult.foundTxtRecords.join(', ')
                        : 'No TXT records yet'}
                    </div>
                  </div>

                  <div className="rounded-md border border-[#DDD6C8] bg-white p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5E5A52]">
                        CNAME Routing
                      </span>
                      <span
                        className={`font-mono text-[10px] font-semibold uppercase ${
                          verificationResult.cnameVerified ? 'text-[#0D7A53]' : 'text-[#8A5A12]'
                        }`}
                      >
                        {verificationResult.cnameVerified ? 'Matched' : 'Not Detected'}
                      </span>
                    </div>
                    <div className="mt-2 font-mono text-[11px] text-[#3F3C36]">
                      Expected: <span className="break-all">{verificationResult.expectedCnameTarget}</span>
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-[#7C766C]">
                      Found:{' '}
                      {verificationResult.foundCnameRecords.length > 0
                        ? verificationResult.foundCnameRecords.join(', ')
                        : 'No CNAME target yet'}
                    </div>
                  </div>
                </div>
              )}

              {/* RSS Feed Copy Strip */}
              <div className="rounded-md border border-[#DDD6C8] bg-[#F2EDE3]/80 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#5E5A52]">
                    <Rss className="h-3.5 w-3.5 text-[#0D7A53]" />
                    <span>
                      {rssUrls.isCustomDomain
                        ? 'Custom Domain RSS Feed (Active)'
                        : 'Stand RSS Feed URL'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('rss-feed-url', rssUrls.rssXmlUrl)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#CFC7B8] bg-white px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#171614] hover:border-[#0D7A53]"
                  >
                    {copiedField === 'rss-feed-url' ? (
                      <Check className="h-3 w-3 text-[#0D7A53]" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>
                      {copiedField === 'rss-feed-url' ? 'Copied RSS URL' : 'Copy RSS Feed URL'}
                    </span>
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 rounded-md border border-[#DDD6C8] bg-white px-3 py-2 font-mono text-xs text-[#171614]">
                  <span className="truncate">{rssUrls.rssXmlUrl}</span>
                  <a
                    href={rssUrls.rssXmlUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 text-[#0D7A53] hover:underline"
                    title="Open RSS XML feed"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
                {!rssUrls.isCustomDomain && workingConfig.customDomain.domain && (
                  <p className="mt-1.5 text-[11px] text-[#5E5A52]">
                    Once DNS verification succeeds, this automatically switches to{' '}
                    <span className="font-mono text-[#171614]">
                      https://{workingConfig.customDomain.domain}/feed.xml
                    </span>
                    .
                  </p>
                )}
              </div>

              {workingConfig.customDomain.domain && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleDisconnectDomain}
                    disabled={isSaving}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#DFC2C2] bg-white px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E2F2F] hover:bg-[#FDF2F2]"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Disconnect Custom Domain</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between border-t border-[#DDD6C8] bg-[#F2EDE3] px-6 py-3.5">
          <div>
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#CFC7B8] bg-white px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#171614] hover:border-[#171614]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
            ) : (
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#7C766C]">
                Cloud Run · Managed TLS
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step === 1 && (
              <button
                type="button"
                disabled={!validation.valid || isSaving}
                onClick={persistPendingDomainAndAdvance}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#171614] bg-[#171614] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#F7F4ED] transition-colors hover:bg-[#0D7A53] hover:border-[#0D7A53] disabled:opacity-40"
              >
                {isSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <>
                    <span>Generate DNS Records</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            )}
            {step === 2 && (
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#171614] bg-[#171614] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#F7F4ED] transition-colors hover:bg-[#0D7A53] hover:border-[#0D7A53]"
              >
                <span>Continue to Verification</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            {step === 3 && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#171614] bg-[#171614] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#F7F4ED] hover:bg-[#2C2A26]"
              >
                <span>Done</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomDomainSetupModal;
