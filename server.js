import express from 'express';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACM_PRINCIPLE_IDS } from './public/acm.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number.parseInt(process.env.PORT ?? '3000', 10) || 3000;

const DILEMMA_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;
const ACM_ID_SET = new Set(ACM_PRINCIPLE_IDS);
const MAX_FILE_SIZE = '1mb';

class ValidationError extends Error {
  constructor(issues) {
    super(issues[0] ?? 'The uploaded dilemma is invalid.');
    this.name = 'ValidationError';
    this.status = 400;
    this.issues = issues;
  }
}

class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
app.use(express.json({ limit: MAX_FILE_SIZE }));

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function requiredText(value, fieldName, issues, { maxLength = 500 } = {}) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    issues.push(`The "${fieldName}" field is required.`);
    return '';
  }

  const text = value.trim();
  if (text.length > maxLength) {
    issues.push(`The "${fieldName}" field must be ${maxLength} characters or fewer.`);
  }
  return text;
}

function optionalText(value, fieldName, issues) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') {
    issues.push(`The "${fieldName}" field must be text.`);
    return '';
  }
  return value.trim();
}

function isShortId(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 100;
}

function normalizeScales(rawScales, issues) {
  if (!Array.isArray(rawScales) || rawScales.length === 0) {
    issues.push('The "scales" field must be a non-empty array.');
    return [];
  }

  const scales = [];
  const seenIds = new Set();

  rawScales.forEach((rawScale, index) => {
    const pathName = `scales[${index}]`;

    if (!isPlainObject(rawScale)) {
      issues.push(`${pathName} must be an object.`);
      return;
    }

    const id = isShortId(rawScale.id) ? rawScale.id.trim() : '';
    const label = requiredText(rawScale.label, `${pathName}.label`, issues, { maxLength: 160 });
    const min = rawScale.min;
    const max = rawScale.max;
    const initial = rawScale.initial;

    if (!id) {
      issues.push(`${pathName}.id is required.`);
    } else if (seenIds.has(id)) {
      issues.push(`The scale id "${id}" is used more than once.`);
    }

    if (typeof min !== 'number' || !Number.isFinite(min)) {
      issues.push(`${pathName}.min must be a number.`);
    }
    if (typeof max !== 'number' || !Number.isFinite(max)) {
      issues.push(`${pathName}.max must be a number.`);
    }
    if (typeof initial !== 'number' || !Number.isFinite(initial)) {
      issues.push(`${pathName}.initial must be a number.`);
    }

    if (
      typeof min === 'number' &&
      Number.isFinite(min) &&
      typeof max === 'number' &&
      Number.isFinite(max) &&
      min >= max
    ) {
      issues.push(`${pathName}.min must be less than ${pathName}.max.`);
    }

    if (
      typeof initial === 'number' &&
      Number.isFinite(initial) &&
      typeof min === 'number' &&
      Number.isFinite(min) &&
      typeof max === 'number' &&
      Number.isFinite(max) &&
      (initial < min || initial > max)
    ) {
      issues.push(`${pathName}.initial must be between its min and max values.`);
    }

    if (id) {
      seenIds.add(id);
      scales.push({ id, label, min, max, initial });
    }
  });

  return scales;
}

function normalizeChoices(rawChoices, scales, issues) {
  if (!Array.isArray(rawChoices) || rawChoices.length === 0) {
    issues.push('The "choices" field must be a non-empty array.');
    return [];
  }

  const scaleIds = new Set(scales.map((scale) => scale.id));
  const seenIds = new Set();
  const choices = [];

  rawChoices.forEach((rawChoice, index) => {
    const pathName = `choices[${index}]`;

    if (!isPlainObject(rawChoice)) {
      issues.push(`${pathName} must be an object.`);
      return;
    }

    const id = isShortId(rawChoice.id) ? rawChoice.id.trim() : '';
    const text = requiredText(rawChoice.text, `${pathName}.text`, issues, { maxLength: 1200 });

    if (!id) {
      issues.push(`${pathName}.id is required.`);
    } else if (seenIds.has(id)) {
      issues.push(`The choice id "${id}" is used more than once.`);
    } else {
      seenIds.add(id);
    }

    const effects = {};
    if (!isPlainObject(rawChoice.effects)) {
      issues.push(`${pathName}.effects must be an object.`);
    } else {
      for (const [scaleId, effect] of Object.entries(rawChoice.effects)) {
        if (!scaleIds.has(scaleId)) {
          issues.push(`${pathName}.effects refers to an unknown scale "${scaleId}".`);
          continue;
        }
        if (typeof effect !== 'number' || !Number.isFinite(effect)) {
          issues.push(`${pathName}.effects.${scaleId} must be a number.`);
          continue;
        }
        effects[scaleId] = effect;
      }
    }

    const violations = [];
    if (!Array.isArray(rawChoice.violations)) {
      issues.push(`${pathName}.violations must be an array of ACM principle IDs.`);
    } else {
      for (const violation of rawChoice.violations) {
        if (typeof violation !== 'string') {
          issues.push(`${pathName}.violations must contain only strings.`);
          continue;
        }
        if (!ACM_ID_SET.has(violation)) {
          issues.push(`Unknown ACM principle ID "${violation}" in ${pathName}.violations.`);
          continue;
        }
        if (!violations.includes(violation)) {
          violations.push(violation);
        }
      }
    }

    choices.push({ id, text, effects, violations });
  });

  return choices;
}

