const express = require('express');
const Message = require('../models/Message');
const Channel = require('../models/Channel');

const router = express.Router({ mergeParams: true });

// Store io instance - will be set from server.js
let ioInstance = null;
router.setIO = (io) => {
  ioInstance = io;
};

// Get messages for a channel with pagination (newest first)
router.get('/:channelId', async (req, res) => {
  try {
    const { channelId } = req.params;
    const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
    const before = req.query.before; // ISO date string or message id could be used; use createdAt date here

    const channel = await Channel.findById(channelId);
    if (!channel) {
      return res.status(404).json({ message: 'Channel not found' });
    }

    const query = { channel: channelId };
    if (before) {
      query.createdAt = { $lt: new Date(before) };
    }

    const messages = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('sender', 'username');

    const formatted = messages.map((m) => ({
      id: m._id,
      text: m.text,
      channelId: m.channel,
      sender: { id: m.sender._id, username: m.sender.username },
      createdAt: m.createdAt,
    }));

    return res.json({
      messages: formatted,
      hasMore: messages.length === limit,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Create a new message in a channel
router.post('/:channelId', async (req, res) => {
  try {
    const { channelId } = req.params;
    const { text } = req.body;
    if (!text) {
      return res.status(400).json({ message: 'Text is required' });
    }

    const channel = await Channel.findById(channelId);
    if (!channel) {
      return res.status(404).json({ message: 'Channel not found' });
    }

    const message = await Message.create({
      channel: channelId,
      sender: req.user.id,
      text,
    });

    const populated = await message.populate('sender', 'username');

    const payload = {
      id: populated._id,
      text: populated.text,
      channelId,
      sender: { id: populated.sender._id, username: populated.sender.username },
      createdAt: populated.createdAt,
    };

    // Broadcast the message to all users in the channel via Socket.IO
    if (ioInstance) {
      ioInstance.to(channelId).emit('message:new', payload);
    }

    return res.status(201).json(payload);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;



