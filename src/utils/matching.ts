import { formatWardLabel, isPrimaryLevel } from '../data/nepalAdminData';
import type {
  ApplicantFourWayLoop,
  ApplicantThreeWayLoop,
  DirectoryFilters,
  MatcherCriteria,
  MatchEvaluation,
  PersonalThreeWayChain,
  ThreeWayChain,
  TransferListing,
} from '../types';

function wardCompatible(teacherWard?: string, preferredWard?: string): boolean {
  if (!preferredWard) return true;
  if (!teacherWard) return true;
  return teacherWard === preferredWard;
}

type DirectionQuality = 'exact' | 'palika_diff_ward' | 'district' | 'none';

function compatibleGrade(gradeA?: string, gradeB?: string): boolean {
  const a = (gradeA ?? '').trim();
  const b = (gradeB ?? '').trim();
  if (!a || !b) return false;
  return a === b;
}

function compatibleAppointmentType(typeA?: string, typeB?: string): boolean {
  const a = (typeA ?? '').trim();
  const b = (typeB ?? '').trim();
  if (!a || !b) return false;
  return a === b;
}

function getDirectionQuality(
  teacher: TransferListing,
  other: TransferListing
): DirectionQuality {
  let hasPalikaDiffWard = false;
  let hasDistrict = false;

  for (const loc of other.desiredLocations) {
    if (loc.district !== teacher.currentDistrict) continue;
    if (loc.palika === teacher.currentPalika) {
      if (wardCompatible(teacher.currentWard, loc.ward)) {
        return 'exact';
      }
      hasPalikaDiffWard = true;
    } else {
      hasDistrict = true;
    }
  }

  if (hasPalikaDiffWard) return 'palika_diff_ward';
  if (hasDistrict) return 'district';
  return 'none';
}

function evaluateLoopEdges(
  edges: DirectionQuality[],
  isIntraDistrict: boolean
): MatchEvaluation {
  if (edges.some((e) => e === 'none')) {
    return { score: 0, tier: 'none', reason: '' };
  }

  const allExact = edges.every((e) => e === 'exact');
  const isPalikaEdge = (e: DirectionQuality) =>
    e === 'exact' || e === 'palika_diff_ward';
  const allPalika = edges.every(isPalikaEdge);
  const anyPalika = edges.some(isPalikaEdge);

  if (isIntraDistrict) {
    // Intra-district (अन्तर-पालिका): desired Palika MUST match on all sides
    if (!allPalika) {
      return { score: 0, tier: 'none', reason: '' };
    }
    if (allExact) {
      return {
        score: 100,
        tier: 'exact',
        reason: 'अन्तर-पालिका: तह, श्रेणी, नियुक्ति प्रकार र चाहेको पालिका पूर्ण मिलान',
      };
    }
    return {
      score: 80,
      tier: 'close',
      reason: 'अन्तर-पालिका: एउटै पालिका मिलान (फरक वडा)',
    };
  }

  // Inter-district (अन्तर-जिल्ला)
  if (allExact) {
    return {
      score: 100,
      tier: 'exact',
      reason: 'अन्तर-जिल्ला: जिल्ला र पालिका पूर्ण मिलान',
    };
  }
  if (allPalika) {
    return {
      score: 80,
      tier: 'close',
      reason: 'अन्तर-जिल्ला: पालिका मिलान (फरक वडा)',
    };
  }
  if (anyPalika) {
    return {
      score: 80,
      tier: 'close',
      reason: 'अन्तर-जिल्ला: एकतर्फ जिल्ला+पालिका र अर्कोतर्फ सोही जिल्ला (पालिका फरक)',
    };
  }
  return {
    score: 50,
    tier: 'district',
    reason: 'अन्तर-जिल्ला: चाहेको जिल्ला मात्र मिलान (पालिका फरक)',
  };
}

/**
 * Evaluates mutual transfer match score between two teachers:
 * Mandatory for ALL (2/3/4-way):
 *   - level (तह) matches
 *   - grade (श्रेणी) matches (must be non-empty)
 *   - appointmentType (नियुक्तिको किसिम) matches (must be non-empty)
 *   - subject (विषय) matches for मा.वि. / नि.मा.वि. (NOT required for प्रा.वि.)
 * Intra-district (अन्तर-पालिका, same district):
 *   - 100%: exact palika & ward compatible on both sides
 *   -  80%: exact palika on both sides (different ward)
 *   -   0%: palika mismatch inside the same district
 * Inter-district (अन्तर-जिल्ला, different districts):
 *   - 100%: both directions match exact district + palika (ward compatible)
 *   -  80%: one direction matches district + palika & other matches same district (or same palika diff ward)
 *   -  50%: both directions match desired district only (different palika)
 *   -   0%: not a mutual match
 */
export function evaluateMutualMatchScore(
  a: TransferListing,
  b: TransferListing
): MatchEvaluation {
  if (!a || !b || a.id === b.id) {
    return { score: 0, tier: 'none', reason: '' };
  }
  if (!compatibleAcademic(a, b)) {
    return { score: 0, tier: 'none', reason: '' };
  }

  const aInB = getDirectionQuality(a, b);
  const bInA = getDirectionQuality(b, a);
  const isIntraDistrict = a.currentDistrict === b.currentDistrict;

  return evaluateLoopEdges([aInB, bInA], isIntraDistrict);
}

