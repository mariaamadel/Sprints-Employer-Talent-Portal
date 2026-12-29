// Sprint 2 (advanced JavaScript): the legacy export is parsed without a CSV
// dependency, and every field is coerced defensively so a bad row is recorded
// rather than thrown.
const COLUMNS = [
  'learner_id',
  'full_name',
  'primary_track',
  'sprint_completion_rate',
  'ai_grader_score',
  'top_skills',
  'availability_status',
];

const AVAILABILITY_MAP = {
  'actively interviewing': 'actively_interviewing',
  'open to offers': 'open_to_offers',
  employed: 'employed',
  'not available': 'not_available',
};

function splitCsvLine(line) {
  const cells = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      cells.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells.map((cell) => cell.trim());
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) return { header: [], rows: [] };
  const header = splitCsvLine(lines[0]).map((name) => name.toLowerCase().replace(/\s+/g, '_'));
  const rows = lines.slice(1).map((line, index) => ({
    rowNumber: index + 2,
    cells: splitCsvLine(line),
  }));
  return { header, rows };
}

function toNumber(raw) {
  if (raw === undefined || raw === null) return null;
  const cleaned = String(raw).replace(/%/g, '').trim();
  if (cleaned === '') return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function parseSkills(raw) {
  if (!raw) return [];
  return String(raw)
    .split(',')
    .map((skill) => skill.trim())
    .filter(Boolean);
}

// Returns { record, issues } for one raw row. A row with no identifier or no
// name is rejected because nothing downstream can use it; every other gap is
// filled with a default and reported.
function parseLearnerRow(row, header) {
  const issues = [];
  const cell = (name) => {
    const index = header.indexOf(name);
    return index === -1 ? undefined : row.cells[index];
  };

  const learnerId = (cell('learner_id') || '').trim();
  const fullName = (cell('full_name') || '').trim();

  if (!learnerId) {
    return { record: null, issues: ['row has no learner_id, rejected'] };
  }
  if (!fullName) {
    return { record: null, issues: [`row ${learnerId} has no full_name, rejected`] };
  }

  let primaryTrack = (cell('primary_track') || '').trim();
  if (!primaryTrack) {
    primaryTrack = 'Unassigned';
    issues.push('primary_track missing, defaulted to Unassigned');
  }

  const rawCompletion = toNumber(cell('sprint_completion_rate'));
  let sprintCompletionRate = rawCompletion;
  if (rawCompletion === null) {
    sprintCompletionRate = 0;
    issues.push('sprint_completion_rate missing or not numeric, defaulted to 0');
  } else if (rawCompletion < 0 || rawCompletion > 100) {
    sprintCompletionRate = clamp(rawCompletion, 0, 100);
    issues.push('sprint_completion_rate outside 0 to 100, clamped');
  }

  const rawScore = toNumber(cell('ai_grader_score'));
  let aiGraderScore = rawScore;
  if (rawScore === null) {
    aiGraderScore = 0;
    issues.push('ai_grader_score missing or not numeric, defaulted to 0');
  } else if (rawScore < 0 || rawScore > 100) {
    aiGraderScore = clamp(rawScore, 0, 100);
    issues.push('ai_grader_score outside 0 to 100, clamped');
  }

  const skills = parseSkills(cell('top_skills'));
  if (skills.length === 0) {
    issues.push('top_skills missing, stored as an empty skill list');
  }

  const rawAvailability = (cell('availability_status') || '').trim();
  const availabilityCode = AVAILABILITY_MAP[rawAvailability.toLowerCase()];
  if (!availabilityCode) {
    issues.push(`availability_status "${rawAvailability}" not recognised, set to unknown`);
  }

  return {
    record: {
      learnerId,
      fullName,
      primaryTrack,
      sprintCompletionRate,
      aiGraderScore,
      skills,
      skillsNormalized: skills.map((skill) => skill.toLowerCase()),
      availabilityStatus: rawAvailability || 'Unknown',
      availabilityCode: availabilityCode || 'unknown',
      sourceRow: row.rowNumber,
      ingestionIssues: issues,
    },
    issues,
  };
}

module.exports = { parseCsv, parseLearnerRow, parseSkills, COLUMNS, AVAILABILITY_MAP };
