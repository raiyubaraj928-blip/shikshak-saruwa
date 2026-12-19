import { formatWardLabel, isPrimaryLevel } from '../data/nepalAdminData';
import type {
  ApplicantFourWayLoop,
  ApplicantThreeWayLoop,
  DirectoryFilters,
  MatcherCriteria,
  PersonalThreeWayChain,
  ThreeWayChain,
  TransferListing,
} from '../types';

function wardCompatible(teacherWard?: string, preferredWard?: string): boolean {
  if (!preferredWard) return true;
  if (!teacherWard) return true;
  return teacherWard === preferredWard;
}

export function isMutualMatchBetween(a: TransferListing, b: TransferListing): boolean {
  if (!a || !b || a.id === b.id) return false;
  if (a.level !== b.level) return false;
  if (!isPrimaryLevel(a.level) && a.subject !== b.subject) return false;

  const aCurrentInBDesired = b.desiredLocations.some(
    (loc) =>
      loc.palika === a.currentPalika &&
      loc.district === a.currentDistrict &&
      wardCompatible(a.currentWard, loc.ward)
  );
  const bCurrentInADesired = a.desiredLocations.some(
    (loc) =>
      loc.palika === b.currentPalika &&
      loc.district === b.currentDistrict &&
      wardCompatible(b.currentWard, loc.ward)
  );

  return aCurrentInBDesired && bCurrentInADesired;
}

export function findMutualPartnersFor(
  teacher: TransferListing,
  listings: TransferListing[]
): TransferListing[] {
  return listings.filter((other) => isMutualMatchBetween(teacher, other));
}

export function isExactMatchWithMatcher(
  item: TransferListing,
  matcher: MatcherCriteria
): boolean {
  if (!matcher.curDist || !matcher.curPalika || !matcher.desDist || !matcher.desPalika) {
    return false;
  }
  if (matcher.level && item.level !== matcher.level) return false;
  if (!isPrimaryLevel(matcher.level) && matcher.subject && item.subject !== matcher.subject) {
    return false;
  }

  const itemAtDesiredPalika =
    item.currentDistrict === matcher.desDist &&
    item.currentPalika === matcher.desPalika &&
    (!matcher.desWard || item.currentWard === matcher.desWard);

  const itemWantsCurrentPalika = item.desiredLocations.some(
    (loc) =>
      loc.district === matcher.curDist &&
      loc.palika === matcher.curPalika &&
      wardCompatible(matcher.curWard, loc.ward)
  );

  return itemAtDesiredPalika && itemWantsCurrentPalika;
}

export function getPartialMatchReason(
  item: TransferListing,
  matcher: MatcherCriteria
): string | null {
  if (!matcher.curDist || !matcher.curPalika || !matcher.desDist || !matcher.desPalika) {
    return null;
  }
  if (isExactMatchWithMatcher(item, matcher)) return null;

  if (matcher.level && item.level !== matcher.level) return null;
  if (!isPrimaryLevel(matcher.level) && matcher.subject && item.subject !== matcher.subject) {
    return null;
  }

  const itemAtDesDist = item.currentDistrict === matcher.desDist;
  const itemAtDesPalika = itemAtDesDist && item.currentPalika === matcher.desPalika;
  const itemWantsCurDist = item.desiredLocations.some((l) => l.district === matcher.curDist);
  const itemWantsCurPalika = item.desiredLocations.some(
    (l) => l.district === matcher.curDist && l.palika === matcher.curPalika
  );

  // Same exact Palika pair, but different Ward when user narrowed by Ward
  if (itemAtDesPalika && itemWantsCurPalika) {
    const wardHint = item.currentWard ? ` (${formatWardLabel(item.currentWard)})` : '';
    return `एउटै पालिका मिलान, फरक वडा${wardHint}`;
  }

  if (itemAtDesDist && itemWantsCurDist) {
    if (itemAtDesPalika) {
      return `चाहेको पालिकामा कार्यरत · ${matcher.curDist} जिल्लाको अन्य पालिका चाहने`;
    }
    if (itemWantsCurPalika) {
      return `${matcher.desDist} (नजिकको पालिका) · तपाईंको हालको पालिका चाहने`;
    }
    return `एउटै जिल्ला मिलान (${matcher.desDist} ⇄ ${matcher.curDist})`;
  }

  if (itemAtDesPalika) {
    return `तपाईं जान चाहेको पालिका (${matcher.desPalika}) मा कार्यरत`;
  }

  if (itemWantsCurPalika) {
    return `तपाईंको हालको पालिका (${matcher.curPalika}) मा सरुवा हुन चाहने`;
  }

  if (itemAtDesDist) {
    return `तपाईं जान चाहेको जिल्ला (${matcher.desDist}) को नजिकको पालिकामा कार्यरत`;
  }

  return null;
}

