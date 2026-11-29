import React, { useState } from 'react';
import { requestMimiUpdates } from '../services/mailingListClient';

export function MailingListSignup({ email = '' }: { email?: string }) {
  const [address, setAddress] = useState(email);
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
  return (
    <div className="border-t border-nous-border/60 pt-5 space-y-3">
      <h3 className="font-serif italic text-xl text-nous-text">A little more Mimi, in your inbox.</h3>
      <p className="font-sans text-xs text-nous-subtle">
        News, releases, and occasional updates from Mimi. No account or confirmation email needed. Unsubscribe at any time.
      </p>
      <form className="flex flex-wrap items-end gap-3" onSubmit={async event => {
        event.preventDefault();
        setBusy(true);
        setNotice(null);
        try { setNotice({ error: false, text: await requestMimiUpdates(address, website) }); }
        catch (err) { setNotice({ error: true, text: err instanceof Error ? err.message : 'Please try again later.' }); }
        finally { setBusy(false); }
      }}>
        <label className="grow space-y-1.5 font-sans text-xs text-nous-subtle">
          <span className="block">Email for Mimi updates</span>
          <input type="email" autoComplete="email" required maxLength={254} value={address}
            onChange={event => setAddress(event.target.value)}
            className="w-full rounded-xl bg-nous-base border border-nous-border px-3.5 py-2.5 text-sm text-nous-text focus:outline-none focus:border-[#109E6C]" />
        </label>
        <input type="text" name="website" aria-hidden="true" tabIndex={-1} autoComplete="off"
          value={website} onChange={event => setWebsite(event.target.value)} className="hidden" />
        <button disabled={busy} type="submit"
          className="px-5 py-2.5 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white text-xs font-sans font-semibold cursor-pointer disabled:opacity-50">
          {busy ? 'Joining…' : 'Email me Mimi updates'}
        </button>
      </form>
      {notice && <p role={notice.error ? 'alert' : 'status'} className="font-sans text-xs text-nous-text">{notice.text}</p>}
    </div>
  );
}
