const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const upload = require('../middleware/upload');
const contactService = require('../services/contactService');

router.use(requireAuth);

// List contacts
router.get('/', (req, res) => {
  try {
    const { group_id, search, page, limit } = req.query;
    const result = contactService.getAll({
      groupId: group_id ? parseInt(group_id) : undefined,
      search,
      page: page ? parseInt(page) : 1,
      limit: limit ? parseInt(limit) : 50,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single contact
router.get('/:id', (req, res) => {
  try {
    const contact = contactService.getById(parseInt(req.params.id));
    if (!contact) return res.status(404).json({ error: 'Không tìm thấy liên hệ' });
    res.json(contact);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create contact
router.post('/', validate, (req, res) => {
  try {
    const contact = contactService.create(req.body);
    res.status(201).json(contact);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update contact
router.put('/:id', validate, (req, res) => {
  try {
    const contact = contactService.update(parseInt(req.params.id), req.body);
    res.json(contact);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete contact
router.delete('/:id', (req, res) => {
  try {
    contactService.remove(parseInt(req.params.id));
    res.json({ message: 'Đã xóa liên hệ' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Import CSV
router.post('/import', upload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Chưa chọn file CSV' });
    const result = contactService.importFromCSV(req.file.buffer);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Export CSV
router.get('/export/download', (req, res) => {
  try {
    const { contacts } = contactService.getAll({ limit: 100000 });
    const csv = contactService.exportToCSV(contacts.contacts);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename=contacts.csv');
    res.send(csv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Stats
router.get('/stats/overview', (req, res) => {
  try {
    res.json(contactService.getStats());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Groups
router.get('/groups/list', (req, res) => {
  try {
    res.json(contactService.getAllGroups());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/groups', (req, res) => {
  try {
    const group = contactService.createGroup(req.body.name, req.body.description);
    res.status(201).json(group);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/groups/:id', (req, res) => {
  try {
    const group = contactService.updateGroup(parseInt(req.params.id), req.body.name, req.body.description);
    res.json(group);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/groups/:id', (req, res) => {
  try {
    contactService.deleteGroup(parseInt(req.params.id));
    res.json({ message: 'Đã xóa nhóm' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
