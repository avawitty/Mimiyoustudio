import React, { useEffect, useState, useCallback } from 'react';
import { Shield, ShieldCheck, UserPlus, Sparkles, Loader2, RefreshCw, Ban, Search, Copy, Check } from 'lucide-react';
import { useUser } from '../contexts/UserContext';
import { lookupCuratorByHandle } from '../services/socialGraphService';
import {
  fetchAdminRoleDoc,
  getLocalManagedCurators,
  grantComplimentaryTierInCloud,
  grantSubordinateAdminRole,
  listTierGrantsFromCloud,
  revokeComplimentaryTierInCloud,
  revokeSubordinateAdminRole,
  saveLocalManagedCurator,
  isTierGrantActive,
  type AdminRoleDocSnapshot,
  type ManagedCuratorEntry,
  type SubordinateAdminRole,
} from '../services/adminGovernance';
import type { CuratorTierGrantRecord } from '../types';

export const AdminGovernancePanel: React.FC = () => {
  const { user, profile, isAdminCurator, isSuperAdmin, adminRole } = useUser();
  const [subTab, setSubTab] = useState<'grants' | 'delegation'>('grants');
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  // Complimentary Tier Grants state
  const [grants, setGrants] = useState<CuratorTierGrantRecord[]>([]);
  const [isLoadingGrants, setIsLoadingGrants] = useState(false);
  const [grantQuery, setGrantQuery] = useState('');
  const [grantTargetUid, setGrantTargetUid] = useState('');
  const [grantTargetHandle, setGrantTargetHandle] = useState('');
  const [grantTier, setGrantTier] = useState<'corps' | 'atelier' | 'patron'>('patron');
  const [grantDuration, setGrantDuration] = useState<string>('90');
  const [grantReason, setGrantReason] = useState('');
  const [isSavingGrant, setIsSavingGrant] = useState(false);
  const [isLookingUpGrant, setIsLookingUpGrant] = useState(false);

  // Curator Delegation state (super_admin only)
  const [delegationQuery, setDelegationQuery] = useState('');
  const [delegationTargetUid, setDelegationTargetUid] = useState('');
  const [delegationTargetHandle, setDelegationTargetHandle] = useState('');
  const [delegationDoc, setDelegationDoc] = useState<AdminRoleDocSnapshot | null>(null);
  const [delegationRole, setDelegationRole] = useState<SubordinateAdminRole>('curator_admin');
  const [delegationReason, setDelegationReason] = useState('');
  const [isLookingUpCurator, setIsLookingUpCurator] = useState(false);
  const [isSavingDelegation, setIsSavingDelegation] = useState(false);
  const [recentCurators, setRecentCurators] = useState<ManagedCuratorEntry[]>(() =>
    getLocalManagedCurators()
  );

  const [copiedUid, setCopiedUid] = useState(false);

  const loadGrants = useCallback(async () => {
    if (!isAdminCurator || !adminRole) return;
    setIsLoadingGrants(true);
    try {
      const list = await listTierGrantsFromCloud();
      setGrants(list);
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to load tier grants.' });
    } finally {
      setIsLoadingGrants(false);
    }
  }, [isAdminCurator, adminRole]);

  useEffect(() => {
    if (isAdminCurator && adminRole && subTab === 'grants') {
      void loadGrants();
    }
  }, [isAdminCurator, adminRole, subTab, loadGrants]);

  if (!isAdminCurator || !user || user.isAnonymous) {
    return null;
  }

  const handleCopyAdminUid = async () => {
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 1800);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const resolveInputToUid = async (raw: string): Promise<{ uid: string; handle: string } | null> => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (!trimmed.startsWith('@') && /^[a-zA-Z0-9_-]{20,128}$/.test(trimmed)) {
      return { uid: trimmed, handle: grantTargetHandle || trimmed.slice(0, 12) };
    }
    const res = await lookupCuratorByHandle(trimmed);
    if (res.found && res.uid) {
      return { uid: res.uid, handle: res.handle || trimmed.replace(/^@+/, '') };
    }
    throw new Error(res.error || `No registered curator found for ${trimmed}.`);
  };

  const handleLookupForGrant = async () => {
    setNotice(null);
    setIsLookingUpGrant(true);
    try {
      const found = await resolveInputToUid(grantQuery);
      if (!found) {
        setNotice({ tone: 'error', text: 'Enter a @handle or Firebase UID first.' });
        return;
      }
      setGrantTargetUid(found.uid);
      setGrantTargetHandle(found.handle);
      setNotice({ tone: 'ok', text: `Resolved @${found.handle} (${found.uid}).` });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Lookup failed.' });
    } finally {
      setIsLookingUpGrant(false);
    }
  };

  const handleGrantTier = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!grantTargetUid.trim()) {
      setNotice({ tone: 'error', text: 'Resolve a curator @handle or paste a UID first.' });
      return;
    }
    setIsSavingGrant(true);
    try {
      const days = grantDuration === 'permanent' ? null : Number(grantDuration);
      const record = await grantComplimentaryTierInCloud({
        targetUid: grantTargetUid.trim(),
        targetHandle: grantTargetHandle.trim() || grantQuery.trim().replace(/^@+/, '') || 'curator',
        tier: grantTier,
        durationDays: Number.isFinite(days) ? days : null,
        reason: grantReason,
        grantedByHandle: profile?.handle || 'Curator',
      });
      setGrants((prev) => [record, ...prev.filter((g) => g.targetUid !== record.targetUid)]);
      setGrantReason('');
      setNotice({
        tone: 'ok',
        text: `Granted complimentary ${record.tier} access to @${record.targetHandle}.`,
      });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to grant tier access.' });
    } finally {
      setIsSavingGrant(false);
    }
  };

  const handleRevokeGrant = async (targetUid: string, targetHandle: string) => {
    setNotice(null);
    try {
      await revokeComplimentaryTierInCloud(targetUid);
      setGrants((prev) =>
        prev.map((g) => (g.targetUid === targetUid ? { ...g, status: 'revoked' } : g))
      );
      setNotice({ tone: 'ok', text: `Revoked complimentary tier access for @${targetHandle}.` });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Unable to revoke tier grant.' });
    }
  };

  const handleInspectCurator = async (rawQuery?: string) => {
    const queryValue = (rawQuery ?? delegationQuery).trim();
    if (!queryValue) {
      setNotice({ tone: 'error', text: 'Enter a @handle or Firebase UID to inspect.' });
      return;
    }
    setNotice(null);
    setIsLookingUpCurator(true);
    try {
      const found = await resolveInputToUid(queryValue);
      if (!found) return;
      const docSnap = await fetchAdminRoleDoc(found.uid);
      setDelegationTargetUid(found.uid);
      setDelegationTargetHandle(found.handle);
      setDelegationDoc(docSnap);
      setRecentCurators(
        saveLocalManagedCurator({
          uid: found.uid,
          handle: found.handle,
          lastCheckedRole: docSnap?.role,
          lastStatus: docSnap ? docSnap.status : 'none',
        })
      );
      setNotice({
        tone: 'ok',
        text: docSnap
          ? `Found admin record for @${found.handle}: ${docSnap.role} (${docSnap.status}).`
          : `No active admin record for @${found.handle}. Ready to grant curator role.`,
      });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Could not inspect curator record.' });
    } finally {
      setIsLookingUpCurator(false);
    }
  };

  const handleGrantDelegation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !delegationTargetUid) return;
    setNotice(null);
    setIsSavingDelegation(true);
    try {
      await grantSubordinateAdminRole({
        targetUid: delegationTargetUid,
        role: delegationRole,
        reason: delegationReason,
      });
      const updated = await fetchAdminRoleDoc(delegationTargetUid);
      setDelegationDoc(updated);
      setRecentCurators(
        saveLocalManagedCurator({
          uid: delegationTargetUid,
          handle: delegationTargetHandle || delegationTargetUid.slice(0, 10),
          lastCheckedRole: delegationRole,
          lastStatus: 'active',
        })
      );
      setDelegationReason('');
      setNotice({
        tone: 'ok',
        text: `Granted ${delegationRole} access to @${delegationTargetHandle || delegationTargetUid}.`,
      });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Failed to update curator role.' });
    } finally {
      setIsSavingDelegation(false);
    }
  };

  const handleRevokeDelegation = async () => {
    if (!isSuperAdmin || !delegationTargetUid) return;
    setNotice(null);
    setIsSavingDelegation(true);
    try {
      await revokeSubordinateAdminRole({
        targetUid: delegationTargetUid,
        reason: delegationReason.trim() || 'Revoked via Curator Delegation panel',
      });
      const updated = await fetchAdminRoleDoc(delegationTargetUid);
      setDelegationDoc(updated);
      setRecentCurators(
        saveLocalManagedCurator({
          uid: delegationTargetUid,
          handle: delegationTargetHandle || delegationTargetUid.slice(0, 10),
          lastCheckedRole: updated?.role,
          lastStatus: 'revoked',
        })
      );
      setDelegationReason('');
      setNotice({
        tone: 'ok',
        text: `Immediately revoked admin access for @${delegationTargetHandle || delegationTargetUid}.`,
      });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err?.message || 'Failed to revoke curator role.' });
    } finally {
      setIsSavingDelegation(false);
    }
  };

  return (
    <div
      data-testid="admin-governance-panel"
      className="p-5 sm:p-6 rounded-2xl bg-nous-base/60 border border-nous-border space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-nous-border/70 pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#6E1E24] dark:text-[#C48B92]">
            {isSuperAdmin ? <ShieldCheck size={13} /> : <Shield size={13} />}
            <span>Curator Governance · {adminRole || 'admin'}</span>
          </div>
          <h3 className="font-serif italic text-xl text-nous-text">
            Complimentary Tier Grants &amp; Curator Delegation
          </h3>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('grants')}
            className={`px-3 py-1.5 rounded-xl font-mono text-[10px] uppercase tracking-wider border transition-colors cursor-pointer ${
              subTab === 'grants'
                ? 'bg-[#6E1E24] text-white border-[#6E1E24]'
                : 'bg-nous-surface text-nous-subtle border-nous-border hover:text-nous-text'
            }`}
          >
            Tier Grants
          </button>
          <button
            type="button"
            onClick={() => setSubTab('delegation')}
            className={`px-3 py-1.5 rounded-xl font-mono text-[10px] uppercase tracking-wider border transition-colors cursor-pointer ${
              subTab === 'delegation'
                ? 'bg-[#6E1E24] text-white border-[#6E1E24]'
                : 'bg-nous-surface text-nous-subtle border-nous-border hover:text-nous-text'
            }`}
          >
            Curators
          </button>
        </div>
      </div>

      {!adminRole && (
        <div
          role="status"
          className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs text-amber-900 dark:text-amber-200 space-y-2 leading-relaxed"
        >
          <p className="font-medium">
            {!user.emailVerified
              ? 'Email verification required for Firestore admin access.'
              : 'Firestore admin record not detected for this account.'}
          </p>
          <p>
            {!user.emailVerified
              ? 'Verify your account email and reload so Firestore Security Rules can authorize admin reads and writes.'
              : 'Your session is recognized as admin, but Firestore rules require an active /admins/{uid} document in the memeindex database (with active: true, status: "active", and role: "super_admin") or a verified Firebase admin claim.'}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <code className="px-2 py-1 rounded bg-black/5 dark:bg-white/10 font-mono text-[10.5px]">
              /admins/{user.uid}
            </code>
            <button
              type="button"
              onClick={() => void handleCopyAdminUid()}
              className="px-2.5 py-1 rounded-lg border border-amber-600/35 font-mono text-[10px] uppercase tracking-wider inline-flex items-center gap-1 hover:bg-amber-500/15 cursor-pointer"
            >
              {copiedUid ? <Check size={11} /> : <Copy size={11} />}
              <span>{copiedUid ? 'Copied UID' : 'Copy UID'}</span>
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className={`px-3.5 py-2.5 rounded-xl border text-xs ${
            notice.tone === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-900 dark:text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {subTab === 'grants' ? (
        <div className="space-y-5">
          <p className="text-xs text-nous-subtle leading-relaxed">
            Issue complimentary Corps, Atelier, or Patron (🦢) membership access to collaborators,
            press, or testers without Stripe checkout or fake billing receipts.
          </p>

          <form onSubmit={handleGrantTier} className="space-y-3 p-4 rounded-xl border border-nous-border bg-nous-surface">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={grantQuery}
                onChange={(e) => setGrantQuery(e.target.value)}
                placeholder="@handle or Firebase UID"
                className="flex-1 px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-text"
              />
              <button
                type="button"
                onClick={handleLookupForGrant}
                disabled={isLookingUpGrant}
                className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base text-xs font-mono uppercase tracking-wider text-nous-text hover:border-[#6E1E24] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isLookingUpGrant ? <Loader2 size={12} className="animate-spin" /> : <Search size={12} />}
                <span>Look Up</span>
              </button>
            </div>

            {grantTargetUid && (
              <p className="font-mono text-[10px] text-emerald-700 dark:text-emerald-300">
                Target: @{grantTargetHandle} · {grantTargetUid}
              </p>
            )}

            <div className="grid sm:grid-cols-2 gap-2.5">
              <label className="space-y-1 block">
                <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">Tier</span>
                <select
                  value={grantTier}
                  onChange={(e) => setGrantTier(e.target.value as 'corps' | 'atelier' | 'patron')}
                  className="w-full px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-text"
                >
                  <option value="corps">The Corps 🕷️</option>
                  <option value="atelier">Atelier 👻</option>
                  <option value="patron">Patron &amp; House 🦢</option>
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">Duration</span>
                <select
                  value={grantDuration}
                  onChange={(e) => setGrantDuration(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-text"
                >
                  <option value="30">30 days</option>
                  <option value="90">90 days</option>
                  <option value="365">1 year</option>
                  <option value="permanent">Permanent</option>
                </select>
              </label>
            </div>

            <input
              type="text"
              value={grantReason}
              onChange={(e) => setGrantReason(e.target.value)}
              placeholder="Reason (e.g., Guest editor residency, press preview)"
              className="w-full px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-text"
            />

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSavingGrant || !grantTargetUid}
                className="px-4 py-2 rounded-xl bg-[#6E1E24] text-white font-mono text-[10px] uppercase tracking-wider inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer disabled:opacity-40"
              >
                {isSavingGrant ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                <span>Grant Access</span>
              </button>
            </div>
          </form>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                Issued Grants ({grants.length})
              </span>
              <button
                type="button"
                onClick={() => void loadGrants()}
                disabled={isLoadingGrants}
                className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw size={11} className={isLoadingGrants ? 'animate-spin' : ''} />
                <span>Refresh</span>
              </button>
            </div>

            {grants.length === 0 ? (
              <p className="text-xs text-nous-subtle italic py-2">
                {isLoadingGrants ? 'Loading grants…' : 'No complimentary tier grants issued yet.'}
              </p>
            ) : (
              <div className="space-y-2">
                {grants.map((g) => {
                  const active = isTierGrantActive(g);
                  return (
                    <div
                      key={g.targetUid}
                      className="p-3 rounded-xl border border-nous-border bg-nous-surface flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-xs font-medium text-nous-text">
                          @{g.targetHandle}{' '}
                          <span className="font-mono text-[10px] uppercase text-[#6E1E24] dark:text-[#C48B92]">
                            · {g.tier}
                          </span>
                        </p>
                        <p className="text-[11px] text-nous-subtle truncate">{g.reason}</p>
                        <p className="font-mono text-[9.5px] text-nous-subtle">
                          {active
                            ? g.expiresAt
                              ? `Active until ${new Date(g.expiresAt).toLocaleDateString()}`
                              : 'Active · Permanent'
                            : g.status === 'revoked'
                            ? 'Revoked'
                            : 'Expired'}
                        </p>
                      </div>
                      {active && (
                        <button
                          type="button"
                          onClick={() => void handleRevokeGrant(g.targetUid, g.targetHandle)}
                          className="px-2.5 py-1.5 rounded-lg border border-rose-500/40 text-rose-700 dark:text-rose-300 font-mono text-[9.5px] uppercase tracking-wider hover:bg-rose-500/10 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Ban size={11} />
                          <span>Revoke</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {!isSuperAdmin ? (
            <div className="p-4 rounded-xl border border-amber-500/35 bg-amber-500/10 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              Only a verified <strong>super_admin</strong> can grant or revoke curator administrator
              roles. Your current role is <strong>{adminRole || 'admin'}</strong>.
            </div>
          ) : (
            <>
              <p className="text-xs text-nous-subtle leading-relaxed">
                Grant or immediately revoke guest editor roles (<code className="font-mono">curator_admin</code>{' '}
                or <code className="font-mono">admin</code>). Revocation takes effect synchronously even
                while an older session token is cached.
              </p>

              <div className="p-4 rounded-xl border border-nous-border bg-nous-surface space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={delegationQuery}
                    onChange={(e) => setDelegationQuery(e.target.value)}
                    placeholder="@handle or Firebase UID"
                    className="flex-1 px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-text"
                  />
                  <button
                    type="button"
                    onClick={() => void handleInspectCurator()}
                    disabled={isLookingUpCurator}
                    className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base text-xs font-mono uppercase tracking-wider text-nous-text hover:border-[#6E1E24] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isLookingUpCurator ? <Loader2 size={12} className="animate-spin" /> : <Search size={12} />}
                    <span>Inspect</span>
                  </button>
                </div>

                {delegationTargetUid && (
                  <form onSubmit={handleGrantDelegation} className="space-y-3 pt-2 border-t border-nous-border/70">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-[10.5px] text-nous-text">
                        @{delegationTargetHandle} · {delegationTargetUid}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                        Current: {delegationDoc ? `${delegationDoc.role} (${delegationDoc.status})` : 'member'}
                      </span>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-2.5">
                      <select
                        value={delegationRole}
                        onChange={(e) => setDelegationRole(e.target.value as SubordinateAdminRole)}
                        className="px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-text"
                      >
                        <option value="curator_admin">Curator Admin (Editorial &amp; Field Guide)</option>
                        <option value="admin">Admin (Full Editorial Governance)</option>
                      </select>

                      <input
                        type="text"
                        value={delegationReason}
                        onChange={(e) => setDelegationReason(e.target.value)}
                        placeholder="Audit reason (min 4 characters)"
                        className="px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-text"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {delegationDoc && delegationDoc.active && delegationDoc.role !== 'super_admin' && (
                        <button
                          type="button"
                          onClick={() => void handleRevokeDelegation()}
                          disabled={isSavingDelegation}
                          className="px-3.5 py-2 rounded-xl border border-rose-500/50 text-rose-700 dark:text-rose-300 font-mono text-[10px] uppercase tracking-wider hover:bg-rose-500/10 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                        >
                          <Ban size={12} />
                          <span>Revoke Now</span>
                        </button>
                      )}
                      {delegationTargetUid !== user.uid && (
                        <button
                          type="submit"
                          disabled={isSavingDelegation || delegationReason.trim().length < 4}
                          className="px-4 py-2 rounded-xl bg-[#6E1E24] text-white font-mono text-[10px] uppercase tracking-wider inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer disabled:opacity-40"
                        >
                          {isSavingDelegation ? <Loader2 size={12} className="animate-spin" /> : <UserPlus size={12} />}
                          <span>{delegationDoc?.active ? 'Update Role' : 'Grant Role'}</span>
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </div>

              {recentCurators.length > 0 && (
                <div className="space-y-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                    Recently Checked Curators
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {recentCurators.map((entry) => (
                      <button
                        key={entry.uid}
                        type="button"
                        onClick={() => {
                          setDelegationQuery(entry.uid);
                          void handleInspectCurator(entry.uid);
                        }}
                        className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface text-[11px] font-mono text-nous-text hover:border-[#6E1E24] cursor-pointer"
                      >
                        @{entry.handle}
                        {entry.lastStatus ? ` · ${entry.lastStatus}` : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