function normalizeLinearDilemma(input) {
  const issues = [];
  const title = requiredText(input.title, 'title', issues, { maxLength: 200 });
  const rawId = typeof input.id === 'string' ? input.id.trim() : '';
  const backstory = optionalText(input.backstory, 'backstory', issues);
  const scenario = requiredText(input.scenario, 'scenario', issues, { maxLength: 8000 });

  if (!rawId) {
    issues.push('The "id" field is required.');
  } else if (!DILEMMA_ID_PATTERN.test(rawId)) {
    issues.push(
      'The "id" field must start with a letter or number, use only letters, numbers, hyphens, and underscores, and be 80 characters or fewer.'
    );
  }

  const scales = normalizeScales(input.scales, issues);
  const choices = normalizeChoices(input.choices, scales, issues);

  if (issues.length > 0) {
    throw new ValidationError(issues);
  }

  return {
    id: rawId,
    title,
    backstory,
    scenario,
    scales,
    choices
  };
}

const LINEAR_ENDING = Object.freeze({
  title: 'The choice is made',
  text: 'You have reached the end of this dilemma. Your decisions and their consequences are recorded in the log.',
  summary:
    'Every choice carries consequences. Review the final scales and the principles crossed, then restart to explore another path.'
});

function linearToBranching(linear) {
  return {
    id: linear.id,
    title: linear.title,
    backstory: linear.backstory,
    scales: linear.scales,
    startNodeId: 'start',
    nodes: {
      start: {
        type: 'scenario',
        text: linear.scenario,
        choices: linear.choices.map((choice) => ({
          ...choice,
          next: 'end'
        }))
      },
      end: {
        type: 'ending',
        ...LINEAR_ENDING
      }
    }
  };
}

function normalizeBranchingChoice(rawChoice, pathName, scaleIds, nodeIds, seenChoiceIds, issues) {
  if (!isPlainObject(rawChoice)) {
    issues.push(`${pathName} must be an object.`);
    return null;
  }

  const id = isShortId(rawChoice.id) ? rawChoice.id.trim() : '';
  const text = requiredText(rawChoice.text, `${pathName}.text`, issues, { maxLength: 1200 });

  if (!id) {
    issues.push(`${pathName}.id is required.`);
  } else if (seenChoiceIds.has(id)) {
    issues.push(`The choice id "${id}" is used more than once in ${pathName.split('.choices')[0]}.`);
  } else {
    seenChoiceIds.add(id);
  }

  const effects = {};
  if (!isPlainObject(rawChoice.effects)) {
    issues.push(`${pathName}.effects must be an object.`);
  } else {
    for (const [scaleId, effect] of Object.entries(rawChoice.effects)) {
      if (!scaleIds.has(scaleId)) {
        issues.push(`${pathName}.effects refers to an unknown scale "${scaleId}".`);
        continue;
      }
      if (typeof effect !== 'number' || !Number.isFinite(effect)) {
        issues.push(`${pathName}.effects.${scaleId} must be a number.`);
        continue;
      }
      effects[scaleId] = effect;
    }
  }

  const violations = [];
  if (!Array.isArray(rawChoice.violations)) {
    issues.push(`${pathName}.violations must be an array of ACM principle IDs.`);
  } else {
    for (const violation of rawChoice.violations) {
      if (typeof violation !== 'string') {
        issues.push(`${pathName}.violations must contain only strings.`);
        continue;
      }
      if (!ACM_ID_SET.has(violation)) {
        issues.push(`Unknown ACM principle ID "${violation}" in ${pathName}.violations.`);
        continue;
      }
      if (!violations.includes(violation)) {
        violations.push(violation);
      }
    }
  }

  const next = typeof rawChoice.next === 'string' ? rawChoice.next.trim() : '';
  if (!next) {
    issues.push(`${pathName}.next is required.`);
  } else if (!nodeIds.has(next)) {
    issues.push(`${pathName}.next references unknown node "${next}".`);
  }

  return { id, text, effects, violations, next };
}

