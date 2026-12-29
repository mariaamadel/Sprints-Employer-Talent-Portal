const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const cors = require('cors');

const { config } = require('./config/env');
const { getDb } = require('./db/mongo');
const { requestLogger } = require('./middleware/logger');
const { errorHandler, notFoundHandler, ApiError } = require('./middleware/errorHandler');
const learnerRoutes = require('./routes/learners');
const employerRoutes = require('./routes/employers');

function createApp(options = {}) {
  const app = express();
  const logger = options.logger || console;

  app.disable('x-powered-by');
  // CORS is scoped to the API surface. The built client is served from the same
  // origin, so static assets must not go through the origin check, and a same
  // origin request (which still carries an Origin header on PUT and POST) is
  // allowed alongside the configured development origins.
  app.use(
    '/api',
    cors((req, callback) => {
      const origin = req.headers.origin;
      const host = req.headers.host;
      const sameOrigin =
        Boolean(origin && host) && (origin === `http://${host}` || origin === `https://${host}`);
      const allowed = !origin || sameOrigin || config.corsOrigins.includes(origin);

      if (!allowed) {
        return callback(new ApiError(403, `Origin ${origin} is not allowed by CORS`));
      }

      return callback(null, {
        origin: origin || true,
        methods: ['GET', 'POST', 'PUT', 'OPTIONS'],
        allowedHeaders: ['content-type', 'accept', 'x-request-id'],
        maxAge: 600,
      });
    })
  );

  app.use(requestLogger({ sink: logger, level: options.logLevel || config.logLevel }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (req, res, next) => {
    try {
      const db = await getDb();
      await db.command({ ping: 1 });
      res.json({
        status: 'ok',
        service: 'sprints-talent-showcase-api',
        environment: config.nodeEnv,
        database: config.dbName,
        uptimeSeconds: Number(process.uptime().toFixed(1)),
        checkedAt: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  });

  // Dashboard headline numbers, computed in one pass with reduce.
  app.get('/api/stats', async (req, res, next) => {
    try {
      const db = await getDb();
      const learners = await db.collection('learners').find({}).toArray();
      const byTrack = learners.reduce((acc, learner) => {
        acc[learner.primaryTrack] = (acc[learner.primaryTrack] || 0) + 1;
        return acc;
      }, {});
      const byAvailability = learners.reduce((acc, learner) => {
        acc[learner.availabilityCode] = (acc[learner.availabilityCode] || 0) + 1;
        return acc;
      }, {});
      const averageScore = learners.length
        ? Number(
            (learners.reduce((sum, learner) => sum + learner.aiGraderScore, 0) / learners.length).toFixed(2)
          )
        : 0;
      const interviewReady = learners.filter(
        (learner) => learner.availabilityCode === 'actively_interviewing'
      ).length;

      res.json({
        totals: {
          learners: learners.length,
          projects: await db.collection('projects').countDocuments(),
          employers: await db.collection('employers').countDocuments(),
          interviewRequests: await db.collection('interview_requests').countDocuments(),
          interviewReady,
        },
        averageGraderScore: averageScore,
        byTrack: Object.entries(byTrack).map(([track, count]) => ({ track, count })),
        byAvailability: Object.entries(byAvailability).map(([code, count]) => ({ code, count })),
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api', learnerRoutes);
  app.use('/api', employerRoutes);

  app.use('/api', notFoundHandler);

  // Static serving of the built React application. fs and path resolve the file,
  // and any unmatched non API path falls back to index.html for client routing.
  const indexFile = path.join(config.clientDist, 'index.html');
  if (fs.existsSync(indexFile)) {
    app.use(express.static(config.clientDist, { index: false, maxAge: '1h' }));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next(ApiError.notFound(`No route matches ${req.originalUrl}`));
      return res.sendFile(indexFile);
    });
  } else {
    app.get('/', (req, res) => {
      res
        .status(200)
        .type('text/plain')
        .send('Client build not found. Run "npm run build:client" to build the React application.');
    });
  }

  app.use(errorHandler(logger));

  return app;
}

module.exports = { createApp };
