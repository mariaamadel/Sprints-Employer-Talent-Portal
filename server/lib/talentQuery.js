// Sprint 2 (advanced JavaScript): candidate ranking and result shaping are built
// from map, filter and reduce over plain arrays, so the same logic can run on a
// Mongo result set or an in memory fixture.

const AVAILABILITY_LABELS = {
  actively_interviewing: 'Actively Interviewing',
  open_to_offers: 'Open to Offers',
  employed: 'Employed',
  not_available: 'Not Available',
  unknown: 'Unknown',
};

const CANDIDATE_STATUSES = ['new', 'shortlisted', 'interviewing', 'offer', 'placed', 'passed'];

function normalizeSkillList(input) {
  if (!input) return [];
  const source = Array.isArray(input) ? input : String(input).split(',');
  const seen = new Set();
  return source.reduce((list, item) => {
    const value = String(item).trim().toLowerCase();
    if (value && !seen.has(value)) {
      seen.add(value);
      list.push(value);
    }
    return list;
  }, []);
}

// Score is the share of requested skills the learner holds, weighted by the
// grader score, so an exact match with a stronger portfolio ranks first.
function skillMatchScore(learnerSkills, requiredSkills) {
  if (requiredSkills.length === 0) return null;
  const held = new Set(learnerSkills);
  const matched = requiredSkills.filter((skill) => held.has(skill));
  const coverage = matched.length / requiredSkills.length;
  return Math.round(coverage * 70 + (learnerSkills.length > 0 ? 30 : 0));
}

function matchesSkills(learnerSkills, requiredSkills, mode = 'all') {
  if (requiredSkills.length === 0) return true;
  const held = new Set(learnerSkills);
  return mode === 'any'
    ? requiredSkills.some((skill) => held.has(skill))
    : requiredSkills.every((skill) => held.has(skill));
}

function filterLearners(learners, criteria) {
  const requiredSkills = normalizeSkillList(criteria.skills);
  const searchTerm = (criteria.q || '').trim().toLowerCase();

  return learners.filter((learner) => {
    if (criteria.track && learner.primaryTrack !== criteria.track) return false;
    if (criteria.availability && learner.availabilityCode !== criteria.availability) return false;
    if (criteria.status && learner.status !== criteria.status) return false;
    if (typeof criteria.minScore === 'number' && learner.aiGraderScore < criteria.minScore) return false;
    if (!matchesSkills(learner.skillsNormalized || [], requiredSkills, criteria.skillMode)) return false;
    if (searchTerm) {
      const haystack = [learner.fullName, learner.primaryTrack, ...(learner.skills || [])]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(searchTerm)) return false;
    }
    return true;
  });
}

function rankLearners(learners, criteria) {
  const requiredSkills = normalizeSkillList(criteria.skills);
  const sort = criteria.sort || 'relevance';

  const scored = learners.map((learner) => ({
    learner,
    matchScore: skillMatchScore(learner.skillsNormalized || [], requiredSkills),
  }));

  const comparators = {
    relevance: (a, b) =>
      (b.matchScore ?? 0) - (a.matchScore ?? 0) || b.learner.aiGraderScore - a.learner.aiGraderScore,
    score: (a, b) => b.learner.aiGraderScore - a.learner.aiGraderScore,
    completion: (a, b) => b.learner.sprintCompletionRate - a.learner.sprintCompletionRate,
    name: (a, b) => a.learner.fullName.localeCompare(b.learner.fullName),
  };

  return scored.sort(comparators[sort] || comparators.relevance);
}

function paginate(items, page, limit) {
  const safePage = Math.max(1, page || 1);
  const safeLimit = Math.min(100, Math.max(1, limit || 12));
  const start = (safePage - 1) * safeLimit;
  return {
    page: safePage,
    limit: safeLimit,
    totalItems: items.length,
    totalPages: Math.max(1, Math.ceil(items.length / safeLimit)),
    items: items.slice(start, start + safeLimit),
  };
}

// Facets come from a single pass over the result set with reduce, which keeps
// the dashboard filter bar independent of the paged payload.
function buildFacets(learners) {
  const tracks = learners.reduce((acc, learner) => {
    acc[learner.primaryTrack] = (acc[learner.primaryTrack] || 0) + 1;
    return acc;
  }, {});

  const availability = learners.reduce((acc, learner) => {
    const key = learner.availabilityCode || 'unknown';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const skillCounts = learners.reduce((acc, learner) => {
    for (const skill of learner.skills || []) {
      const key = skill;
      acc[key] = (acc[key] || 0) + 1;
    }
    return acc;
  }, {});

  const topSkills = Object.entries(skillCounts)
    .map(([skill, count]) => ({ skill, count }))
    .sort((a, b) => b.count - a.count || a.skill.localeCompare(b.skill))
    .slice(0, 15);

  const scoreStats = learners.reduce(
    (acc, learner) => {
      acc.sum += learner.aiGraderScore;
      acc.min = Math.min(acc.min, learner.aiGraderScore);
      acc.max = Math.max(acc.max, learner.aiGraderScore);
      return acc;
    },
    { sum: 0, min: 100, max: 0 }
  );

  return {
    tracks: Object.entries(tracks)
      .map(([track, count]) => ({ track, count }))
      .sort((a, b) => b.count - a.count),
    availability: Object.entries(availability)
      .map(([code, count]) => ({ code, label: AVAILABILITY_LABELS[code] || code, count }))
      .sort((a, b) => b.count - a.count),
    topSkills,
    averageGraderScore: learners.length ? Number((scoreStats.sum / learners.length).toFixed(2)) : 0,
    scoreRange: learners.length ? { min: scoreStats.min, max: scoreStats.max } : { min: 0, max: 0 },
  };
}

function toPublicLearner(doc) {
  return {
    learnerId: doc.learnerId,
    fullName: doc.fullName,
    primaryTrack: doc.primaryTrack,
    sprintCompletionRate: doc.sprintCompletionRate,
    aiGraderScore: doc.aiGraderScore,
    skills: doc.skills || [],
    availabilityStatus: doc.availabilityStatus,
    availabilityCode: doc.availabilityCode,
    status: doc.status || 'new',
    statusUpdatedAt: doc.statusUpdatedAt || null,
    verified: doc.verified !== false,
  };
}

module.exports = {
  AVAILABILITY_LABELS,
  CANDIDATE_STATUSES,
  normalizeSkillList,
  skillMatchScore,
  matchesSkills,
  filterLearners,
  rankLearners,
  paginate,
  buildFacets,
  toPublicLearner,
};