export function passesDirectoryFilters(
  item: TransferListing,
  filters: DirectoryFilters
): boolean {
  const keyword = filters.search.trim().toLowerCase();
  if (keyword) {
    const prefText = item.desiredLocations
      .map((l) => `${l.province} ${l.district} ${l.palika} ${l.ward ? formatWardLabel(l.ward) : ''}`)
      .join(' ');
    const curWardText = item.currentWard ? formatWardLabel(item.currentWard) : '';
    const hay = `${item.name} ${item.school} ${item.currentProvince} ${item.currentDistrict} ${item.currentPalika} ${curWardText} ${prefText} ${item.appointmentDate ?? ''} ${item.grade ?? ''} ${item.remarks}`.toLowerCase();
    if (!hay.includes(keyword)) return false;
  }

  if (filters.transferType && item.transferType !== filters.transferType) return false;
  if (filters.appointmentType && item.appointmentType !== filters.appointmentType) return false;
  if (filters.grade && item.grade !== filters.grade) return false;
  if (filters.fromProv && item.currentProvince !== filters.fromProv) return false;
  if (filters.fromDist && item.currentDistrict !== filters.fromDist) return false;
  if (filters.fromPalika && item.currentPalika !== filters.fromPalika) return false;
  if (filters.fromWard && item.currentWard !== filters.fromWard) return false;

  if (filters.toProv || filters.toDist || filters.toPalika || filters.toWard) {
    const matchesAnyDesired = item.desiredLocations.some((loc) => {
      if (filters.toProv && loc.province !== filters.toProv) return false;
      if (filters.toDist && loc.district !== filters.toDist) return false;
      if (filters.toPalika && loc.palika !== filters.toPalika) return false;
      if (filters.toWard && loc.ward !== filters.toWard) return false;
      return true;
    });
    if (!matchesAnyDesired) return false;
  }

  if (filters.level && item.level !== filters.level) return false;
  if (filters.subject && item.subject !== filters.subject) return false;

  return true;
}

export const EMPTY_MATCHER: MatcherCriteria = {
  curProv: '',
  curDist: '',
  curPalika: '',
  curWard: '',
  desProv: '',
  desDist: '',
  desPalika: '',
  desWard: '',
  level: '',
  subject: '',
};

export const EMPTY_FILTERS: DirectoryFilters = {
  search: '',
  transferType: '',
  fromProv: '',
  fromDist: '',
  fromPalika: '',
  fromWard: '',
  toProv: '',
  toDist: '',
  toPalika: '',
  toWard: '',
  level: '',
  subject: '',
  appointmentType: '',
  grade: '',
};

function compatibleAcademic(a: TransferListing, b: TransferListing): boolean {
  if (a.level !== b.level) return false;
  if (!isPrimaryLevel(a.level) && a.subject !== b.subject) return false;
  return true;
}

function wantsLocation(
  teacher: TransferListing,
  targetDistrict: string,
  targetPalika: string,
  targetWard?: string
): boolean {
  return teacher.desiredLocations.some(
    (loc) =>
      loc.district === targetDistrict &&
      loc.palika === targetPalika &&
      wardCompatible(targetWard, loc.ward)
  );
}

/**
 * Finds unique directed 3-way mutual transfer cycles (A -> B -> C -> A)
 * where A wants B's palika, B wants C's palika, and C wants A's palika.
 */
export function findThreeWayChains(listings: TransferListing[]): ThreeWayChain[] {
  const seen = new Set<string>();
  const chains: ThreeWayChain[] = [];

  for (let i = 0; i < listings.length; i++) {
    const a = listings[i];
    for (let j = 0; j < listings.length; j++) {
      if (i === j) continue;
      const b = listings[j];
      if (!compatibleAcademic(a, b)) continue;
      if (!wantsLocation(a, b.currentDistrict, b.currentPalika, b.currentWard)) continue;

      for (let k = 0; k < listings.length; k++) {
        if (k === i || k === j) continue;
        const c = listings[k];
        if (!compatibleAcademic(b, c)) continue;
        if (!wantsLocation(b, c.currentDistrict, c.currentPalika, c.currentWard)) continue;
        if (!wantsLocation(c, a.currentDistrict, a.currentPalika, a.currentWard)) continue;

        // Canonicalize cycle rotation by smallest teacher id to avoid duplicate triplets
        const triple: [TransferListing, TransferListing, TransferListing] = [a, b, c];
        const minIdx = triple.reduce(
          (best, cur, idx) => (cur.id < triple[best].id ? idx : best),
          0
        );
        const ordered: [TransferListing, TransferListing, TransferListing] = [
          triple[minIdx],
          triple[(minIdx + 1) % 3],
          triple[(minIdx + 2) % 3],
        ];
        const key = ordered.map((t) => t.id).join('::');
        if (seen.has(key)) continue;
        seen.add(key);

        chains.push({
          id: key,
          teachers: ordered,
          level: ordered[0].level,
          subject: ordered[0].subject,
        });
      }
    }
  }

  return chains;
}

