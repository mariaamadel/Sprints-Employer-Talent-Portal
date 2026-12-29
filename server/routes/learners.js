const express = require('express');
const { getDb } = require('../db/mongo');
const { ApiError } = require('../middleware/errorHandler');
const { requireJsonBody } = require('../middleware/validateJson');
const {
  CANDIDATE_STATUSES,
  filterLearners,
  rankLearners,
  buildFacets,
  paginate,
  toPublicLearner,
  normalizeSkillList,
} = require('../lib/talentQuery');

const router = express.Router();

function parseCriteria(query) {
  const minScore = query.minScore === undefined || query.minScore === '' ? undefined : Number(query.minScore);
  return {
    skills: normalizeSkillList(query.skills),
    skillMode: query.skillMode === 'any' ? 'any' : 'all',
    track: query.track || undefined,
    availability: query.availability || undefined,
    status: query.status || undefined,
    minScore: Number.isFinite(minScore) ? minScore : undefined,
    q: query.q || '',
    sort: query.sort || 'relevance',
    page: Number(query.page || 1),
    limit: Number(query.limit || 12),
  };
}

// GET /api/learners: the employer search endpoint. The database narrows the
// candidate set with indexed filters, then the ES6 utilities rank and facet it.
router.get('/learners', async (req, res, next) => {
  try {
    const criteria = parseCriteria(req.query);
    const db = await getDb();

    const filter = {};
    if (criteria.track) filter.primaryTrack = criteria.track;
    if (criteria.availability) filter.availabilityCode = criteria.availability;
    if (criteria.status) filter.status = criteria.status;
    if (criteria.minScore !== undefined) filter.aiGraderScore = { $gte: criteria.minScore };
    if (criteria.skills.length > 0 && criteria.skillMode === 'any') {
      filter.skillsNormalized = { $in: criteria.skills };
    }
    if (criteria.skills.length > 0 && criteria.skillMode === 'all') {
      filter.skillsNormalized = { $all: criteria.skills };
    }

    const startedAt = process.hrtime.bigint();
    const docs = await db
      .collection('learners')
      .find(filter, {
        projection: {
          _id: 0,
          learnerId: 1,
          fullName: 1,
          primaryTrack: 1,
          sprintCompletionRate: 1,
          aiGraderScore: 1,
          skills: 1,
          skillsNormalized: 1,
          availabilityStatus: 1,
          availabilityCode: 1,
          status: 1,
          statusUpdatedAt: 1,
          verified: 1,
        },
      })
      .toArray();
    const matched = filterLearners(docs, criteria);
    const ranked = rankLearners(matched, criteria);
    const page = paginate(ranked, criteria.page, criteria.limit);
    const facets = buildFacets(matched);
    const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6;

    res.json({
      results: page.items.map((entry) => ({
        ...toPublicLearner(entry.learner),
        matchScore: entry.matchScore,
      })),
      pagination: {
        page: page.page,
        limit: page.limit,
        totalItems: page.totalItems,
        totalPages: page.totalPages,
      },
      criteria: {
        skills: criteria.skills,
        skillMode: criteria.skillMode,
        track: criteria.track || null,
        availability: criteria.availability || null,
        minScore: criteria.minScore ?? null,
        q: criteria.q,
        sort: criteria.sort,
      },
      facets,
      meta: {
        scanned: docs.length,
        matched: matched.length,
        queryTimeMs: Number(elapsedMs.toFixed(2)),
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/learners/facets: filter options for the dashboard, independent of paging.
router.get('/learners/facets', async (req, res, next) => {
  try {
    const db = await getDb();
    const docs = await db.collection('learners').find({}).toArray();
    res.json({ facets: buildFacets(docs), total: docs.length });
  } catch (err) {
    next(err);
  }
});

router.get('/learners/:learnerId', async (req, res, next) => {
  try {
    const db = await getDb();
    const learner = await db.collection('learners').findOne({ learnerId: req.params.learnerId });
    if (!learner) {
      return next(ApiError.notFound(`No learner with id ${req.params.learnerId}`));
    }
    const projects = await db
      .collection('projects')
      .find({ learnerId: learner.learnerId })
      .toArray();

    res.json({
      learner: {
        ...toPublicLearner(learner),
        statusHistory: learner.statusHistory || [],
        ingestionIssues: learner.ingestionIssues || [],
        sourceRow: learner.sourceRow,
        createdAt: learner.createdAt,
        updatedAt: learner.updatedAt,
      },
      projects: projects.map((project) => ({
        projectId: project.projectId,
        title: project.title,
        track: project.track,
        stack: project.stack,
        summary: project.summary,
        source: project.source,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/learners/:learnerId/status: the employer pipeline action. The status
// transition is appended to a history array so the change is auditable.
router.put(
  '/learners/:learnerId/status',
  requireJsonBody(['status'], { enum: { status: CANDIDATE_STATUSES } }),
  async (req, res, next) => {
    try {
      const db = await getDb();
      const { status, note } = req.body;
      const now = new Date();

      const result = await db.collection('learners').findOneAndUpdate(
        { learnerId: req.params.learnerId },
        {
          $set: { status, statusUpdatedAt: now, updatedAt: now },
          $push: {
            statusHistory: {
              status,
              note: note || null,
              at: now,
              by: req.body.updatedBy || 'employer-portal',
            },
          },
        },
        { returnDocument: 'after' }
      );

      const updated = result && result.value ? result.value : result;
      if (!updated || !updated.learnerId) {
        return next(ApiError.notFound(`No learner with id ${req.params.learnerId}`));
      }

      res.json({ learner: toPublicLearner(updated), previousStatus: req.body.previousStatus || null });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
