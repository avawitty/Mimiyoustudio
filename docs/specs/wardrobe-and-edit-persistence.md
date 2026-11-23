# Wardrobe and The Edit persistence

This change builds on the Studio/Pocket per-record repository. Wardrobe garments,
capsules/saved looks, unfinished garment/look forms, Edit object dossiers, working
compilations, full saved reports, and explicitly approved observations are durable,
account-owned records. They use the same local-first writes, cloud revision checks,
verified large-media chunks, history, tombstones, retry and archive export paths.

Wardrobe and The Edit now read the same records. Saved capsules are adapted to the
look contract without losing garment IDs or styling notes. Sending selected garments
to The Edit commits the garment snapshots and source dossiers before navigating,
then adds their IDs to the current compilation without replacing its thesis,
commentary or existing references. Live Wardrobe wear counts refresh source facts;
zero wears is preserved rather than replaced with a fabricated default count.

Working collection hooks persist changed records individually. Demo examples are
not silently saved as personal garments. An intentionally empty collection remains
empty after reopening. Bookmarks, garment observations, wear events, claims, all
image slots, and authored dossier notes remain in complete records. Edit report
saving no longer truncates the collection at 20 reports and uses the same scoped
reader cache as the rest of the application.

Legacy browser keys did not record reliable account ownership. They are retained
verbatim and are not silently assigned to a new login. Each chamber offers an
explicit import action for available unscoped records. Import ownership is claimed
atomically in IndexedDB across tabs, aliases are merged by ID, existing account
records are retained, and completed imports are scoped to the chosen account.
Normal scoped guest records migrate with account linking; originals remain intact.

View-specific change tokens prevent a stale form from overwriting a newer cache
just because a background reader refreshed it. Manual checkpoints and autosave
share an ordered draft queue. Account changes remount personal workspaces and clear
the previously displayed private issue from memory; persisted records remain intact.

## Rollout

Merge the profile/Tailor persistence PR first, then Studio/Pocket, then this PR.
Deploy the final Firestore rules before the application bundle. This PR only extends
private record-family allowlists; it does not grant public publication or commerce
permissions. Both rule files contain matching additions.

After deployment, verify garment images/wear logs on a second device, restore an
unfinished garment form and look composer, send selected garments into The Edit,
reload its thesis/dossiers/reports, import a legacy browser archive, and switch
accounts. Verify a stale-tab save fails visibly and preserves the current form.
