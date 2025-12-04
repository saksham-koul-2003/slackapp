const express = require('express');
const Channel = require('../models/Channel');

const router = express.Router();

// Get all channels with member counts
router.get('/', async (req, res) => {
  try {
    const channels = await Channel.find({})
      .populate('members', 'username')
      .sort({ createdAt: 1 });

    const result = channels.map((ch) => ({
      id: ch._id,
      name: ch.name,
      members: ch.members.map((m) => ({ id: m._id, username: m.username })),
      memberCount: ch.members.length,
    }));

    return res.json(result);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Create new channel
router.post('/', async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) {
      return res.status(400).json({ message: 'Name is required' });
    }
    const existing = await Channel.findOne({ name });
    if (existing) {
      return res.status(409).json({ message: 'Channel name already exists' });
    }
    const channel = await Channel.create({ name, members: [req.user.id] });
    return res.status(201).json({
      id: channel._id,
      name: channel.name,
      members: [{ id: req.user.id, username: req.user.username }],
      memberCount: 1,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Join channel
router.post('/:channelId/join', async (req, res) => {
  try {
    const { channelId } = req.params;
    const channel = await Channel.findById(channelId);
    if (!channel) {
      return res.status(404).json({ message: 'Channel not found' });
    }
    if (!channel.members.includes(req.user.id)) {
      channel.members.push(req.user.id);
      await channel.save();
    }
    return res.json({ message: 'Joined channel' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Leave channel
router.post('/:channelId/leave', async (req, res) => {
  try {
    const { channelId } = req.params;
    const channel = await Channel.findById(channelId);
    if (!channel) {
      return res.status(404).json({ message: 'Channel not found' });
    }
    channel.members = channel.members.filter(
      (memberId) => memberId.toString() !== req.user.id,
    );
    await channel.save();
    return res.json({ message: 'Left channel' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;