function normalizeBranching(input) {
  const issues = [];

  if (!isPlainObject(input)) {
    return {
      dilemma: null,
      issues: ['The uploaded file must contain a JSON object.']
    };
  }

  const title = requiredText(input.title, 'title', issues, { maxLength: 200 });
  const rawId = typeof input.id === 'string' ? input.id.trim() : '';
  const backstory = optionalText(input.backstory, 'backstory', issues);

  if (!rawId) {
    issues.push('The "id" field is required.');
  } else if (!DILEMMA_ID_PATTERN.test(rawId)) {
    issues.push(
      'The "id" field must start with a letter or number, use only letters, numbers, hyphens, and underscores, and be 80 characters or fewer.'
    );
  }

  const scales = normalizeScales(input.scales, issues);
  const scaleIds = new Set(scales.map((scale) => scale.id));

  const rawNodes = input.nodes;
  const nodes = Object.create(null);
  let nodeIds = new Set();

  if (!isPlainObject(rawNodes) || Object.keys(rawNodes).length === 0) {
    issues.push('The "nodes" field must be a non-empty object keyed by node ID.');
  } else {
    nodeIds = new Set(Object.keys(rawNodes));

    for (const nodeId of nodeIds) {
      if (!nodeId.trim()) {
        issues.push('Node IDs must not be empty.');
      } else if (nodeId.length > 100) {
        issues.push('Node IDs must be 100 characters or fewer.');
      }
    }

    for (const nodeId of nodeIds) {
      const pathName = `nodes[${JSON.stringify(nodeId)}]`;
      const rawNode = rawNodes[nodeId];

      if (!isPlainObject(rawNode)) {
        issues.push(`${pathName} must be an object.`);
        continue;
      }

      const type = typeof rawNode.type === 'string' ? rawNode.type.trim() : '';

      if (type === 'scenario') {
        const text = requiredText(rawNode.text, `${pathName}.text`, issues, { maxLength: 8000 });
        const choices = [];
        const seenChoiceIds = new Set();

        if (!Array.isArray(rawNode.choices) || rawNode.choices.length === 0) {
          issues.push(`${pathName}.choices must be a non-empty array.`);
        } else {
          rawNode.choices.forEach((rawChoice, index) => {
            const choice = normalizeBranchingChoice(
              rawChoice,
              `${pathName}.choices[${index}]`,
              scaleIds,
              nodeIds,
              seenChoiceIds,
              issues
            );
            if (choice) choices.push(choice);
          });
        }

        nodes[nodeId] = { type: 'scenario', text, choices };
      } else if (type === 'ending') {
        if (Object.prototype.hasOwnProperty.call(rawNode, 'choices')) {
          issues.push(`${pathName} must not include "choices".`);
        }
        if (Object.prototype.hasOwnProperty.call(rawNode, 'next')) {
          issues.push(`${pathName} must not include "next".`);
        }

        const endingTitle = requiredText(rawNode.title, `${pathName}.title`, issues, {
          maxLength: 200
        });
        const text = requiredText(rawNode.text, `${pathName}.text`, issues, { maxLength: 8000 });
        const summary = requiredText(rawNode.summary, `${pathName}.summary`, issues, {
          maxLength: 2000
        });

        nodes[nodeId] = { type: 'ending', title: endingTitle, text, summary };
      } else {
        issues.push(`${pathName}.type must be "scenario" or "ending".`);
      }
    }
  }

  const startNodeId =
    typeof input.startNodeId === 'string' ? input.startNodeId.trim() : '';

  if (!startNodeId) {
    issues.push('The "startNodeId" field is required.');
  } else if (!nodeIds.has(startNodeId)) {
    issues.push(`The "startNodeId" field references unknown node "${startNodeId}".`);
  }

  if (issues.length > 0) {
    return { dilemma: null, issues };
  }

  return {
    dilemma: {
      id: rawId,
      title,
      backstory,
      scales,
      startNodeId,
      nodes
    },
    issues: []
  };
}

