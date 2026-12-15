import { useEffect, useState } from 'react';
import { Bookmark, Coins, LogIn, LogOut, RefreshCw, Shield, Trash2, User, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useAppState } from '@/context/AppStateContext';
import { api } from '@/services/api';
import { CrowdPreference, TravelPace } from '@/types/domain';

export function ProfileScreen() {
  const {
    user,
    rewards,
    openAuthModal,
    signOut,
    savedItineraries,
    deleteItinerary,
    preferences,
    updatePreferences,
    setActiveTab,
  } = useAppState();

  const [campaignCode, setCampaignCode] = useState('');
  const [membership, setMembership] = useState<{
    active: boolean;
    planName: string;
    eligibleCreditsInr: number;
    convertedThisCycle: boolean;
    expiresAt?: string;
  } | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [ledger, setLedger] = useState<
    Array<{ id: string; type: string; amount: number; timestamp: string; relatedRef?: string }>
  >([]);

  const loadMembership = () => {
    if (!user) return;
    api
      .getMembership()
      .then((res) => {
        setMembership(res.membership);
        setBalance(res.balance);
        setLedger(res.ledger);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadMembership();
  }, [user]);

  const handleActivateMembership = async () => {
    try {
      await api.activateMembership(campaignCode.trim() || undefined);
      toast.success('Membership activated.');
      loadMembership();
    } catch (err: any) {
      toast.error(err.message || 'Activation failed');
    }
  };

  const handleConvertCredits = async () => {
    try {
      const res = await api.convertMembershipCredits();
      toast.success(`Converted ${res.transaction.amount} unused credits to travel coins.`);
      loadMembership();
    } catch (err: any) {
      toast.error(err.message || 'Conversion failed');
    }
  };

  return (
    <div className="space-y-6">
      {/* Account & Membership */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--crayon-amber-bg)] text-[var(--crayon-amber)]">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold">{user ? user.name : 'Guest Traveller'}</h1>
            <p className="text-xs text-[var(--text-muted)]">
              {user ? `${user.email} · ${user.role}` : 'Sign in to sync membership, rewards ledger, and pair travel'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {user ? (
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-default)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-subtle)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openAuthModal('signin')}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-[var(--accent-primary-fg)] hover:opacity-90"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign in</span>
              </button>
              <button
                type="button"
                onClick={() => openAuthModal('signup')}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-default)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-subtle)]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Create account</span>
              </button>
            </div>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Rewards Wallet & Membership */}
        <section className="space-y-3 rounded-xl border border-[var(--border-default)] border-t-4 border-t-[var(--crayon-amber)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--crayon-amber-bg)] text-[var(--crayon-amber)]">
                <Coins className="h-4 w-4" />
              </span>
              <span>Membership &amp; Rewards Ledger</span>
            </h2>
            <span className="rounded-full bg-[var(--crayon-amber-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--crayon-amber)]">
              {balance !== null ? `${balance} coins` : rewards ? `${rewards.points} coins` : '—'}
            </span>
          </div>

          {user && membership ? (
            <div className="space-y-3">
              <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 text-xs">
                <p className="font-medium">
                  {membership.active ? `Active: ${membership.planName}` : 'No active membership'}
                </p>
                <p className="mt-1 text-[var(--text-secondary)]">
                  Eligible unused credits: ₹{membership.eligibleCreditsInr} · Max discounted travellers: 2
                </p>
              </div>

              {!membership.active ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={campaignCode}
                    onChange={(e) => setCampaignCode(e.target.value)}
                    placeholder="Optional campaign code"
                    className="flex-1 rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs uppercase"
                  />
                  <button
                    type="button"
                    onClick={handleActivateMembership}
                    className="rounded-md bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-[var(--accent-primary-fg)]"
                  >
                    Activate Pass
                  </button>
                </div>
              ) : (
                membership.eligibleCreditsInr > 0 &&
                !membership.convertedThisCycle && (
                  <div className="space-y-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 text-xs">
                    <p className="text-[var(--text-secondary)]">
                      Conversion rate: <strong>₹1 eligible credit = 1 travel coin</strong>. Once converted, coins cannot be reversed back to cash credits.
                      {membership.expiresAt ? ` Cycle ends ${new Date(membership.expiresAt).toLocaleDateString()}.` : ''}
                    </p>
                    <button
                      type="button"
                      onClick={handleConvertCredits}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-subtle)]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Convert ₹{membership.eligibleCreditsInr} unused credits to coins</span>
                    </button>
                  </div>
                )
              )}

              {ledger.length > 0 && (
                <ul className="divide-y divide-[var(--border-default)] pt-1">
                  {ledger.slice(0, 5).map((entry) => (
                    <li key={entry.id} className="flex items-center justify-between py-2 text-xs">
                      <span>
                        {entry.type.replace(/_/g, ' ')} {entry.relatedRef ? `(${entry.relatedRef})` : ''}
                      </span>
                      <span className="font-medium">
                        {entry.amount > 0 ? `+${entry.amount}` : entry.amount}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">
              Sign in to manage membership entitlements, convert unused credits, and view your server-side ledger.
            </p>
          )}
        </section>

        {/* Pair Travel Privacy */}
        <section className="space-y-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Shield className="h-4 w-4" />
            <span>Pair Travel Privacy Controls</span>
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Only approximate areas (e.g. Sodepur, Park Street) are shared during discovery. Home addresses, live GPS, and contact details are never exposed.
          </p>
          <label className="flex items-center justify-between rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 text-xs">
            <span className="font-medium">Allow compatible trip match requests</span>
            <input
              type="checkbox"
              checked={Boolean(preferences.discoverableForPair)}
              onChange={(e) => updatePreferences({ discoverableForPair: e.target.checked })}
              className="h-4 w-4"
            />
          </label>
        </section>
      </div>

      {/* Transparent Travel Preferences */}
      <section className="space-y-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <div>
          <h2 className="text-sm font-semibold">Travel Preference Profile</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Used as defaults when generating itineraries. Fully transparent and editable.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">Default budget (INR)</label>
            <input
              type="number"
              min={200}
              step={100}
              value={preferences.preferredBudgetInr}
              onChange={(e) => updatePreferences({ preferredBudgetInr: Number(e.target.value) })}
              className="w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">Default pace</label>
            <select
              value={preferences.pace}
              onChange={(e) => updatePreferences({ pace: e.target.value as TravelPace })}
              className="w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs"
            >
              <option value="relaxed">Relaxed</option>
              <option value="balanced">Balanced</option>
              <option value="packed">Packed</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">Crowd preference</label>
            <select
              value={preferences.crowdPreference}
              onChange={(e) => updatePreferences({ crowdPreference: e.target.value as CrowdPreference })}
              className="w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs"
            >
              <option value="less_crowded">Less crowded</option>
              <option value="balanced">Balanced</option>
              <option value="popular_ok">Popular spots OK</option>
            </select>
          </div>
        </div>
      </section>

      {/* Saved Itineraries */}
      <section className="space-y-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Bookmark className="h-4 w-4" />
            <span>Saved Itineraries ({savedItineraries.length})</span>
          </h2>
          <button
            type="button"
            onClick={() => setActiveTab('plan')}
            className="text-xs font-medium text-[var(--text-secondary)] hover:underline"
          >
            New plan
          </button>
        </div>

        {savedItineraries.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No saved itineraries yet.</p>
        ) : (
          <ul className="divide-y divide-[var(--border-default)]">
            {savedItineraries.map((itin) => (
              <li key={itin.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium">{itin.title}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {itin.stops.length} stops · Est. ₹{itin.budget.totalEstimatedInr}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteItinerary(itin.id)}
                  aria-label="Delete saved itinerary"
                  className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
