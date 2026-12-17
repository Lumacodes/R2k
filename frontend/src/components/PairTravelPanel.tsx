import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  LogIn,
  MessageCircle,
  Search,
  Send,
  ShieldAlert,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { CompanionLiveMap } from '@/components/CompanionLiveMap';
import { useAppState } from '@/context/AppStateContext';
import { api } from '@/services/api';
import { GeneratedItinerary, PairTravelRequest, SharedTripWorkspace, TripProposal } from '@/types/domain';

interface PairTravelPanelProps {
  itinerary: GeneratedItinerary;
}

export function PairTravelPanel({ itinerary }: PairTravelPanelProps) {
  const { user, openAuthModal } = useAppState();
  const [mode, setMode] = useState<'invite' | 'find'>('find');
  const [joinCode, setJoinCode] = useState('');
  const [matches, setMatches] = useState<PairTravelRequest[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [isPublished, setIsPublished] = useState(false);
  const [workspace, setWorkspace] = useState<SharedTripWorkspace | null>(null);
  const [proposalType, setProposalType] = useState<TripProposal['type']>('add_stop');
  const [proposalText, setProposalText] = useState('');
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [liveTracking, setLiveTracking] = useState(true);
  const [busyMatchId, setBusyMatchId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<'create' | 'join' | 'publish' | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Sync active shared trip on mount and when waiting for a partner to accept
  useEffect(() => {
    if (!user || workspace) return;
    let cancelled = false;
    const syncActiveTrip = async () => {
      try {
        const res = await api.getTrips();
        if (!cancelled && res.data.length > 0) {
          // Prefer a multi-participant shared trip if available
          const paired = res.data.find((t) => t.participants.filter((p) => p.status === 'accepted').length > 1);
          setWorkspace(paired || res.data[0]);
        }
      } catch {
        // ignore transient errors
      }
    };
    void syncActiveTrip();
    const timer = setInterval(() => void syncActiveTrip(), 4000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [user?.id, workspace]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [workspace?.messages?.length]);

  useEffect(() => {
    if (!workspace || !liveTracking) return;
    const timer = setInterval(async () => {
      try {
        const updated = await api.getTrip(workspace.id);
        setWorkspace(updated);
      } catch {
        // ignore transient poll errors
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [workspace?.id, liveTracking]);

  if (!user) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <div className="space-y-1">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Users className="h-4 w-4" />
            <span>Pair &amp; Group Meetup Radar</span>
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Sign in to invite a companion, search compatible travel partners, or open a shared trip workspace.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openAuthModal('signin')}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-[var(--accent-primary-fg)] hover:opacity-90"
        >
          <LogIn className="h-3.5 w-3.5" />
          <span>Sign in</span>
        </button>
      </div>
    );
  }

  const handleCreateInviteWorkspace = async () => {
    if (busyAction) return;
    setBusyAction('create');
    try {
      const trip = await api.createTrip({
        title: itinerary.title,
        originArea: itinerary.input.origin.area || itinerary.input.origin.label,
        originLatitude: itinerary.input.origin.latitude,
        originLongitude: itinerary.input.origin.longitude,
        durationMinutes: itinerary.input.durationMinutes,
        sharedBudgetInr: itinerary.budget.budgetLimitInr,
        budgetModel: 'hybrid',
        stopIds: itinerary.stops.map((s) => s.place.id),
        interests: itinerary.input.interests,
        transport: itinerary.input.transport,
        pace: itinerary.input.pace,
      });
      const inv = await api.createInvite(trip.id);
      setWorkspace({ ...trip, inviteCode: inv.inviteCode });
      toast.success(`Invite code generated: ${inv.inviteCode}`);
    } catch (err: any) {
      toast.error(err.message || 'Could not create invitation');
    } finally {
      setBusyAction(null);
    }
  };

  const handleJoinByCode = async () => {
    if (!joinCode.trim() || busyAction) return;
    setBusyAction('join');
    try {
      const joined = await api.joinTripByCode(
        joinCode.trim().toUpperCase(),
        joinCode.trim().toUpperCase(),
        itinerary.budget.perPersonInr
      );
      setWorkspace(joined);
      setJoinCode('');
      toast.success('Joined shared trip workspace.');
      window.setTimeout(() => workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80);
    } catch (err: any) {
      toast.error(err.message || 'Invalid invitation code');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSearchMatches = async () => {
    setSearching(true);
    try {
      const res = await api.searchMatches({
        originArea: itinerary.input.origin.area || itinerary.input.origin.label,
        originLatitude: itinerary.input.origin.latitude,
        originLongitude: itinerary.input.origin.longitude,
        budgetInr: itinerary.budget.perPersonInr,
        interests: itinerary.input.interests,
        pace: itinerary.input.pace,
        transport: itinerary.input.transport,
      });
      setMatches(res.data);
      setHasSearched(true);
    } catch (err: any) {
      toast.error(err.message || 'Could not search travel matches');
    } finally {
      setSearching(false);
    }
  };

  const handleTogglePublish = async () => {
    try {
      if (isPublished) {
        await api.unpublishTravelRequest();
        setIsPublished(false);
        toast.success('Your travel request is now hidden.');
      } else {
        await api.publishTravelRequest({
          originArea: itinerary.input.origin.area || itinerary.input.origin.label,
          originLatitude: itinerary.input.origin.latitude,
          originLongitude: itinerary.input.origin.longitude,
          durationMinutes: itinerary.input.durationMinutes,
          budgetInr: itinerary.budget.perPersonInr,
          interests: itinerary.input.interests,
          pace: itinerary.input.pace,
          transport: itinerary.input.transport,
        });
        setIsPublished(true);
        toast.success('You are now visible to real travellers in this area.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Could not update visibility');
    }
  };

  const handleAcceptMatch = async (matchId: string) => {
    if (busyMatchId) return;
    setBusyMatchId(matchId);
    try {
      const res = await api.acceptMatch(matchId, itinerary.budget.perPersonInr, itinerary.input.interests, {
        tripId: workspace?.id,
        originArea: itinerary.input.origin.area || itinerary.input.origin.label,
        originLatitude: itinerary.input.origin.latitude,
        originLongitude: itinerary.input.origin.longitude,
      });
      setWorkspace(res.trip);
      setLiveTracking(true);
      setMatches((prev) =>
        prev.map((m) => (m.id === matchId ? { ...m, status: 'accepted', tripId: res.trip.id } : m))
      );
      toast.success(
        workspace ? 'Companion added to your group workspace.' : 'Mutual match confirmed. Live meetup radar active.'
      );
      window.setTimeout(() => workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80);
    } catch (err: any) {
      toast.error(err.message || 'Could not accept match');
    } finally {
      setBusyMatchId(null);
    }
  };

  const handleDeclineOrBlock = async (matchId: string, action: 'decline' | 'block') => {
    if (busyMatchId) return;
    setBusyMatchId(matchId);
    try {
      if (action === 'block') {
        await api.blockMatch(matchId);
        setMatches((prev) => prev.filter((m) => m.id !== matchId));
        toast.success('User blocked and hidden from future matches.');
      } else {
        await api.declineMatch(matchId);
        setMatches((prev) => prev.filter((m) => m.id !== matchId));
      }
    } catch (err: any) {
      toast.error(err.message || 'Action failed');
    } finally {
      setBusyMatchId(null);
    }
  };

  const handleAddProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace || !proposalText.trim()) return;
    try {
      const prop = await api.proposeTripChange(workspace.id, {
        type: proposalType,
        summary: proposalText.trim(),
      });
      setWorkspace((prev) => (prev ? { ...prev, proposals: [prop, ...prev.proposals] } : prev));
      setProposalText('');
      toast.success('Change proposal recorded for mutual approval.');
    } catch (err: any) {
      toast.error(err.message || 'Could not submit proposal');
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace || !chatText.trim() || sendingChat) return;
    setSendingChat(true);
    try {
      const msg = await api.sendTripMessage(workspace.id, chatText.trim());
      setWorkspace((prev) =>
        prev ? { ...prev, messages: [...(prev.messages || []), msg] } : prev
      );
      setChatText('');
    } catch (err: any) {
      toast.error(err.message || 'Could not send message');
    } finally {
      setSendingChat(false);
    }
  };

  const handleProposalDecision = async (proposalId: string, decision: 'approved' | 'rejected') => {
    if (!workspace) return;
    try {
      const updated = await api.respondToProposal(workspace.id, proposalId, decision);
      setWorkspace((prev) =>
        prev
          ? { ...prev, proposals: prev.proposals.map((p) => (p.id === proposalId ? updated : p)) }
          : prev
      );
      toast.success(`Proposal ${decision}.`);
    } catch (err: any) {
      toast.error(err.message || 'Could not update proposal');
    }
  };

  const handleApplyEconomicalCap = async () => {
    if (!workspace) return;
    const minBudget = Math.min(
      ...workspace.participants.filter((p) => p.status === 'accepted').map((p) => p.individualBudgetInr)
    );
    try {
      const updated = await api.recalculateTrip(workspace.id, minBudget);
      setWorkspace(updated);
      toast.success(`Aligned shared budget cap to ₹${minBudget} per person.`);
    } catch (err: any) {
      toast.error(err.message || 'Could not recalculate budget');
    }
  };

  const handleShareGps = () => {
    if (!workspace) return;
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const updated = await api.updateTripLocation(workspace.id, {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
          setWorkspace(updated);
          toast.success('Your live GPS location is shared with the group.');
        } catch (err: any) {
          toast.error(err.message || 'Could not update GPS location');
        }
      },
      () => toast.error('Location permission denied — using meetup area pin.')
    );
  };

  const handleLeaveWorkspace = async () => {
    if (!workspace) return;
    try {
      await api.leaveTrip(workspace.id);
      setWorkspace(null);
      toast.success('You left the shared trip. Your solo itinerary remains intact.');
    } catch (err: any) {
      toast.error(err.message || 'Could not leave trip');
    }
  };

  return (
    <section className="space-y-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Users className="h-4 w-4" />
            <span>Pair Travel</span>
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Approximate area only during discovery. Mutual acceptance required before sharing a trip.
          </p>
        </div>

        <div className="flex rounded-lg bg-[var(--bg-subtle)] p-1 text-xs">
          <button
            type="button"
            onClick={() => setMode('find')}
            className={`rounded-md px-3 py-1 font-medium ${
              mode === 'find' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
            }`}
          >
            Find a Partner
          </button>
          <button
            type="button"
            onClick={() => setMode('invite')}
            className={`rounded-md px-3 py-1 font-medium ${
              mode === 'invite' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
            }`}
          >
            Invite Someone
          </button>
        </div>
      </div>

      {/* Active Shared Workspace */}
      {workspace && (
        <div
          ref={workspaceRef}
          className="space-y-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold">Shared Workspace: {workspace.title}</p>
                <span className="rounded-full bg-[var(--crayon-green-bg)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--crayon-green)]">
                  {workspace.participants.filter((p) => p.status === 'accepted').length} paired
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Participants:{' '}
                {workspace.participants
                  .filter((p) => p.status === 'accepted')
                  .map(
                    (p) =>
                      `${p.displayName}${p.userId === user.id ? ' (You)' : ''} (₹${p.individualBudgetInr})`
                  )
                  .join(' · ')}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLeaveWorkspace}
              className="rounded-md border border-[var(--border-default)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              Leave Trip
            </button>
          </div>

          {workspace.inviteCode && (
            <div className="flex items-center justify-between rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-xs">
              <span>
                Invite code: <strong className="font-mono">{workspace.inviteCode}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(workspace.inviteCode || '');
                  toast.success('Invite code copied');
                }}
                className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:underline"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </button>
            </div>
          )}

          {workspace.budgetConflict?.hasConflict && (
            <div className="space-y-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-[var(--status-warning)]">
              <p className="flex items-center gap-1.5 font-medium">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {workspace.budgetConflict.message}
              </p>
              <ul className="space-y-0.5 pl-5 text-[11px]">
                {workspace.budgetConflict.alternatives.map((alt) => (
                  <li key={alt}>• {alt}</li>
                ))}
              </ul>
              <button
                type="button"
                onClick={handleApplyEconomicalCap}
                className="rounded-md border border-amber-500/40 bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                Apply Economical Split
              </button>
            </div>
          )}

          {/* Ola/Uber-style Live Companion Meetup Radar */}
          <CompanionLiveMap
            meetupLabel={workspace.originArea || itinerary.input.origin.area || itinerary.input.origin.label}
            meetupLat={workspace.originLatitude ?? itinerary.input.origin.latitude}
            meetupLng={workspace.originLongitude ?? itinerary.input.origin.longitude}
            participants={workspace.participants}
            currentUserId={user.id}
            liveTracking={liveTracking}
            onToggleTracking={() => setLiveTracking((v) => !v)}
            onShareGps={handleShareGps}
          />

          {/* Structured Proposals (No chat room) */}
          <form onSubmit={handleAddProposal} className="flex flex-wrap gap-2">
            <select
              aria-label="Proposal type"
              value={proposalType}
              onChange={(e) => setProposalType(e.target.value as TripProposal['type'])}
              className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-1.5 text-xs"
            >
              <option value="add_stop">Add stop</option>
              <option value="remove_stop">Remove stop</option>
              <option value="update_budget">Adjust budget</option>
            </select>
            <input
              type="text"
              value={proposalText}
              onChange={(e) => setProposalText(e.target.value)}
              placeholder="Propose a change for mutual approval..."
              className="min-w-[180px] flex-1 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="rounded-md bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-[var(--accent-primary-fg)]"
            >
              Propose
            </button>
          </form>

          {workspace.proposals.length > 0 && (
            <ul className="space-y-1.5 text-xs">
              {workspace.proposals.map((prop) => (
                <li
                  key={prop.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2"
                >
                  <span>
                    <strong>{prop.proposedByName}</strong> ({prop.type.replace(/_/g, ' ')}): {prop.summary}
                  </span>
                  {prop.status === 'pending' ? (
                    prop.proposedByUserId === user.id ? (
                      <span className="text-[11px] font-medium text-[var(--text-muted)]">
                        Awaiting partner approval
                      </span>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleProposalDecision(prop.id, 'approved')}
                          className="rounded border border-[var(--border-default)] px-2 py-0.5 text-[11px] font-medium hover:bg-[var(--bg-subtle)]"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleProposalDecision(prop.id, 'rejected')}
                          className="rounded border border-[var(--border-default)] px-2 py-0.5 text-[11px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
                        >
                          Reject
                        </button>
                      </div>
                    )
                  ) : (
                    <span className="text-[11px] uppercase text-[var(--text-muted)]">{prop.status}</span>
                  )}
                </li>
              ))}
            </ul>
          )}

          {/* Companion Trip Chat */}
          <div className="space-y-2.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                <MessageCircle className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                <span>Trip Chat</span>
              </p>
              <span className="text-[10.5px] text-[var(--text-muted)]">
                {(workspace.messages || []).length} {(workspace.messages || []).length === 1 ? 'message' : 'messages'}
              </span>
            </div>

            <div className="max-h-52 space-y-2 overflow-y-auto rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-2.5">
              {(!workspace.messages || workspace.messages.length === 0) ? (
                <p className="py-4 text-center text-[11px] text-[var(--text-muted)]">
                  Say hello or coordinate your meetup point (e.g., Metro gate, station entrance).
                </p>
              ) : (
                workspace.messages.map((msg) => {
                  const isMe = msg.senderId === user.id;
                  const time = new Date(msg.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  return (
                    <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`max-w-[82%] rounded-xl px-3 py-1.5 text-xs ${
                          isMe
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                            : 'border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                        }`}
                      >
                        <p className="mb-0.5 text-[10px] font-semibold opacity-75">
                          {isMe ? 'You' : msg.senderName} · {time}
                        </p>
                        <p className="break-words leading-relaxed">{msg.text}</p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleSendChat} className="flex gap-2">
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                maxLength={500}
                placeholder="Message your companion..."
                className="min-w-0 flex-1 rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={sendingChat || !chatText.trim()}
                className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-[var(--accent-primary-fg)] disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{sendingChat ? 'Sending...' : 'Send'}</span>
              </button>
            </form>
          </div>

          <p className="text-[11px] text-[var(--text-muted)]">
            Safety note: Meet at public transit hubs or landmarks (e.g., Metro gates or station entrances) for first-time trips.
          </p>
        </div>
      )}

      {/* Mode A: Invite someone you know */}
      {mode === 'invite' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-[var(--border-default)] p-3.5">
            <p className="text-xs font-semibold">Generate Trip Invite</p>
            <p className="text-xs text-[var(--text-secondary)]">
              Create a shareable code for someone you already know. Personal details stay private until they join.
            </p>
            <button
              type="button"
              onClick={handleCreateInviteWorkspace}
              disabled={busyAction === 'create'}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-[var(--accent-primary-fg)] disabled:opacity-60"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>{busyAction === 'create' ? 'Creating...' : 'Create Invite Code'}</span>
            </button>
          </div>

          <div className="space-y-2 rounded-lg border border-[var(--border-default)] p-3.5">
            <p className="text-xs font-semibold">Join with Invite Code</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="e.g. A1B2C3D4"
                className="flex-1 rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs uppercase"
              />
              <button
                type="button"
                onClick={handleJoinByCode}
                disabled={busyAction === 'join' || !joinCode.trim()}
                className="rounded-md border border-[var(--border-default)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-subtle)] disabled:opacity-60"
              >
                {busyAction === 'join' ? 'Joining...' : 'Join'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mode B: Find a real travel partner */}
      {mode === 'find' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSearchMatches}
              disabled={searching}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-default)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-subtle)]"
            >
              <Search className="h-3.5 w-3.5" />
              <span>{searching ? 'Searching...' : 'Find Compatible Travellers'}</span>
            </button>

            <button
              type="button"
              onClick={handleTogglePublish}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                isPublished
                  ? 'bg-[var(--status-success)] text-white'
                  : 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>{isPublished ? 'Visible in Area (Click to Hide)' : 'Publish My Trip Request'}</span>
            </button>
          </div>

          {hasSearched && matches.length === 0 && (
            <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--text-secondary)]">
              <p className="font-medium text-[var(--text-primary)]">
                No real travellers in {itinerary.input.origin.area || itinerary.input.origin.label} right now.
              </p>
              <p className="mt-1 text-[var(--text-muted)]">
                Click <strong>Publish My Trip Request</strong> so others nearby can find you, or switch to{' '}
                <strong>Invite / Join Code</strong> to link directly with a friend.
              </p>
            </div>
          )}

          {matches.length > 0 && (
            <div className="space-y-2.5">
              {matches.map((m) => (
                <div
                  key={m.id}
                  className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{m.displayName}</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {m.originArea} · {m.dateLabel} · ₹{m.budgetMinInr}–₹{m.budgetMaxInr}
                      </p>
                    </div>
                    <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium">
                      {m.compatibilityScore}% fit
                    </span>
                  </div>

                  <ul className="mt-2 space-y-0.5 text-xs text-[var(--text-secondary)]">
                    {m.compatibilityReasons.map((reason) => {
                      const isMismatch = reason.toLowerCase().includes('difference');
                      return (
                        <li key={reason} className="flex items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              isMismatch
                                ? 'bg-amber-500/15 text-[var(--status-warning)]'
                                : 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                            }`}
                          >
                            {isMismatch ? 'Differs' : 'Match'}
                          </span>
                          <span>{reason}</span>
                        </li>
                      );
                    })}
                  </ul>

                  <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                    Pairing shares your display name, approximate starting area, and trip preferences.
                  </p>

                  <div className="mt-2 flex flex-wrap gap-2">
                    {m.status === 'accepted' ? (
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--crayon-green-bg)] px-3 py-1 text-xs font-semibold text-[var(--crayon-green)]">
                        <Check className="h-3.5 w-3.5" />
                        <span>Paired · Active in Shared Workspace</span>
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleAcceptMatch(m.id)}
                          disabled={busyMatchId === m.id}
                          className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-primary)] px-3 py-1 text-xs font-medium text-[var(--accent-primary-fg)] disabled:opacity-60"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{busyMatchId === m.id ? 'Pairing...' : 'Accept & Pair'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeclineOrBlock(m.id, 'decline')}
                          disabled={busyMatchId === m.id}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-default)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-60"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Decline</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeclineOrBlock(m.id, 'block')}
                          disabled={busyMatchId === m.id}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-default)] px-2.5 py-1 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] disabled:opacity-60"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" />
                          <span>Block</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
