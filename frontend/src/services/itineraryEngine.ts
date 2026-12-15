import {
  GeneratedItinerary,
  ItineraryInput,
  ItineraryStop,
  Place,
  TransportMode,
  TravelLeg,
} from '@/types/domain';

/**
 * Haversine great-circle distance in kilometers.
 */
export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function estimateLeg(fromLat: number, fromLng: number, to: Place, preferredModes: TransportMode[]): {
  distKm: number;
  durationMin: number;
  mode: TransportMode;
  costInr: number;
} {
  const distKm = Math.max(0.4, Number(distanceKm(fromLat, fromLng, to.latitude, to.longitude).toFixed(1)));
  const intersection = preferredModes.filter((m) => to.transportAccess.includes(m));
  const mode: TransportMode =
    distKm <= 1.2 && preferredModes.includes('walking')
      ? 'walking'
      : intersection[0] || preferredModes[0] || 'public_transport';

  let speedKmh = 18;
  let costPerKm = 6;
  let baseCost = 10;

  if (mode === 'walking') {
    speedKmh = 4.5;
    costPerKm = 0;
    baseCost = 0;
  } else if (mode === 'metro' || mode === 'local_train') {
    speedKmh = 28;
    costPerKm = 2;
    baseCost = 10;
  } else if (mode === 'taxi' || mode === 'private_vehicle') {
    speedKmh = 22;
    costPerKm = 24;
    baseCost = 30;
  } else if (mode === 'toto') {
    speedKmh = 16;
    const isRain = false;
    return {
      distKm,
      durationMin: Math.max(8, Math.round((distKm / speedKmh) * 60) + 5),
      mode,
      costInr: distKm <= 2 ? (isRain ? 15 : 10) : distKm <= 3 ? 20 : 30,
    };
  } else if (mode === 'auto') {
    speedKmh = 18;
    costPerKm = 12;
    baseCost = 15;
  }

  const durationMin = Math.max(8, Math.round((distKm / speedKmh) * 60) + (mode === 'walking' ? 0 : 6));
  const costInr = mode === 'walking' ? 0 : Math.round(baseCost + distKm * costPerKm);
  return { distKm, durationMin, mode, costInr };
}