/**
 * Finds 3-way chains for a user's search criteria (YOU -> B -> C -> YOU)
 * where B works at user's desired palika, B wants C's palika, and C wants user's current palika.
 */
export function findPersonalThreeWayChains(
  criteria: MatcherCriteria,
  listings: TransferListing[]
): PersonalThreeWayChain[] {
  if (!criteria.curDist || !criteria.curPalika || !criteria.desDist || !criteria.desPalika) {
    return [];
  }

  const results: PersonalThreeWayChain[] = [];
  const seen = new Set<string>();

  for (const b of listings) {
    if (criteria.level && b.level !== criteria.level) continue;
    if (
      !isPrimaryLevel(criteria.level) &&
      criteria.subject &&
      b.subject !== criteria.subject
    ) {
      continue;
    }
    const bAtDesired =
      b.currentDistrict === criteria.desDist &&
      b.currentPalika === criteria.desPalika &&
      (!criteria.desWard || b.currentWard === criteria.desWard);
    if (!bAtDesired) continue;

    for (const c of listings) {
      if (c.id === b.id) continue;
      if (!compatibleAcademic(b, c)) continue;
      if (!wantsLocation(b, c.currentDistrict, c.currentPalika, c.currentWard)) continue;
      if (!wantsLocation(c, criteria.curDist, criteria.curPalika, criteria.curWard)) continue;

      const key = `${b.id}::${c.id}`;
      if (seen.has(key)) continue;
      seen.add(key);

      results.push({
        id: key,
        b,
        c,
        userPalika: criteria.curPalika,
        userDistrict: criteria.curDist,
        targetPalika: criteria.desPalika,
        targetDistrict: criteria.desDist,
        level: b.level,
        subject: b.subject,
      });
    }
  }

  return results;
}

/**
 * Finds closed 3-way cyclic mutual transfer loops strictly anchored on the applicant:
 * A (applicant) -> B -> C -> A, where A, B, C are 3 distinct teachers of matching level/subject.
 */
export function findApplicantThreeWayLoops(
  applicant: TransferListing,
  pool: TransferListing[],
  limit = 50
): ApplicantThreeWayLoop[] {
  const compatible = pool.filter(
    (other) => other.id !== applicant.id && compatibleAcademic(applicant, other)
  );
  const results: ApplicantThreeWayLoop[] = [];
  const seen = new Set<string>();

  for (const b of compatible) {
    if (!wantsLocation(applicant, b.currentDistrict, b.currentPalika, b.currentWard)) {
      continue;
    }

    for (const c of compatible) {
      if (c.id === b.id) continue;
      if (!wantsLocation(b, c.currentDistrict, c.currentPalika, c.currentWard)) continue;
      if (
        !wantsLocation(
          c,
          applicant.currentDistrict,
          applicant.currentPalika,
          applicant.currentWard
        )
      ) {
        continue;
      }

      const key = `${applicant.id}::${b.id}::${c.id}`;
      if (seen.has(key)) continue;
      seen.add(key);

      results.push({
        id: key,
        applicant,
        members: [b, c],
        level: applicant.level,
        subject: applicant.subject,
      });

      if (results.length >= limit) return results;
    }
  }

  return results;
}

/**
 * Finds closed 4-way cyclic mutual transfer loops strictly anchored on the applicant:
 * A (applicant) -> B -> C -> D -> A, where A, B, C, D are 4 distinct teachers of matching level/subject.
 */
export function findApplicantFourWayLoops(
  applicant: TransferListing,
  pool: TransferListing[],
  limit = 50
): ApplicantFourWayLoop[] {
  const compatible = pool.filter(
    (other) => other.id !== applicant.id && compatibleAcademic(applicant, other)
  );
  const results: ApplicantFourWayLoop[] = [];
  const seen = new Set<string>();

  // Pre-filter teachers who want to return to the applicant's current palika (possible D nodes)
  const returningToA = compatible.filter((t) =>
    wantsLocation(t, applicant.currentDistrict, applicant.currentPalika, applicant.currentWard)
  );
  if (returningToA.length === 0) return results;

  for (const b of compatible) {
    if (!wantsLocation(applicant, b.currentDistrict, b.currentPalika, b.currentWard)) {
      continue;
    }

    for (const c of compatible) {
      if (c.id === b.id) continue;
      if (!wantsLocation(b, c.currentDistrict, c.currentPalika, c.currentWard)) continue;

      for (const d of returningToA) {
        if (d.id === b.id || d.id === c.id) continue;
        if (!wantsLocation(c, d.currentDistrict, d.currentPalika, d.currentWard)) continue;

        const key = `${applicant.id}::${b.id}::${c.id}::${d.id}`;
        if (seen.has(key)) continue;
        seen.add(key);

        results.push({
          id: key,
          applicant,
          members: [b, c, d],
          level: applicant.level,
          subject: applicant.subject,
        });

        if (results.length >= limit) return results;
      }
    }
  }

  return results;
}