export function validateBranching(dilemma) {
  const { issues } = normalizeBranching(dilemma);

  if (issues.length > 0) {
    return {
      ok: false,
      error: issues[0],
      details: issues
    };
  }

  return {
    ok: true,
    error: null,
    details: []
  };
}

function normalizeDilemma(input) {
  if (!isPlainObject(input)) {
    throw new ValidationError(['The uploaded file must contain a JSON object.']);
  }

  const hasNodes = Object.prototype.hasOwnProperty.call(input, 'nodes');
  const hasStartNodeId = Object.prototype.hasOwnProperty.call(input, 'startNodeId');

  if (hasNodes || hasStartNodeId) {
    const { dilemma, issues } = normalizeBranching(input);
    if (issues.length > 0) {
      throw new ValidationError(issues);
    }
    return dilemma;
  }

  if (Object.prototype.hasOwnProperty.call(input, 'choices')) {
    return linearToBranching(normalizeLinearDilemma(input));
  }

  throw new ValidationError([
    'The uploaded file must include either a top-level "choices" array or branching "nodes" with "startNodeId".'
  ]);
}

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

function parseStoredJson(text, fileName) {
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error(`${fileName} does not contain valid JSON.`);
  }
}

async function readAllDilemmas() {
  await ensureDataDir();
  const entries = await fs.readdir(DATA_DIR, { withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.json'))
    .map((entry) => entry.name);

  const stored = [];

  for (const fileName of files) {
    const filePath = path.join(DATA_DIR, fileName);
    try {
      const [text, stat] = await Promise.all([
        fs.readFile(filePath, 'utf8'),
        fs.stat(filePath)
      ]);
      const dilemma = normalizeDilemma(parseStoredJson(text, fileName));
      stored.push({ dilemma, fileName, modifiedAt: stat.mtimeMs });
    } catch (error) {
      console.warn(`[data] Skipping ${fileName}: ${error.message}`);
    }
  }

  stored.sort(
    (a, b) =>
      b.modifiedAt - a.modifiedAt ||
      a.dilemma.title.localeCompare(b.dilemma.title)
  );

  const seenIds = new Set();
  return stored.filter(({ dilemma, fileName }) => {
    if (seenIds.has(dilemma.id)) {
      console.warn(
        `[data] Skipping ${fileName}: the id "${dilemma.id}" is already provided by a newer file.`
      );
      return false;
    }
    seenIds.add(dilemma.id);
    return true;
  });
}

function titleKey(title) {
  return title.trim().toLowerCase();
}

function findTitleConflict(stored, title, ignoredId = null) {
  const key = titleKey(title);
  return stored.find(
    ({ dilemma }) => dilemma.id !== ignoredId && titleKey(dilemma.title) === key
  );
}

function assertUniqueTitle(stored, title, ignoredId = null) {
  if (findTitleConflict(stored, title, ignoredId)) {
    throw new ApiError(
      400,
      'Duplicate title',
      'A dilemma with this title already exists.'
    );
  }
}

function suffixedId(baseId, suffixNumber) {
  const suffix = `-${suffixNumber}`;
  return `${baseId.slice(0, 80 - suffix.length).replace(/[-_]+$/, '')}${suffix}`;
}

function asyncRoute(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

app.get(
  '/api/dilemmas',
  asyncRoute(async (req, res) => {
    const stored = await readAllDilemmas();
    res.json({
      dilemmas: stored.map(({ dilemma }) => ({
        id: dilemma.id,
        title: dilemma.title
      }))
    });
  })
);

app.get(
  '/api/dilemmas/:id',
  asyncRoute(async (req, res) => {
    const { id } = req.params;
    const stored = await readAllDilemmas();
    const match = stored.find(({ dilemma }) => dilemma.id === id);

    if (!match) {
      throw new ApiError(404, 'Dilemma not found.');
    }

    res.json({ dilemma: match.dilemma });
  })
);

app.post(
  '/api/dilemmas',
  asyncRoute(async (req, res) => {
    const dilemma = normalizeDilemma(req.body);
    await ensureDataDir();

    const stored = await readAllDilemmas();
    assertUniqueTitle(stored, dilemma.title);
    const existingIds = new Set(stored.map(({ dilemma: item }) => item.id));
    const existingFiles = new Set(
      (await fs.readdir(DATA_DIR)).filter((name) => name.toLowerCase().endsWith('.json'))
    );

    let finalId = dilemma.id;
    let suffix = 1;

    while (
      existingIds.has(finalId) ||
      existingFiles.has(`${finalId}.json`)
    ) {
      suffix += 1;
      finalId = suffixedId(dilemma.id, suffix);
    }

    const savedDilemma = { ...dilemma, id: finalId };
    let saved = false;
    let attempts = 0;

    while (!saved && attempts < 100) {
      attempts += 1;
      const fileName = `${finalId}.json`;
      const filePath = path.join(DATA_DIR, fileName);
      const payload = `${JSON.stringify(savedDilemma, null, 2)}\n`;

      try {
        await fs.writeFile(filePath, payload, { encoding: 'utf8', flag: 'wx' });
        saved = true;
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        suffix += 1;
        finalId = suffixedId(dilemma.id, suffix);
        savedDilemma.id = finalId;
      }
    }

    if (!saved) {
      throw new ApiError(409, 'Could not create a unique ID for this dilemma.');
    }

    res.status(201).json({
      dilemma: {
        id: savedDilemma.id,
        title: savedDilemma.title
      },
      requestedId: dilemma.id,
      idChanged: savedDilemma.id !== dilemma.id
    });
  })
);

app.put(
  '/api/dilemmas/:id',
  asyncRoute(async (req, res) => {
    const { id } = req.params;
    const dilemma = normalizeDilemma(req.body);

    if (dilemma.id !== id) {
      throw new ApiError(
        400,
        'The "id" in the request body must match the dilemma ID in the URL.'
      );
    }

    const stored = await readAllDilemmas();
    const match = stored.find(({ dilemma: item }) => item.id === id);

    if (!match) {
      throw new ApiError(404, 'Dilemma not found.');
    }

    assertUniqueTitle(stored, dilemma.title, match.dilemma.id);

    const updatedDilemma = { ...dilemma, id: match.dilemma.id };
    const filePath = path.join(DATA_DIR, match.fileName);
    const payload = `${JSON.stringify(updatedDilemma, null, 2)}\n`;

    await fs.writeFile(filePath, payload, 'utf8');
    res.json({ dilemma: updatedDilemma });
  })
);

app.delete(
  '/api/dilemmas/:id',
  asyncRoute(async (req, res) => {
    const { id } = req.params;
    const stored = await readAllDilemmas();
    const match = stored.find(({ dilemma }) => dilemma.id === id);

    if (!match) {
      throw new ApiError(404, 'Dilemma not found.');
    }

    try {
      await fs.unlink(path.join(DATA_DIR, match.fileName));
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new ApiError(404, 'Dilemma not found.');
      }
      throw error;
    }

    res.json({ success: true });
  })
);

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.use(express.static(PUBLIC_DIR, { maxAge: 0 }));

// Deep links such as /dilemma/the-silent-breach are handled by the SPA.
// Serve the app shell for direct loads and reloads of those URLs.
app.use((req, res, next) => {
  const isDeepLink =
    (req.method === 'GET' || req.method === 'HEAD') &&
    /^\/dilemma(?:\/|$)/.test(req.path);

  if (!isDeepLink) {
    next();
    return;
  }

  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ValidationError) {
    res.status(error.status).json({
      error: error.message,
      details: error.issues
    });
    return;
  }

  if (error instanceof ApiError) {
    const payload = { error: error.message };
    if (error.details !== undefined) {
      payload.details = error.details;
    }
    res.status(error.status).json(payload);
    return;
  }

  if (error?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'The request body is not valid JSON.' });
    return;
  }

  if (error?.type === 'entity.too.large') {
    res.status(413).json({ error: 'The uploaded file is too large.' });
    return;
  }

  console.error(error);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

await ensureDataDir();

app.listen(PORT, () => {
  console.log(`Ethical Dilemmas is running at http://localhost:${PORT}`);
  console.log(`Dilemma data: ${DATA_DIR}`);
});
