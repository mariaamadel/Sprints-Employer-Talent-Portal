const { MongoClient } = require('mongodb');
const { config } = require('../config/env');

let client = null;
let database = null;

async function connect(uri = config.mongoUri) {
  if (database) return database;
  client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 8000,
    maxPoolSize: 20,
  });
  await client.connect();
  database = client.db(config.dbName);
  return database;
}

async function getDb() {
  if (!database) await connect();
  return database;
}

async function close() {
  if (client) {
    await client.close();
    client = null;
    database = null;
  }
}

// Indexes back every filter the employer dashboard can send. Created by the seed
// script and again at server start so a fresh database is still fast.
async function ensureIndexes(db) {
  const learners = db.collection('learners');
  await learners.createIndex({ learnerId: 1 }, { unique: true, name: 'learner_id_unique' });
  await learners.createIndex({ skillsNormalized: 1 }, { name: 'skills_normalized' });
  await learners.createIndex({ primaryTrack: 1 }, { name: 'primary_track' });
  await learners.createIndex({ aiGraderScore: -1 }, { name: 'ai_grader_score_desc' });
  await learners.createIndex(
    { availabilityCode: 1, aiGraderScore: -1 },
    { name: 'availability_score' }
  );
  await learners.createIndex({ status: 1 }, { name: 'candidate_status' });

  const projects = db.collection('projects');
  await projects.createIndex({ learnerId: 1 }, { name: 'projects_by_learner' });
  await projects.createIndex({ stack: 1 }, { name: 'projects_by_stack' });

  const employers = db.collection('employers');
  await employers.createIndex({ employerId: 1 }, { unique: true, name: 'employer_id_unique' });

  const requests = db.collection('interview_requests');
  await requests.createIndex({ learnerId: 1 }, { name: 'requests_by_learner' });
  await requests.createIndex({ employerId: 1 }, { name: 'requests_by_employer' });
}

module.exports = { connect, getDb, close, ensureIndexes };
