const crypto = require('node:crypto');
const { extractPdfText } = require('../../services/pdf.service');
const { indexDocument } = require('../services/vectorStore');
const { runAgent } = require('../services/agent');

async function ingest(req, res) {
  if (!req.user?.id) return res.status(401).json({ error: 'Authentication required' });
  try {
    // Manual documents always receive a server-generated ID. Clients cannot
    // replace a resume index or claim another user's identity.
    if (req.body?.documentId != null || req.body?.ownerId != null) {
      return res.status(400).json({ error: 'Document and owner IDs are assigned by the server' });
    }
    let text = req.body?.text || '';
    let source = req.body?.source || 'manual-text';
    if (req.file) {
      if (req.file.mimetype !== 'application/pdf' ||
          req.file.buffer.subarray(0, 5).toString() !== '%PDF-') {
        return res.status(400).json({ error: 'Only valid PDF files are supported' });
      }
      text = await extractPdfText(req.file.buffer);
      source = req.file.originalname || 'uploaded.pdf';
    }
    if (typeof text !== 'string' || !text.trim() || text.length > 50000) {
      return res.status(400).json({ error: 'Provide text or a PDF with at most 50,000 characters' });
    }
    if (typeof source !== 'string' || !source.trim() || source.length > 255) {
      return res.status(400).json({ error: 'Invalid source name' });
    }
    const result = await indexDocument({
      documentId: crypto.randomUUID(),
      ownerId: String(req.user.id),
      source,
      text,
    });
    return res.status(201).json(result);
  } catch {
    return res.status(500).json({ error: 'Failed to index document' });
  }
}

async function query(req, res) {
  if (!req.user?.id) return res.status(401).json({ error: 'Authentication required' });
  try {
    const question = req.body?.query ?? req.body?.question;
    if (typeof question !== 'string' || !question.trim() || question.length > 4000) {
      return res.status(400).json({ error: 'Provide a query of 1–4,000 characters' });
    }
    if (req.body?.ownerId != null) {
      return res.status(400).json({ error: 'Owner ID is assigned by the server' });
    }
    const documentId = req.body?.documentId ?? req.body?.resumeId ?? null;
    if (documentId !== null &&
        (typeof documentId !== 'string' || !documentId.trim() || documentId.length > 128)) {
      return res.status(400).json({ error: 'Invalid document identifier' });
    }
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6)
      .filter(item => item && ['user', 'assistant'].includes(item.role) &&
        typeof item.content === 'string')
      .map(item => ({ role: item.role, content: item.content.slice(0, 1000) })) : [];
    const result = await runAgent({
      query: question.trim(),
      ownerId: String(req.user.id),
      documentId,
      history,
    });
    return res.status(200).json(result);
  } catch {
    return res.status(500).json({ error: 'Agentic RAG query failed' });
  }
}

module.exports = { ingest, query };
