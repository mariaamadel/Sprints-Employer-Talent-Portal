const express = require('express');
const { randomUUID } = require('node:crypto');
const { getDb } = require('../db/mongo');
const { ApiError } = require('../middleware/errorHandler');
const { requireJsonBody } = require('../middleware/validateJson');
const { toPublicLearner } = require('../lib/talentQuery');

const router = express.Router();

router.get('/employers/:employerId', async (req, res, next) => {
  try {
    const db = await getDb();
    const employer = await db.collection('employers').findOne({ employerId: req.params.employerId });
    if (!employer) return next(ApiError.notFound(`No employer with id ${req.params.employerId}`));

    const requests = await db
      .collection('interview_requests')
      .find({ employerId: employer.employerId })
      .sort({ createdAt: -1 })
      .limit(20)
      .toArray();

    res.json({
      employer: {
        employerId: employer.employerId,
        companyName: employer.companyName,
        contactName: employer.contactName,
        contactEmail: employer.contactEmail,
        industry: employer.industry,
        hiringTracks: employer.hiringTracks,
        settings: employer.settings,
        updatedAt: employer.updatedAt,
      },
      interviewRequests: requests.map((request) => ({
        requestId: request.requestId,
        learnerId: request.learnerId,
        learnerName: request.learnerName,
        role: request.role,
        status: request.status,
        createdAt: request.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/employers/:employerId/settings: the employer settings page writes here.
router.put(
  '/employers/:employerId/settings',
  requireJsonBody([], {
    allowedFields: ['companyName', 'contactName', 'contactEmail', 'industry', 'hiringTracks', 'settings'],
  }),
  async (req, res, next) => {
    try {
      const db = await getDb();
      const patch = { updatedAt: new Date() };
      for (const field of ['companyName', 'contactName', 'contactEmail', 'industry', 'hiringTracks']) {
        if (req.body[field] !== undefined) patch[field] = req.body[field];
      }
      if (req.body.settings !== undefined) {
        if (typeof req.body.settings !== 'object' || Array.isArray(req.body.settings)) {
          return next(ApiError.badRequest('settings must be a JSON object'));
        }
        patch.settings = req.body.settings;
      }

      const result = await db
        .collection('employers')
        .findOneAndUpdate({ employerId: req.params.employerId }, { $set: patch }, { returnDocument: 'after' });

      const updated = result && result.value ? result.value : result;
      if (!updated || !updated.employerId) {
        return next(ApiError.notFound(`No employer with id ${req.params.employerId}`));
      }

      res.json({
        employer: {
          employerId: updated.employerId,
          companyName: updated.companyName,
          contactName: updated.contactName,
          contactEmail: updated.contactEmail,
          industry: updated.industry,
          hiringTracks: updated.hiringTracks,
          settings: updated.settings,
          updatedAt: updated.updatedAt,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/interview-requests: the employer asks for an interview. The request
// is stored and the learner moves into the interviewing stage in one call.
router.post(
  '/interview-requests',
  requireJsonBody(['learnerId', 'employerId', 'role'], {
    allowedFields: ['learnerId', 'employerId', 'role', 'message'],
  }),
  async (req, res, next) => {
    try {
      const db = await getDb();
      const { learnerId, employerId, role, message } = req.body;

      const learner = await db.collection('learners').findOne({ learnerId });
      if (!learner) return next(ApiError.notFound(`No learner with id ${learnerId}`));

      const employer = await db.collection('employers').findOne({ employerId });
      if (!employer) return next(ApiError.notFound(`No employer with id ${employerId}`));

      const now = new Date();
      const request = {
        requestId: `REQ-${randomUUID().slice(0, 8).toUpperCase()}`,
        learnerId,
        learnerName: learner.fullName,
        employerId,
        employerName: employer.companyName,
        role,
        message: message || null,
        status: 'pending',
        createdAt: now,
      };

      await db.collection('interview_requests').insertOne(request);

      await db.collection('learners').updateOne(
        { learnerId },
        {
          $set: { status: 'interviewing', statusUpdatedAt: now, updatedAt: now },
          $push: {
            statusHistory: {
              status: 'interviewing',
              note: `Interview request ${request.requestId} for ${role}`,
              at: now,
              by: employerId,
            },
          },
        }
      );

      res.status(201).json({ interviewRequest: request });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/interview-requests', async (req, res, next) => {
  try {
    const db = await getDb();
    const filter = req.query.employerId ? { employerId: req.query.employerId } : {};
    const requests = await db
      .collection('interview_requests')
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray();
    res.json({ count: requests.length, interviewRequests: requests });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
