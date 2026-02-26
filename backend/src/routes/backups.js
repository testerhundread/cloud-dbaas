const express = require('express');
const { v4: uuidv4 } = require('uuid');
const authMiddleware = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();
const backups = new Map();

router.post('/', authMiddleware, async (req, res) => {
  try {
    const { databaseId, backupType = 'full' } = req.body;
    if (!databaseId) return res.status(400).json({ error: 'Bad Request', message: 'databaseId is required' });

    const validTypes = ['full', 'schema', 'data'];
    if (!validTypes.includes(backupType)) return res.status(400).json({ error: 'Bad Request', message: `Invalid backup type: ${validTypes.join(', ')}` });

    const backupId = uuidv4();
    const backup = {
      id: backupId,
      databaseId,
      userId: req.user.userId,
      type: backupType,
      status: 'in_progress',
      size: Math.floor(Math.random() * 5000) + 100,
      createdAt: new Date().toISOString(),
      completedAt: null,
      downloadUrl: null,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    };

    backups.set(backupId, backup);
    setTimeout(() => {
      const b = backups.get(backupId);
      if (b) { b.status = 'completed'; b.completedAt = new Date().toISOString(); b.downloadUrl = `/api/backups/${backupId}/download`; }
    }, 2000);

    res.status(201).json({ message: 'Backup initiated', backup: { id: backup.id, databaseId: backup.databaseId, type: backup.type, status: backup.status, size: backup.size, createdAt: backup.createdAt, expiresAt: backup.expiresAt } });
  } catch (error) {
    logger.error('Create backup error:', error);
    res.status(500).json({ error: 'Internal Server Error', message: 'Failed to create backup' });
  }
});

router.get('/', authMiddleware, async (req, res) => {
  try {
    const { databaseId } = req.query;
    let userBackups = Array.from(backups.values()).filter(b => b.userId === req.user.userId);
    if (databaseId) userBackups = userBackups.filter(b => b.databaseId === databaseId);
    userBackups.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ backups: userBackups.map(b => ({ id: b.id, databaseId: b.databaseId, type: b.type, status: b.status, size: b.size, createdAt: b.createdAt, completedAt: b.completedAt, expiresAt: b.expiresAt })), total: userBackups.length });
  } catch (error) {
    logger.error('Get backups error:', error);
    res.status(500).json({ error: 'Internal Server Error', message: 'Failed to retrieve backups' });
  }
});

router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const backup = backups.get(req.params.id);
    if (!backup) return res.status(404).json({ error: 'Not Found', message: 'Backup not found' });
    if (backup.userId !== req.user.userId) return res.status(403).json({ error: 'Forbidden', message: 'Access denied' });
    res.json({ backup });
  } catch (error) {
    res.status(500).json({ error: 'Internal Server Error', message: 'Failed to retrieve backup' });
  }
});

router.get('/:id/download', authMiddleware, async (req, res) => {
  try {
    const backup = backups.get(req.params.id);
    if (!backup) return res.status(404).json({ error: 'Not Found', message: 'Backup not found' });
    if (backup.userId !== req.user.userId) return res.status(403).json({ error: 'Forbidden', message: 'Access denied' });
    if (backup.status !== 'completed') return res.status(400).json({ error: 'Bad Request', message: 'Backup not ready' });
    res.json({ message: 'Download initiated', backupId: backup.id, downloadUrl: `https://storage.example.com/backups/${backup.id}.sql.gz` });
  } catch (error) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.post('/:id/restore', authMiddleware, async (req, res) => {
  try {
    const backup = backups.get(req.params.id);
    if (!backup) return res.status(404).json({ error: 'Not Found', message: 'Backup not found' });
    if (backup.userId !== req.user.userId) return res.status(403).json({ error: 'Forbidden', message: 'Access denied' });
    if (backup.status !== 'completed') return res.status(400).json({ error: 'Bad Request', message: 'Cannot restore incomplete backup' });
    const restoreId = uuidv4();
    res.status(202).json({ message: 'Restore initiated', restore: { id: restoreId, backupId: backup.id, status: 'in_progress', startedAt: new Date().toISOString() } });
  } catch (error) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const backup = backups.get(req.params.id);
    if (!backup) return res.status(404).json({ error: 'Not Found' });
    if (backup.userId !== req.user.userId) return res.status(403).json({ error: 'Forbidden' });
    backups.delete(req.params.id);
    res.json({ message: 'Backup deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.post('/schedule', authMiddleware, async (req, res) => {
  try {
    const { databaseId, schedule, retentionDays = 7 } = req.body;
    if (!databaseId || !schedule) return res.status(400).json({ error: 'Bad Request', message: 'databaseId and schedule required' });
    const validSchedules = ['hourly', 'daily', 'weekly', 'monthly'];
    if (!validSchedules.includes(schedule)) return res.status(400).json({ error: 'Bad Request', message: `Invalid: ${validSchedules.join(', ')}` });
    const scheduleId = uuidv4();
    res.status(201).json({ message: 'Schedule created', schedule: { id: scheduleId, databaseId, userId: req.user.userId, schedule, retentionDays, enabled: true, createdAt: new Date().toISOString() } });
  } catch (error) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

module.exports = router;
