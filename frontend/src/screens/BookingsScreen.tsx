import { useEffect, useState } from 'react';
import { Building2, Calendar, Coins, QrCode, ShieldCheck, Store, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useAppState } from '@/context/AppStateContext';
import { HOTEL_LISTINGS, TRAVEL_PACKAGES } from '@/data/catalog';
import { api } from '@/services/api';

type BookingsTab = 'hotels' | 'packages' | 'reservations' | 'merchants';

export function BookingsScreen() {
  const { user, rewards, openAuthModal } = useAppState();
  const [tab, setTab] = useState<BookingsTab>('hotels');
  const [guests, setGuests] = useState<number>(2);
  const [isPaying, setIsPaying] = useState<boolean>(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [useCoins, setUseCoins] = useState<boolean>(false);
  const [memberActive, setMemberActive] = useState<boolean>(false);
  const [coinBalance, setCoinBalance] = useState<number>(rewards?.points ?? 0);
  const [pendingBooking, setPendingBooking] = useState<{
    kind: 'hotel' | 'package';
    itemId: string;
    itemTitle: string;
    area: string;
    unitPriceInr: number;
    memberDiscountPercent: number;
    coinEligible: boolean;
    cancellationPolicy: string;
  } | null>(null);
  const [reservations, setReservations] = useState<
    Array<{
      id: string;
      kind: 'hotel' | 'package';
      itemTitle: string;
      area: string;
      guests: number;
      memberDiscountInr: number;
      coinsRedeemed: number;
      finalTotalInr: number;
      status: 'confirmed' | 'cancelled';
      cancellationPolicy: string;
    }>
  >([]);
  const [merchants, setMerchants] = useState<
    Array<{
      id: string;
      name: string;
      category: string;
      area: string;
      address: string;
      offerTitle: string;
      coinCost: number;
      verified: boolean;
      openingHours: string;
    }>
  >([]);
  const [activeQr, setActiveQr] = useState<{
    token: string;
    merchantName: string;
    offerTitle: string;
    coinCost: number;
  } | null>(null);

  const loadUserBookings = () => {
    if (!user) return;
    api
      .getBookings()
      .then((res) => setReservations(res.data))
      .catch(() => {});
    api
      .getMembership()
      .then((res) => {
        setMemberActive(res.membership.active);
        setCoinBalance(res.balance);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadUserBookings();
    api
      .getMerchants()
      .then((res) => setMerchants(res.data))
      .catch(() => {});
  }, [user]);

  const finalizeBookingRecord = async (maxCoins: number) => {
    if (!pendingBooking) return;
    const res = await api.createBooking({
      kind: pendingBooking.kind,
      itemId: pendingBooking.itemId,
      itemTitle: pendingBooking.itemTitle,
      area: pendingBooking.area,
      guests,
      unitPriceInr: pendingBooking.unitPriceInr,
      memberDiscountPercent: pendingBooking.memberDiscountPercent,
      coinsToUse: useCoins ? maxCoins : 0,
      cancellationPolicy: pendingBooking.cancellationPolicy,
    });
    toast.success(`Booking confirmed (₹${res.booking.finalTotalInr})`);
    setPendingBooking(null);
    setPaymentError(null);
    loadUserBookings();
    setTab('reservations');
  };

  const confirmPendingBooking = async (finalTotalInr: number) => {
    if (!pendingBooking || isPaying) return;
    setPaymentError(null);
    if (!user) {
      toast.message('Please sign in to complete your booking.');
      openAuthModal('signin');
      return;
    }
    const maxCoins = pendingBooking.coinEligible ? Math.min(200, coinBalance) : 0;

    if (finalTotalInr < 1) {
      try {
        setIsPaying(true);
        await finalizeBookingRecord(maxCoins);
      } catch (err: any) {
        const msg = err.message || 'Booking failed';
        setPaymentError(msg);
        toast.error(msg);
      } finally {
        setIsPaying(false);
      }
      return;
    }

    const RazorpayCtor = (window as any).Razorpay;
    if (!RazorpayCtor) {
      const msg = 'Razorpay Checkout script failed to load. Please refresh and try again.';
      setPaymentError(msg);
      toast.error(msg);
      return;
    }

    try {
      setIsPaying(true);
      const order = await api.createRazorpayOrder({
        amount: Math.round(finalTotalInr * 100),
        currency: 'INR',
        receipt: `r2k_${pendingBooking.itemId.slice(0, 16)}_${Date.now().toString().slice(-6)}`,
      });

      const key = (import.meta as any).env?.VITE_RAZORPAY_KEY_ID || order.key_id;
      if (!key) {
        throw new Error('Razorpay Key ID is not configured.');
      }

      const rzp = new RazorpayCtor({
        key,
        amount: order.amount,
        currency: order.currency,
        name: 'R2K · Rome to Kolkata',
        description: pendingBooking.itemTitle,
        order_id: order.order_id,
        prefill: user ? { name: user.name, email: user.email } : undefined,
        theme: { color: '#C84B31' },
        handler: async (response: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verification = await api.verifyRazorpayPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            if (!verification.verified) {
              throw new Error('Payment signature verification failed.');
            }
            await finalizeBookingRecord(maxCoins);
          } catch (err: any) {
            const msg = err.message || 'Payment verification failed.';
            setPaymentError(msg);
            toast.error(msg);
          } finally {
            setIsPaying(false);
          }
        },
        modal: {
          ondismiss: () => {
            setIsPaying(false);
            const msg = 'Payment cancelled. Your booking was not charged.';
            setPaymentError(msg);
            toast.message(msg);
          },
        },
      });

      rzp.on('payment.failed', (resp: any) => {
        setIsPaying(false);
        const msg = resp?.error?.description || 'Payment failed. Please try another method.';
        setPaymentError(msg);
        toast.error(msg);
      });

      rzp.open();
    } catch (err: any) {
      setIsPaying(false);
      const msg = err.message || 'Could not initiate payment.';
      setPaymentError(msg);
      toast.error(msg);
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await api.cancelBooking(id);
      toast.success('Booking cancelled and redeemed coins reversed.');
      loadUserBookings();
    } catch (err: any) {
      toast.error(err.message || 'Cancellation failed');
    }
  };

  const handleGenerateQr = async (merchantId: string) => {
    if (!user) {
      toast.message('Please sign in to generate a redemption QR.');
      openAuthModal('signin');
      return;
    }
    try {
      const qr = await api.createMerchantQrToken(merchantId);
      setActiveQr(qr);
      toast.success('Single-use QR redemption token generated.');
    } catch (err: any) {
      toast.error(err.message || 'Could not generate redemption token');
    }
  };

  const handleSimulateMerchantScan = async () => {
    if (!activeQr) return;
    try {
      const res = await api.redeemMerchantToken(activeQr.token);
      toast.success(`Offer redeemed! Remaining balance: ${res.balance} coins`);
      setActiveQr(null);
    } catch (err: any) {
      toast.error(err.message || 'Redemption failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Bookings &amp; Local Merchants</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Hotels, curated packages (max 2 discounted travellers per membership), and server-validated merchant offers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={useCoins}
              onChange={(e) => setUseCoins(e.target.checked)}
              className="h-3.5 w-3.5"
            />
            <span>Apply up to 200 coins</span>
          </label>

          <div className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            <select
              aria-label="Number of travellers"
              value={guests}
              onChange={(e) => setGuests(Number(e.target.value))}
              className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
            >
              <option value={1}>1 traveller</option>
              <option value={2}>2 travellers (Max member discount)</option>
              <option value={3}>3 travellers</option>
              <option value={4}>4 travellers</option>
            </select>
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="no-scrollbar -mx-3 flex flex-nowrap gap-2 overflow-x-auto border-b border-[var(--border-default)] px-3 pb-2.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {[
          { id: 'hotels' as const, label: 'Hotels', icon: Building2, colorVar: 'var(--crayon-blue)', tintVar: 'var(--crayon-blue-bg)' },
          { id: 'packages' as const, label: 'Curated Packages', icon: Calendar, colorVar: 'var(--crayon-coral)', tintVar: 'var(--crayon-coral-bg)' },
          { id: 'reservations' as const, label: `Reservations (${reservations.length})`, icon: ShieldCheck, colorVar: 'var(--crayon-green)', tintVar: 'var(--crayon-green-bg)' },
          { id: 'merchants' as const, label: 'Merchant Offers', icon: Store, colorVar: 'var(--crayon-amber)', tintVar: 'var(--crayon-amber-bg)' },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              style={
                active
                  ? { backgroundColor: item.tintVar, color: item.colorVar, borderColor: item.colorVar }
                  : undefined
              }
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                active
                  ? ''
                  : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Pre-Booking Itemized Confirmation */}
      {pendingBooking && (() => {
        const base = pendingBooking.unitPriceInr * (pendingBooking.kind === 'package' ? guests : 1);
        const discTravellers = memberActive ? Math.min(guests, 2) : 0;
        const memberDisc =
          pendingBooking.kind === 'package'
            ? Math.round(discTravellers * pendingBooking.unitPriceInr * (pendingBooking.memberDiscountPercent / 100))
            : memberActive
            ? Math.round(pendingBooking.unitPriceInr * (pendingBooking.memberDiscountPercent / 100))
            : 0;
        const coinDeduction = useCoins && pendingBooking.coinEligible ? Math.min(200, coinBalance, base - memberDisc) : 0;
        const finalTotal = Math.max(0, base - memberDisc - coinDeduction);

        return (
          <div className="space-y-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold">Review Booking: {pendingBooking.itemTitle}</p>
                <p className="text-xs text-[var(--text-muted)]">
                  {pendingBooking.area} · {guests} {guests === 1 ? 'traveller' : 'travellers'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingBooking(null)}
                className="text-xs text-[var(--text-muted)] hover:underline"
              >
                Cancel
              </button>
            </div>

            <div className="grid gap-2 border-y border-[var(--border-default)] py-2.5 text-xs sm:grid-cols-4">
              <div>
                <span className="text-[var(--text-muted)]">Base price</span>
                <p className="font-medium">₹{base}</p>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Member discount</span>
                <p className="font-medium">{memberDisc > 0 ? `-₹${memberDisc}` : '₹0 (Pass inactive)'}</p>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Coins applied</span>
                <p className="font-medium">{coinDeduction > 0 ? `-₹${coinDeduction} (${coinDeduction} coins)` : '₹0'}</p>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Final total</span>
                <p className="text-sm font-semibold">₹{finalTotal}</p>
              </div>
            </div>

            {paymentError && (
              <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                {paymentError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[var(--text-muted)]">{pendingBooking.cancellationPolicy}</span>
              <button
                type="button"
                disabled={isPaying}
                onClick={() => confirmPendingBooking(finalTotal)}
                className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 font-medium text-[var(--accent-primary-fg)] hover:opacity-90 disabled:opacity-60"
              >
                {isPaying ? 'Processing Payment…' : finalTotal >= 1 ? `Pay & Reserve (₹${finalTotal})` : `Confirm & Reserve (₹${finalTotal})`}
              </button>
            </div>
          </div>
        );
      })()}

      {tab === 'hotels' && (
        <div className="grid gap-4 md:grid-cols-3">
          {HOTEL_LISTINGS.map((hotel) => (
            <article
              key={hotel.id}
              className="flex flex-col justify-between overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]"
            >
              <div>
                <img src={hotel.image} alt={hotel.name} className="h-40 w-full object-cover" />
                <div className="space-y-2 p-4">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span>{hotel.area}</span>
                    <span>
                      {hotel.operatorType === 'direct_partner' ? 'Direct partner' : 'External partner'}
                    </span>
                  </div>
                  <h2 className="text-sm font-semibold">{hotel.name}</h2>
                  <p className="text-xs text-[var(--text-secondary)]">{hotel.address}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{hotel.cancellationPolicy}</p>
                </div>
              </div>

              <div className="space-y-3 border-t border-[var(--border-default)] p-4">
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-base font-semibold">₹{hotel.pricePerNightInr.toLocaleString()}</span>
                    <span className="text-xs text-[var(--text-muted)]"> / night</span>
                  </div>
                  {hotel.coinEligible && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                      <Coins className="h-3 w-3" />
                      Coin eligible
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setPendingBooking({
                      kind: 'hotel',
                      itemId: hotel.id,
                      itemTitle: hotel.name,
                      area: hotel.area,
                      unitPriceInr: hotel.pricePerNightInr,
                      memberDiscountPercent: hotel.memberDiscountPercent,
                      coinEligible: hotel.coinEligible,
                      cancellationPolicy: hotel.cancellationPolicy,
                    })
                  }
                  className="w-full rounded-lg bg-[var(--accent-primary)] py-2 text-xs font-medium text-[var(--accent-primary-fg)] hover:opacity-90"
                >
                  Review &amp; Reserve
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {tab === 'packages' && (
        <div className="grid gap-4 md:grid-cols-2">
          {TRAVEL_PACKAGES.map((pkg) => {
            const discountedCount = Math.min(guests, pkg.maxMemberDiscountedTravellers);
            const fullPriceCount = Math.max(0, guests - discountedCount);
            const discountedPerPerson = Math.round(
              pkg.pricePerPersonInr * (1 - pkg.memberDiscountPercent / 100)
            );
            const estimatedTotal =
              discountedCount * discountedPerPerson + fullPriceCount * pkg.pricePerPersonInr;

            return (
              <article
                key={pkg.id}
                className="flex flex-col justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span>{pkg.area}</span>
                    <span>
                      {pkg.operatorType === 'wego_curated' ? 'Platform curated' : pkg.operatorName}
                    </span>
                  </div>
                  <h2 className="text-base font-semibold">{pkg.title}</h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {pkg.durationLabel} · Meeting point: {pkg.meetingPoint}
                  </p>
                  <ul className="space-y-1 pt-1 text-xs text-[var(--text-secondary)]">
                    {pkg.inclusions.map((inc) => (
                      <li key={inc}>• {inc}</li>
                    ))}
                  </ul>
                  <p className="pt-1 text-[11px] text-[var(--text-muted)]">{pkg.cancellationPolicy}</p>
                </div>

                <div className="mt-4 space-y-3 border-t border-[var(--border-default)] pt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Member discount ({pkg.memberDiscountPercent}%) applies to max 2 travellers
                    </span>
                    <span className="font-semibold">Est. ₹{estimatedTotal}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setPendingBooking({
                        kind: 'package',
                        itemId: pkg.id,
                        itemTitle: pkg.title,
                        area: pkg.area,
                        unitPriceInr: pkg.pricePerPersonInr,
                        memberDiscountPercent: pkg.memberDiscountPercent,
                        coinEligible: true,
                        cancellationPolicy: pkg.cancellationPolicy,
                      })
                    }
                    className="w-full rounded-lg bg-[var(--accent-primary)] py-2 text-xs font-medium text-[var(--accent-primary-fg)] hover:opacity-90"
                  >
                    Review Package ({guests} {guests === 1 ? 'traveller' : 'travellers'})
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {tab === 'reservations' && (
        <div className="space-y-3">
          {reservations.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 text-xs text-[var(--text-muted)]">
              No reservations yet. Book a hotel or package to view status and cancellation options.
            </div>
          ) : (
            reservations.map((bk) => (
              <div
                key={bk.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{bk.itemTitle}</span>
                    <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] uppercase">
                      {bk.status}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {bk.area} · {bk.guests} {bk.guests === 1 ? 'traveller' : 'travellers'} · Paid ₹
                    {bk.finalTotalInr}
                    {bk.coinsRedeemed > 0 ? ` (${bk.coinsRedeemed} coins redeemed)` : ''}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">{bk.cancellationPolicy}</p>
                </div>

                {bk.status === 'confirmed' && (
                  <button
                    type="button"
                    onClick={() => handleCancel(bk.id)}
                    className="rounded-md border border-[var(--border-default)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-subtle)]"
                  >
                    Cancel Booking
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'merchants' && (
        <div className="space-y-4">
          {activeQr && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center gap-4">
                <svg
                  width="56"
                  height="56"
                  viewBox="0 0 28 28"
                  aria-label="Single-use redemption QR code"
                  className="shrink-0 rounded border border-[var(--border-default)] bg-white p-1"
                >
                  <rect x="2" y="2" width="7" height="7" fill="#0f172a" />
                  <rect x="3.5" y="3.5" width="4" height="4" fill="#ffffff" />
                  <rect x="4.5" y="4.5" width="2" height="2" fill="#0f172a" />
                  <rect x="19" y="2" width="7" height="7" fill="#0f172a" />
                  <rect x="20.5" y="3.5" width="4" height="4" fill="#ffffff" />
                  <rect x="21.5" y="4.5" width="2" height="2" fill="#0f172a" />
                  <rect x="2" y="19" width="7" height="7" fill="#0f172a" />
                  <rect x="3.5" y="20.5" width="4" height="4" fill="#ffffff" />
                  <rect x="4.5" y="21.5" width="2" height="2" fill="#0f172a" />
                  {Array.from({ length: 16 }).map((_, idx) => {
                    const code = activeQr.token.charCodeAt(idx % activeQr.token.length) + idx * 7;
                    if (code % 2 === 0) return null;
                    const x = 11 + (idx % 4) * 3;
                    const y = 11 + Math.floor(idx / 4) * 3;
                    return <rect key={idx} x={x} y={y} width="2.4" height="2.4" fill="#0f172a" />;
                  })}
                </svg>
                <div className="space-y-1">
                  <p className="flex items-center gap-1.5 text-sm font-semibold">
                    <QrCode className="h-4 w-4" />
                    Single-Use Token: <span className="font-mono">{activeQr.token}</span>
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {activeQr.merchantName} · {activeQr.offerTitle} ({activeQr.coinCost} coins · Your balance: {coinBalance})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSimulateMerchantScan}
                className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-subtle)]"
              >
                Simulate Merchant Scan (Demo)
              </button>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            {merchants.map((m) => (
              <article
                key={m.id}
                className="flex flex-col justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span>{m.category}</span>
                    <span>{m.area}</span>
                  </div>
                  <h2 className="text-sm font-semibold">{m.name}</h2>
                  <p className="text-xs text-[var(--text-secondary)]">{m.offerTitle}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {m.address} · {m.openingHours}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleGenerateQr(m.id)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-default)] py-2 text-xs font-medium hover:bg-[var(--bg-subtle)]"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  <span>Redeem ({m.coinCost} coins)</span>
                </button>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
