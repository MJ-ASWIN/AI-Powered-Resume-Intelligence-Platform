const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

function loadWithMocks(path, mocks) {
  const original = Module._load;
  Module._load = function (request, ...args) {
    return Object.hasOwn(mocks, request) ? mocks[request] : original.call(this, request, ...args);
  };
  try {
    delete require.cache[require.resolve(path)];
    return require(path);
  } finally {
    Module._load = original;
  }
}

function fixture({ atlas = false } = {}) {
  const rows = [
    { _id: 'a', ownerId: 'alice', documentId: 'resume-a', text: 'Alice resume', embedding: [1, 0] },
    { _id: 'b', ownerId: 'alice', documentId: 'resume-b', text: 'Other Alice resume', embedding: [1, 0] },
    { _id: 'c', ownerId: 'bob', documentId: 'resume-c', text: 'Bob private resume', embedding: [1, 0] },
    { _id: 'd', ownerId: null, documentId: 'legacy', text: 'Legacy private resume', embedding: [1, 0] },
  ];
  const calls = { aggregate: [], find: [], delete: [], insert: [], embed: 0 };
  const select = filter => rows.filter(row => Object.entries(filter).every(([k, v]) => row[k] === v));
  const store = loadWithMocks('../src/agentic-rag/services/vectorStore', {
    '../models/RagChunk': {
      async aggregate(pipeline) {
        calls.aggregate.push(pipeline);
        if (!atlas) throw new Error('Vector search unavailable');
        return select(pipeline[0].$vectorSearch.filter);
      },
      find(filter) {
        calls.find.push(filter);
        return { lean: async () => select(filter) };
      },
      async deleteMany(filter) { calls.delete.push(filter); },
      async insertMany(docs) { calls.insert.push(docs); },
    },
    './gemini': {
      async embedText() { calls.embed++; return [1, 0]; },
      async embedTexts(chunks) { calls.embed++; return chunks.map(() => [1, 0]); },
    },
  });
  return { store, calls };
}

test('local fallback cannot access a different owner or a different document', async () => {
  const { store, calls } = fixture();
  assert.deepEqual(await store.vectorSearch({ query: 'q', ownerId: 'alice', documentId: 'resume-c' }), []);
  assert.deepEqual(await store.vectorSearch({ query: 'q', ownerId: 'alice', documentId: 'missing' }), []);
  assert.deepEqual((await store.vectorSearch({ query: 'q', ownerId: 'alice', documentId: 'resume-a' })).map(x => x._id), ['a']);
  assert.deepEqual(calls.find, [
    { ownerId: 'alice', documentId: 'resume-c' },
    { ownerId: 'alice', documentId: 'missing' },
    { ownerId: 'alice', documentId: 'resume-a' },
  ]);
});

test('owner-wide retrieval excludes all other owners and legacy unowned chunks', async () => {
  const { store } = fixture();
  assert.deepEqual((await store.vectorSearch({ query: 'q', ownerId: 'alice' })).map(x => x._id), ['a', 'b']);
});

test('Atlas pipeline applies owner and document filters before and after vector search', async () => {
  const { store, calls } = fixture({ atlas: true });
  const filter = { ownerId: 'alice', documentId: 'resume-a' };
  const results = await store.vectorSearch({ query: 'q', ...filter });
  assert.deepEqual(results.map(x => x._id), ['a']);
  assert.deepEqual(calls.aggregate[0][0].$vectorSearch.filter, filter);
  assert.deepEqual(calls.aggregate[0][1].$match, filter);
  assert.equal(calls.find.length, 0);
});

test('unscoped or malformed requests fail before embeddings or storage access', async () => {
  const { store, calls } = fixture();
  await assert.rejects(store.vectorSearch({ query: 'q' }), /owner/);
  await assert.rejects(store.vectorSearch({ query: 'q', ownerId: '' }), /owner/);
  await assert.rejects(store.vectorSearch({ query: 'q', ownerId: 'alice', documentId: { $ne: '' } }), /identifier/);
  await assert.rejects(store.indexDocument({ documentId: 'resume-a', text: 'abc' }), /owner/);
  assert.equal(calls.embed, 0);
});

test('reindex removes only chunks matching the owner and the document', async () => {
  const { store, calls } = fixture();
  await store.indexDocument({ ownerId: 'alice', documentId: 'resume-a', source: 'resume', text: 'A resume' });
  assert.deepEqual(calls.delete, [{ ownerId: 'alice', documentId: 'resume-a' }]);
  assert.equal(calls.insert[0][0].ownerId, 'alice');
  assert.equal(calls.insert[0][0].documentId, 'resume-a');
});

test('cosine similarity rejects incompatible embedding dimensions and invalid values', () => {
  const { store } = fixture();
  assert.equal(store.cosineSimilarity([1, 0], [1]), 0);
  assert.equal(store.cosineSimilarity([1, NaN], [1, 0]), 0);
  assert.equal(store.cosineSimilarity([1, 0], [1, 0]), 1);
});

function controllerFixture() {
  const requests = [];
  const controller = loadWithMocks('../src/agentic-rag/controllers/agenticRagController', {
    '../../services/pdf.service': { extractPdfText: async () => 'parsed' },
    '../services/vectorStore': { indexDocument: async args => { requests.push(args); return { documentId: args.documentId }; } },
    '../services/agent': { runAgent: async args => { requests.push(args); return { answer: 'ok' }; } },
  });
  const response = () => ({ statusCode: 200, status(n) { this.statusCode = n; return this; }, json(data) { this.data = data; return this; } });
  return { controller, requests, response };
}

test('controller rejects anonymous requests and supplied owner identifiers', async () => {
  const { controller, requests, response } = controllerFixture();
  for (const method of ['query', 'ingest']) {
    let res = response();
    await controller[method]({ body: { query: 'hello', text: 'hi' } }, res);
    assert.equal(res.statusCode, 401);
    res = response();
    await controller[method]({ user: { id: 'alice' }, body: { query: 'hello', text: 'hi', ownerId: 'bob' } }, res);
    assert.equal(res.statusCode, 400);
  }
  assert.equal(requests.length, 0);
});

test('manual ingest generates an ID, rejecting client-selected IDs and invalid PDF bytes', async () => {
  const { controller, requests, response } = controllerFixture();
  let res = response();
  await controller.ingest({ user: { id: 'alice' }, body: { text: 'hi', documentId: 'resume-c' } }, res);
  assert.equal(res.statusCode, 400);
  res = response();
  await controller.ingest({ user: { id: 'alice' }, body: {}, file: { mimetype: 'application/pdf', buffer: Buffer.from('not a PDF') } }, res);
  assert.equal(res.statusCode, 400);
  res = response();
  await controller.ingest({ user: { id: 'alice' }, body: { text: 'hi' } }, res);
  assert.equal(res.statusCode, 201);
  assert.match(requests[0].documentId, /^[a-f0-9-]{36}$/);
  assert.equal(requests[0].ownerId, 'alice');
});

test('query uses authenticated owner and validates document IDs', async () => {
  const { controller, requests, response } = controllerFixture();
  let res = response();
  await controller.query({ user: { id: 'alice' }, body: { query: 'q', documentId: { $ne: '' } } }, res);
  assert.equal(res.statusCode, 400);
  res = response();
  await controller.query({ user: { id: 'alice' }, body: { query: ' q ', documentId: 'resume-a', history: [null, { role: 'user', content: 'hi' }] } }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(requests[0], { query: 'q', ownerId: 'alice', documentId: 'resume-a', history: [{ role: 'user', content: 'hi' }] });
});