function formatClock(minutesFrom9AM: number): string {
  const total = 9 * 60 + minutesFrom9AM;
  const h24 = Math.floor(total / 60) % 24;
  const mins = total % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${period}`;
}

/**
 * Controlled 9-stage itinerary generation pipeline:
 * 1. Context -> 2. Geospatial radius retrieval -> 3. Enrichment ->
 * 4. Candidate ranking -> 5-6. Nearest-neighbour route ordering ->
 * 7. Deterministic budget validation -> 8. Time validation -> 9. Output.
 */
export function generateItinerary(input: ItineraryInput, allPlaces: Place[]): GeneratedItinerary {
  const warnings: string[] = [];
  const totalGroupBudget =
    input.budgetScope === 'per_person' ? input.budgetAmount * input.travellers : input.budgetAmount;

  // Stage 2: Dynamic radius based on available time and transport mode
  const hasFastTransit = input.transport.some((t) =>
    ['metro', 'local_train', 'taxi', 'private_vehicle', 'public_transport'].includes(t)
  );
  const maxRadiusKm =
    input.maxDistanceKm ??
    (input.transport.length === 1 && input.transport[0] === 'walking'
      ? Math.min(5, (input.durationMinutes / 60) * 1.8)
      : hasFastTransit
      ? Math.min(28, Math.max(8, (input.durationMinutes / 60) * 4.2))
      : Math.min(14, (input.durationMinutes / 60) * 2.5));

  const avoidSet = new Set(input.avoidPlaceIds || []);
  const mustSet = new Set(input.mustVisitPlaceIds || []);

  // Filter candidates within geographical radius
  const candidatesWithDist = allPlaces
    .filter((p) => !avoidSet.has(p.id))
    .map((place) => ({
      place,
      distFromOrigin: distanceKm(input.origin.latitude, input.origin.longitude, place.latitude, place.longitude),
    }))
    .filter((item) => item.distFromOrigin <= maxRadiusKm || mustSet.has(item.place.id));

  if (candidatesWithDist.length === 0) {
    warnings.push(
      `No verified destinations found within ${maxRadiusKm.toFixed(1)} km of ${input.origin.label}. Expanded search to nearest available places.`
    );
    const nearest = [...allPlaces]
      .map((place) => ({
        place,
        distFromOrigin: distanceKm(input.origin.latitude, input.origin.longitude, place.latitude, place.longitude),
      }))
      .sort((a, b) => a.distFromOrigin - b.distFromOrigin)
      .slice(0, 6);
    candidatesWithDist.push(...nearest);
  }

  // Stage 4: Score candidates on relevance, crowd preference, hidden-gem preference, proximity
  const interestSet = new Set(input.interests);
  const scored = candidatesWithDist.map(({ place, distFromOrigin }) => {
    let score = 0;

    // Interest match
    for (const tag of place.classification) {
      if (interestSet.has(tag)) score += 30;
    }
    if (interestSet.has(place.category)) score += 20;

    // Crowd preference
    if (input.crowdPreference === 'less_crowded') {
      if (place.crowdLevel === 'low') score += 28;
      else if (place.crowdLevel === 'high') score -= 18;
    }

    // Hidden gem boost
    if (interestSet.has('hidden_gems') && place.classification.includes('hidden_gem')) {
      score += 25;
    }

    // Proximity score (closer to origin gets higher base relevance)
    score += Math.max(0, 25 - distFromOrigin * 1.4);

    // Must-visit override
    if (mustSet.has(place.id)) score += 200;

    return { place, score, distFromOrigin };
  });

  scored.sort((a, b) => b.score - a.score);

  const targetStopCount =
    input.pace === 'relaxed'
      ? Math.max(2, Math.min(4, Math.floor(input.durationMinutes / 95)))
      : input.pace === 'balanced'
      ? Math.max(2, Math.min(5, Math.floor(input.durationMinutes / 75)))
      : Math.max(3, Math.min(6, Math.floor(input.durationMinutes / 60)));

  const topPool = scored.slice(0, Math.min(scored.length, targetStopCount + 4)).map((s) => s.place);

  // Stage 5-6: Nearest-neighbour route ordering starting from user's origin
  const remaining = [...topPool];
  const ordered: Place[] = [];
  let curLat = input.origin.latitude;
  let curLng = input.origin.longitude;

  while (remaining.length > 0 && ordered.length < targetStopCount) {
    remaining.sort(
      (a, b) => distanceKm(curLat, curLng, a.latitude, a.longitude) - distanceKm(curLat, curLng, b.latitude, b.longitude)
    );
    const next = remaining.shift()!;
    ordered.push(next);
    curLat = next.latitude;
    curLng = next.longitude;
  }

  // Stage 7-8: Deterministic time & budget validation
  const stops: ItineraryStop[] = [];
  let elapsedMin = 0;
  let prevLat = input.origin.latitude;
  let prevLng = input.origin.longitude;
  let prevLabel = input.origin.label;

  let transportTotal = 0;
  let entryTotal = 0;
  let foodTotal = 0;

  for (const place of ordered) {
    const legEst = estimateLeg(prevLat, prevLng, place, input.transport);
    const visitMinutes =
      input.pace === 'relaxed' ? place.estimatedDurationMin : Math.max(35, Math.round(place.estimatedDurationMin * 0.85));

    if (elapsedMin + legEst.durationMin + visitMinutes > input.durationMinutes && stops.length >= 2) {
      break;
    }

    const legCostForGroup = legEst.mode === 'taxi' || legEst.mode === 'auto' || legEst.mode === 'private_vehicle'
      ? legEst.costInr
      : legEst.costInr * input.travellers;

    const entryCostForGroup = place.entryFeeInr * input.travellers;
    const foodCostForGroup = Math.max(0, place.estimatedSpendInr - place.entryFeeInr) * input.travellers;

    const leg: TravelLeg = {
      fromLabel: prevLabel,
      toLabel: place.name,
      distanceKm: legEst.distKm,
      durationMin: legEst.durationMin,
      mode: legEst.mode,
      estimatedCostInr: legCostForGroup,
    };

    elapsedMin += legEst.durationMin;
    const arrivalTime = formatClock(elapsedMin);
    elapsedMin += visitMinutes;
    const departureTime = formatClock(elapsedMin);

    stops.push({
      order: stops.length + 1,
      place,
      arrivalTime,
      departureTime,
      visitMinutes,
      entryFeeInr: entryCostForGroup,
      foodOrActivityInr: foodCostForGroup,
      notes: place.signatureItems?.length
        ? `Try: ${place.signatureItems.join(' · ')}`
        : `${place.openingHours}`,
      legFromPrevious: leg,
    });

    transportTotal += legCostForGroup;
    entryTotal += entryCostForGroup;
    foodTotal += foodCostForGroup;

    prevLat = place.latitude;
    prevLng = place.longitude;
    prevLabel = place.name;
  }

  const totalEstimatedInr = transportTotal + entryTotal + foodTotal;
  const withinBudget = totalEstimatedInr <= totalGroupBudget;

  if (!withinBudget) {
    warnings.push(
      `Estimated group spend (₹${totalEstimatedInr}) exceeds your ₹${totalGroupBudget} limit by ₹${totalEstimatedInr - totalGroupBudget}. Consider removing a paid food stop or switching to public transit.`
    );
  }

  const usedIds = new Set(stops.map((s) => s.place.id));
  const alternatives = scored
    .map((s) => s.place)
    .filter((p) => !usedIds.has(p.id))
    .slice(0, 3);

  return {
    id: `itin-${Date.now()}`,
    title: `${input.origin.area || input.origin.label} · ${Math.round(input.durationMinutes / 60)}h ${
      input.travelMode === 'pair' ? 'Pair' : 'Solo'
    } Journey`,
    createdAt: new Date().toISOString(),
    input,
    totalDurationMinutes: elapsedMin,
    stops,
    budget: {
      transportInr: transportTotal,
      entryFeesInr: entryTotal,
      foodAndLocalInr: foodTotal,
      totalEstimatedInr,
      perPersonInr: Math.round(totalEstimatedInr / Math.max(1, input.travellers)),
      withinBudget,
      budgetLimitInr: totalGroupBudget,
    },
    alternatives,
    warnings,
    dataFreshness: 'Verified local catalog · Nov 2026',
  };
}
