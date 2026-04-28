const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const templateService = require('../services/templateService');

router.use(requireAuth);

// List
router.get('/', (req, res) => {
  try {
    res.json(templateService.getAll());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single
router.get('/:id', (req, res) => {
  try {
    const template = templateService.getById(parseInt(req.params.id));
    if (!template) return res.status(404).json({ error: 'Không tìm thấy mẫu email' });
    res.json(template);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create
router.post('/', validate, (req, res) => {
  try {
    const template = templateService.create(req.body);
    res.status(201).json(template);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update
router.put('/:id', validate, (req, res) => {
  try {
    const template = templateService.update(parseInt(req.params.id), req.body);
    res.json(template);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete
router.delete('/:id', (req, res) => {
  try {
    templateService.remove(parseInt(req.params.id));
    res.json({ message: 'Đã xóa mẫu email' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Preview
router.post('/:id/preview', (req, res) => {
  try {
    const result = templateService.preview(parseInt(req.params.id), req.body.contact);
    if (!result) return res.status(404).json({ error: 'Không tìm thấy mẫu email' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Variables help
router.get('/help/variables', (req, res) => {
  res.json(templateService.getVariablesHelp());
});

module.exports = router;
