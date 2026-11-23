import React, { useState } from 'react';
import {
  X,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Plus,
  Trash2,
  ShoppingBag,
  FileCheck,
  Tag,
  Link,
  Info,
} from 'lucide-react';
import {
  EditObject,
  EditEvidenceRecord,
  EditCommerceOffer,
  EditVerificationStatus,
  EditOwnershipStatus,
} from '../utils/editIntelligenceDesk';

interface ObjectDossierDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  object: EditObject | null;
  onUpdateObject?: (updated: EditObject) => void;
}

export const ObjectDossierDrawer: React.FC<ObjectDossierDrawerProps> = ({
  isOpen,
  onClose,
  object,
  onUpdateObject,
}) => {
  const [activeSection, setActiveSection] = useState<
    'overview' | 'provenance' | 'commerce' | 'evidence' | 'aesthetic'
  >('overview');

  // New evidence form state
  const [newEvidenceKind, setNewEvidenceKind] = useState<EditEvidenceRecord['kind']>('verified_fact');
  const [newEvidenceClaim, setNewEvidenceClaim] = useState('');
  const [newEvidenceCitation, setNewEvidenceCitation] = useState('');

  // New commerce offer form state
  const [showAddOffer, setShowAddOffer] = useState(false);
  const [newMerchantName, setNewMerchantName] = useState('');
  const [newMerchantUrl, setNewMerchantUrl] = useState('');
  const [newOfferPrice, setNewOfferPrice] = useState<string>('');
  const [newOfferCurrency, setNewOfferCurrency] = useState('USD');
  const [newOfferAvailability, setNewOfferAvailability] = useState<EditCommerceOffer['availability']>('in_stock');
  const [newAffiliateDisclosure, setNewAffiliateDisclosure] = useState('Independent curatorial link. Outbound attribution.');

  if (!isOpen || !object) return null;

  const handleStatusChange = (status: EditVerificationStatus) => {
    if (!onUpdateObject) return;
    onUpdateObject({
      ...object,
      verificationStatus: status,
    });
  };

  const handleOwnershipChange = (status: EditOwnershipStatus) => {
    if (!onUpdateObject) return;
    onUpdateObject({
      ...object,
      ownershipStatus: status,
    });
  };

  const handleAddEvidence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEvidenceClaim.trim() || !onUpdateObject) return;

    const newRecord: EditEvidenceRecord = {
      id: `ev_${Date.now()}`,
      kind: newEvidenceKind,
      claim: newEvidenceClaim.trim(),
      sourceCitation: newEvidenceCitation.trim() || undefined,
      verifiedAt: new Date().toISOString(),
    };

    onUpdateObject({
      ...object,
      evidenceIds: [...object.evidenceIds, newRecord.id],
      evidenceRecords: [...object.evidenceRecords, newRecord],
    });

    setNewEvidenceClaim('');
    setNewEvidenceCitation('');
  };

  const handleRemoveEvidence = (id: string) => {
    if (!onUpdateObject) return;
    onUpdateObject({
      ...object,
      evidenceIds: object.evidenceIds.filter((evId) => evId !== id),
      evidenceRecords: object.evidenceRecords.filter((rec) => rec.id !== id),
    });
  };

  const handleAddCommerceOffer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMerchantName.trim() || !newMerchantUrl.trim() || !onUpdateObject) return;

    const newOffer: EditCommerceOffer = {
      id: `offer_${Date.now()}`,
      merchantName: newMerchantName.trim(),
      merchantUrl: newMerchantUrl.trim(),
      price: newOfferPrice ? parseFloat(newOfferPrice) : undefined,
      currency: newOfferCurrency,
      availability: newOfferAvailability,
      affiliateDisclosure: newAffiliateDisclosure.trim(),
      isVerifiedUrl: true,
    };

    onUpdateObject({
      ...object,
      commerceOfferIds: [...object.commerceOfferIds, newOffer.id],
      commerceOffers: [...object.commerceOffers, newOffer],
      // If adding a verified offer to an unverified product, mark it partially verified or verified
      verificationStatus:
        object.verificationStatus === 'unverified' && object.kind === 'product'
          ? 'partially_verified'
          : object.verificationStatus,
    });

    setNewMerchantName('');
    setNewMerchantUrl('');
    setNewOfferPrice('');
    setShowAddOffer(false);
  };

  const handleRemoveCommerceOffer = (id: string) => {
    if (!onUpdateObject) return;
    onUpdateObject({
      ...object,
      commerceOfferIds: object.commerceOfferIds.filter((oId) => oId !== id),
      commerceOffers: object.commerceOffers.filter((o) => o.id !== id),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl h-full bg-nous-surface border-l border-nous-border shadow-2xl flex flex-col p-6 overflow-hidden"
        role="dialog"
        aria-label={`Object Dossier: ${object.title}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-nous-border gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <span className="uppercase tracking-widest text-[#109E6C] font-semibold">
                OBJECT DOSSIER
              </span>
              <span className="text-nous-subtle">·</span>
              <span className="uppercase text-nous-subtle">{object.kind}</span>
              <span className="text-nous-subtle">·</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider ${
                  object.verificationStatus === 'verified'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                    : object.verificationStatus === 'partially_verified'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30'
                    : 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border border-zinc-500/30'
                }`}
              >
                {object.verificationStatus.replace('_', ' ')}
              </span>
            </div>
            <h2 className="text-2xl font-serif italic text-nous-text truncate">
              {object.title}
            </h2>
            <p className="text-xs text-nous-subtle font-mono">
              {object.brandOrMaker} · {object.category}
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-nous-subtle hover:text-nous-text hover:bg-nous-base rounded-lg transition-colors cursor-pointer shrink-0"
            aria-label="Close dossier"
          >
            <X size={18} />
          </button>
        </div>

        {/* Section Navigation Tabs */}
        <div className="flex items-center gap-1.5 py-3 border-b border-nous-border overflow-x-auto text-xs font-mono">
          {(
            [
              { id: 'overview', label: 'Identity' },
              { id: 'provenance', label: 'Provenance' },
              { id: 'commerce', label: `Commerce (${object.commerceOffers.length})` },
              { id: 'evidence', label: `Evidence (${object.evidenceRecords.length})` },
              { id: 'aesthetic', label: 'Aesthetic Intel' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveSection(tab.id)}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer shrink-0 ${
                activeSection === tab.id
                  ? 'bg-nous-base text-nous-text font-semibold border border-nous-border'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto py-5 space-y-6 pr-1">
          {/* Quick Media & Status Bar */}
          <div className="flex flex-col sm:flex-row gap-4 p-4 rounded-xl bg-nous-base/50 border border-nous-border">
            {object.mediaUrl && (
              <img
                src={object.mediaUrl}
                alt={object.title}
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-lg object-cover border border-nous-border shrink-0 self-center sm:self-start"
              />
            )}
            <div className="flex-1 min-w-0 space-y-2">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[10px] font-mono text-nous-subtle block uppercase">
                    Verification
                  </span>
                  <div className="flex items-center gap-1 mt-1">
                    {(['unverified', 'partially_verified', 'verified'] as EditVerificationStatus[]).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleStatusChange(st)}
                          className={`px-2 py-0.5 rounded text-[10px] font-mono capitalize cursor-pointer border ${
                            object.verificationStatus === st
                              ? 'bg-nous-text text-nous-base font-bold border-nous-text'
                              : 'bg-nous-surface border-nous-border text-nous-subtle hover:text-nous-text'
                          }`}
                        >
                          {st.replace('_', ' ')}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-mono text-nous-subtle block uppercase">
                    Personal Context
                  </span>
                  <div className="flex items-center gap-1 mt-1">
                    {(['owned', 'desired', 'reference', 'unknown'] as EditOwnershipStatus[]).map(
                      (ow) => (
                        <button
                          key={ow}
                          type="button"
                          onClick={() => handleOwnershipChange(ow)}
                          className={`px-2 py-0.5 rounded text-[10px] font-mono capitalize cursor-pointer border ${
                            object.ownershipStatus === ow
                              ? 'bg-[#109E6C] text-white font-bold border-[#109E6C]'
                              : 'bg-nous-surface border-nous-border text-nous-subtle hover:text-nous-text'
                          }`}
                        >
                          {ow}
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>

              {object.starTag && (
                <div className="text-xs font-mono text-[#109E6C] pt-1">
                  Tag: <span className="font-semibold">{object.starTag}</span>
                </div>
              )}
            </div>
          </div>

          {/* Tab 1: Overview & Identity */}
          {activeSection === 'overview' && (
            <div className="space-y-4">
              <h3 className="text-xs font-mono uppercase tracking-wider text-nous-subtle">
                Physical & Categorical Identity
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-nous-base/40 border border-nous-border">
                  <span className="text-[10px] font-mono text-nous-subtle block uppercase">Brand / Maker</span>
                  <p className="font-medium text-nous-text mt-0.5">{object.brandOrMaker || 'Unspecified'}</p>
                </div>

                <div className="p-3 rounded-lg bg-nous-base/40 border border-nous-border">
                  <span className="text-[10px] font-mono text-nous-subtle block uppercase">Category</span>
                  <p className="font-medium text-nous-text mt-0.5">{object.category || 'Uncategorized'}</p>
                </div>

                <div className="p-3 rounded-lg bg-nous-base/40 border border-nous-border">
                  <span className="text-[10px] font-mono text-nous-subtle block uppercase">Materials</span>
                  <p className="font-medium text-nous-text mt-0.5">{object.materials || 'Visually inferred / Unspecified'}</p>
                </div>

                <div className="p-3 rounded-lg bg-nous-base/40 border border-nous-border">
                  <span className="text-[10px] font-mono text-nous-subtle block uppercase">Dimensions</span>
                  <p className="font-medium text-nous-text mt-0.5">{object.dimensions || 'Standard / Unrecorded'}</p>
                </div>

                <div className="p-3 rounded-lg bg-nous-base/40 border border-nous-border">
                  <span className="text-[10px] font-mono text-nous-subtle block uppercase">Colorway</span>
                  <p className="font-medium text-nous-text mt-0.5">{object.color || 'Unrecorded'}</p>
                </div>

                <div className="p-3 rounded-lg bg-nous-base/40 border border-nous-border">
                  <span className="text-[10px] font-mono text-nous-subtle block uppercase">Source Kind</span>
                  <p className="font-medium text-nous-text mt-0.5 capitalize">{object.provenance.sourceEcosystemKind.replace('_', ' ')}</p>
                </div>
              </div>

              {object.notes && (
                <div className="p-3.5 rounded-lg bg-nous-base/40 border border-nous-border text-xs">
                  <span className="text-[10px] font-mono text-nous-subtle block uppercase mb-1">
                    Curatorial Notes
                  </span>
                  <p className="font-serif italic text-nous-text leading-relaxed">
                    "{object.notes}"
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Provenance */}
          {activeSection === 'provenance' && (
            <div className="space-y-4">
              <h3 className="text-xs font-mono uppercase tracking-wider text-nous-subtle">
                Provenance & Context Ledger
              </h3>

              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-lg bg-nous-base/40 border border-nous-border">
                  <span className="text-[10px] font-mono text-nous-subtle block uppercase">Collection Origin</span>
                  <p className="font-medium text-nous-text mt-0.5">{object.provenance.collection}</p>
                </div>

                <div className="p-3 rounded-lg bg-nous-base/40 border border-nous-border">
                  <span className="text-[10px] font-mono text-nous-subtle block uppercase">Why It Was Saved</span>
                  <p className="font-serif italic text-nous-text mt-0.5">{object.provenance.whySaved || 'Saved as curatorial reference.'}</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-nous-base/40 border border-nous-border">
                    <span className="text-[10px] font-mono text-nous-subtle block uppercase">Uploader / Observer</span>
                    <p className="font-medium text-nous-text mt-0.5">{object.provenance.uploader}</p>
                  </div>

                  <div className="p-3 rounded-lg bg-nous-base/40 border border-nous-border">
                    <span className="text-[10px] font-mono text-nous-subtle block uppercase">Capture Date</span>
                    <p className="font-medium text-nous-text mt-0.5">{object.provenance.captureDate}</p>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-nous-base/40 border border-nous-border">
                  <span className="text-[10px] font-mono text-nous-subtle block uppercase">Source Permissions</span>
                  <p className="font-medium text-nous-text mt-0.5">{object.provenance.sourcePermissions}</p>
                </div>

                {object.provenance.originalUrl && (
                  <div className="p-3 rounded-lg bg-nous-base/40 border border-nous-border flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono text-nous-subtle block uppercase">Original Reference URL</span>
                      <p className="font-mono text-xs text-nous-text truncate mt-0.5">{object.provenance.originalUrl}</p>
                    </div>
                    <a
                      href={object.provenance.originalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded bg-nous-surface border border-nous-border text-nous-subtle hover:text-[#109E6C] shrink-0"
                    >
                      <ExternalLink size={14} />
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Commerce Offers (Outbound Merchant Links) */}
          {activeSection === 'commerce' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-mono uppercase tracking-wider text-nous-subtle">
                    Outbound Merchant Offers ({object.commerceOffers.length})
                  </h3>
                  <p className="text-[11px] text-nous-subtle mt-0.5">
                    Mimi connects discovery to outbound merchants. No transactional cart slop.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddOffer(!showAddOffer)}
                  className="px-2.5 py-1 rounded-lg bg-nous-base border border-nous-border text-xs font-mono text-nous-text hover:border-[#109E6C] flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={12} />
                  <span>{showAddOffer ? 'Cancel' : '+ Add Merchant'}</span>
                </button>
              </div>

              {/* Add Offer Form */}
              {showAddOffer && (
                <form
                  onSubmit={handleAddCommerceOffer}
                  className="p-4 rounded-xl bg-nous-base border border-[#109E6C]/40 space-y-3 text-xs"
                >
                  <div className="font-mono text-[10px] text-[#109E6C] uppercase font-semibold">
                    New Verified Merchant Offer
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-mono text-nous-subtle uppercase block mb-1">
                        Merchant Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={newMerchantName}
                        onChange={(e) => setNewMerchantName(e.target.value)}
                        placeholder="e.g., SSENSE, Atelier Scarpa Direct"
                        className="w-full px-2.5 py-1.5 rounded bg-nous-surface border border-nous-border text-nous-text"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-mono text-nous-subtle uppercase block mb-1">
                        Price & Currency
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          step="0.01"
                          value={newOfferPrice}
                          onChange={(e) => setNewOfferPrice(e.target.value)}
                          placeholder="688"
                          className="w-full px-2.5 py-1.5 rounded bg-nous-surface border border-nous-border text-nous-text"
                        />
                        <input
                          type="text"
                          value={newOfferCurrency}
                          onChange={(e) => setNewOfferCurrency(e.target.value)}
                          className="w-16 px-2 py-1.5 rounded bg-nous-surface border border-nous-border text-nous-text font-mono text-center"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-mono text-nous-subtle uppercase block mb-1">
                      Merchant Destination URL *
                    </label>
                    <input
                      type="url"
                      required
                      value={newMerchantUrl}
                      onChange={(e) => setNewMerchantUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-2.5 py-1.5 rounded bg-nous-surface border border-nous-border text-nous-text font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-mono text-nous-subtle uppercase block mb-1">
                        Availability
                      </label>
                      <select
                        value={newOfferAvailability}
                        onChange={(e) =>
                          setNewOfferAvailability(e.target.value as EditCommerceOffer['availability'])
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-nous-surface border border-nous-border text-nous-text"
                      >
                        <option value="in_stock">In Stock</option>
                        <option value="preorder">Pre-Order</option>
                        <option value="archive_only">Archive Only / Sold Out</option>
                        <option value="unknown">Unknown</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-mono text-nous-subtle uppercase block mb-1">
                        Affiliate / Sourcing Disclosure
                      </label>
                      <input
                        type="text"
                        value={newAffiliateDisclosure}
                        onChange={(e) => setNewAffiliateDisclosure(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded bg-nous-surface border border-nous-border text-nous-text"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2 rounded-lg bg-[#0D7A53] text-white font-mono text-xs uppercase tracking-wider hover:opacity-90 transition-opacity cursor-pointer font-semibold"
                  >
                    Save Outbound Offer
                  </button>
                </form>
              )}

              {/* Offers List */}
              {object.commerceOffers.length === 0 ? (
                <div className="p-6 rounded-xl bg-nous-base/40 border border-dashed border-nous-border text-center space-y-2">
                  <ShoppingBag size={24} className="mx-auto text-nous-subtle" />
                  <p className="text-xs text-nous-subtle">
                    No outbound merchant links attached yet.
                  </p>
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 font-mono">
                    Commerce link needed before circulating this object to shoppable modules.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {object.commerceOffers.map((offer) => (
                    <div
                      key={offer.id}
                      className="p-3.5 rounded-xl bg-nous-base/60 border border-nous-border space-y-2"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <span className="font-serif italic text-base text-nous-text font-medium">
                            {offer.merchantName}
                          </span>
                          <span className="font-mono text-xs text-[#109E6C] ml-2">
                            {offer.price !== undefined
                              ? `${offer.currency || '$'}${offer.price}`
                              : 'Price Inquired'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-nous-surface border border-nous-border font-mono text-[9.5px] uppercase text-nous-subtle">
                            {offer.availability.replace('_', ' ')}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveCommerceOffer(offer.id)}
                            className="p-1 text-nous-subtle hover:text-red-500 cursor-pointer"
                            aria-label="Remove offer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-nous-subtle truncate">
                          {offer.affiliateDisclosure || 'Direct outbound referral.'}
                        </span>
                        <a
                          href={offer.merchantUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-mono text-[#109E6C] hover:underline flex items-center gap-1 shrink-0"
                        >
                          <span>Shop at {offer.merchantName}</span>
                          <ExternalLink size={12} />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 4: Evidence & Claims */}
          {activeSection === 'evidence' && (
            <div className="space-y-4">
              <h3 className="text-xs font-mono uppercase tracking-wider text-nous-subtle">
                Evidence Ledger & Epistemic Separation
              </h3>
              <p className="text-xs text-nous-subtle">
                Separates verified facts from inferred attributes and subjective curatorial claims.
              </p>

              {/* Add Evidence Form */}
              <form
                onSubmit={handleAddEvidence}
                className="p-3.5 rounded-xl bg-nous-base border border-nous-border space-y-2.5 text-xs"
              >
                <div className="flex gap-2">
                  <select
                    value={newEvidenceKind}
                    onChange={(e) =>
                      setNewEvidenceKind(e.target.value as EditEvidenceRecord['kind'])
                    }
                    className="px-2 py-1.5 rounded bg-nous-surface border border-nous-border font-mono text-[11px] text-nous-text"
                  >
                    <option value="verified_fact">Verified Fact</option>
                    <option value="inferred_attribute">Inferred Attribute</option>
                    <option value="subjective_commentary">Subjective Commentary</option>
                    <option value="source_citation">Source Citation</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={newEvidenceClaim}
                    onChange={(e) => setNewEvidenceClaim(e.target.value)}
                    placeholder="Documented claim or observation..."
                    className="flex-1 px-2.5 py-1.5 rounded bg-nous-surface border border-nous-border text-nous-text"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newEvidenceCitation}
                    onChange={(e) => setNewEvidenceCitation(e.target.value)}
                    placeholder="Citation or source (e.g. Care tag, Invoice #, Pocket Specimen)..."
                    className="flex-1 px-2.5 py-1.5 rounded bg-nous-surface border border-nous-border text-nous-text"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded bg-nous-text text-nous-base font-mono text-[10px] uppercase font-semibold hover:opacity-90 cursor-pointer shrink-0"
                  >
                    + Add Claim
                  </button>
                </div>
              </form>

              {/* Evidence Records List */}
              <div className="space-y-2.5">
                {object.evidenceRecords.length === 0 ? (
                  <p className="text-xs text-nous-subtle py-4 text-center">
                    No evidence claims recorded yet.
                  </p>
                ) : (
                  object.evidenceRecords.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-3 rounded-lg bg-nous-base/50 border border-nous-border flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono uppercase font-semibold ${
                              ev.kind === 'verified_fact'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                : ev.kind === 'inferred_attribute'
                                ? 'bg-blue-500/15 text-blue-700 dark:text-blue-400'
                                : ev.kind === 'source_citation'
                                ? 'bg-purple-500/15 text-purple-700 dark:text-purple-400'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {ev.kind.replace('_', ' ')}
                          </span>
                          {ev.verifiedAt && (
                            <span className="text-[10px] font-mono text-nous-subtle">
                              {new Date(ev.verifiedAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                        <p className="text-nous-text font-medium">{ev.claim}</p>
                        {ev.sourceCitation && (
                          <p className="text-[11px] text-nous-subtle italic">
                            Source: {ev.sourceCitation}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveEvidence(ev.id)}
                        className="p-1 text-nous-subtle hover:text-red-500 cursor-pointer shrink-0"
                        aria-label="Remove evidence"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Tab 5: Aesthetic Intelligence */}
          {activeSection === 'aesthetic' && (
            <div className="space-y-4">
              <h3 className="text-xs font-mono uppercase tracking-wider text-nous-subtle">
                Aesthetic Coordinates & Semiotic Tags
              </h3>

              <div className="p-3.5 rounded-lg bg-nous-base/40 border border-nous-border space-y-2">
                <span className="text-[10px] font-mono text-nous-subtle block uppercase">
                  Semiotic Motifs
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {object.semioticTags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded bg-nous-surface border border-nous-border font-mono text-[11px] text-[#0D7A53] dark:text-[#109E6C]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-nous-base/40 border border-nous-border space-y-2 text-xs">
                <span className="text-[10px] font-mono text-nous-subtle block uppercase">
                  Taste Graph Relationship
                </span>
                <p className="text-nous-subtle leading-relaxed">
                  Correlates with Mimi's central taste graph via {object.semioticTags.length} active semiotic coordinate(s). When approved in Stage 03, these observations write back to enrich personalized recommendations.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-nous-border flex items-center justify-between">
          <span className="text-xs font-mono text-nous-subtle">
            ID: {object.id}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-nous-text text-nous-base text-xs font-medium hover:opacity-90 transition-opacity cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