export function isMutualMatchBetween(a: TransferListing, b: TransferListing): boolean {
  return evaluateMutualMatchScore(a, b).score === 100;
}

export function findMutualPartnersFor(
  teacher: TransferListing,
  listings: TransferListing[]
): TransferListing[] {
  return listings.filter((other) => isMutualMatchBetween(teacher, other));
}

export interface ScoredPartnerMatch {
  partner: TransferListing;
  evaluation: MatchEvaluation;
}

export function findScoredPartnersFor(
  teacher: TransferListing,
  listings: TransferListing[]
): ScoredPartnerMatch[] {
  const results: ScoredPartnerMatch[] = [];
  for (const other of listings) {
    const evaluation = evaluateMutualMatchScore(teacher, other);
    if (evaluation.score >= 50) {
      results.push({ partner: other, evaluation });
    }
  }
  results.sort((x, y) => y.evaluation.score - x.evaluation.score);
  return results;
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
  if (!compatibleGrade(a.grade, b.grade)) return false;
  if (!compatibleAppointmentType(a.appointmentType, b.appointmentType)) return false;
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
 * A (applicant) -> B -> C -> A, enforcing level + grade + appointmentType (+ subject for non-primary).
 * Intra-district loops require palika match (100% / 80%).
 * Inter-district loops are scored 100% / 80% / 50%.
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
  const scanCap = Math.max(limit * 4, 200);

  for (const b of compatible) {
    const edgeAB = getDirectionQuality(b, applicant);
    if (edgeAB === 'none') continue;

    for (const c of compatible) {
      if (c.id === b.id) continue;
      const edgeBC = getDirectionQuality(c, b);
      if (edgeBC === 'none') continue;
      const edgeCA = getDirectionQuality(applicant, c);
      if (edgeCA === 'none') continue;

      const isIntraDistrict =
        applicant.currentDistrict === b.currentDistrict &&
        b.currentDistrict === c.currentDistrict;
      const evaluated = evaluateLoopEdges([edgeAB, edgeBC, edgeCA], isIntraDistrict);
      if (evaluated.score < 50) continue;

      const key = `${applicant.id}::${b.id}::${c.id}`;
      if (seen.has(key)) continue;
      seen.add(key);

      results.push({
        id: key,
        applicant,
        members: [b, c],
        level: applicant.level,
        subject: applicant.subject,
        grade: applicant.grade,
        score: evaluated.score as 100 | 80 | 50,
        reason: evaluated.reason,
        isIntraDistrict,
      });

      if (results.length >= scanCap) break;
    }
    if (results.length >= scanCap) break;
  }

  results.sort((x, y) => y.score - x.score);
  return results.slice(0, limit);
}

/**
 * Finds closed 4-way cyclic mutual transfer loops strictly anchored on the applicant:
 * A (applicant) -> B -> C -> D -> A, enforcing level + grade + appointmentType (+ subject for non-primary).
 * Intra-district loops require palika match (100% / 80%).
 * Inter-district loops are scored 100% / 80% / 50%.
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
  const scanCap = Math.max(limit * 4, 200);

  // Pre-filter teachers who want to return to the applicant's current district/palika (possible D nodes)
  const returningToA = compatible
    .map((t) => ({ teacher: t, edgeDA: getDirectionQuality(applicant, t) }))
    .filter((entry) => entry.edgeDA !== 'none');
  if (returningToA.length === 0) return results;

  for (const b of compatible) {
    const edgeAB = getDirectionQuality(b, applicant);
    if (edgeAB === 'none') continue;

    for (const c of compatible) {
      if (c.id === b.id) continue;
      const edgeBC = getDirectionQuality(c, b);
      if (edgeBC === 'none') continue;

      for (const { teacher: d, edgeDA } of returningToA) {
        if (d.id === b.id || d.id === c.id) continue;
        const edgeCD = getDirectionQuality(d, c);
        if (edgeCD === 'none') continue;

        const isIntraDistrict =
          applicant.currentDistrict === b.currentDistrict &&
          b.currentDistrict === c.currentDistrict &&
          c.currentDistrict === d.currentDistrict;
        const evaluated = evaluateLoopEdges(
          [edgeAB, edgeBC, edgeCD, edgeDA],
          isIntraDistrict
        );
        if (evaluated.score < 50) continue;

        const key = `${applicant.id}::${b.id}::${c.id}::${d.id}`;
        if (seen.has(key)) continue;
        seen.add(key);

        results.push({
          id: key,
          applicant,
          members: [b, c, d],
          level: applicant.level,
          subject: applicant.subject,
          grade: applicant.grade,
          score: evaluated.score as 100 | 80 | 50,
          reason: evaluated.reason,
          isIntraDistrict,
        });

        if (results.length >= scanCap) break;
      }
      if (results.length >= scanCap) break;
    }
    if (results.length >= scanCap) break;
  }

  results.sort((x, y) => y.score - x.score);
  return results.slice(0, limit);
}

