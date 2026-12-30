const crypto = require('crypto');
const Meeting = require('../models/meeting.model');

// Helper to create a clean meeting code like "zm-a3f8c2"
const generateMeetingCode = () => {
  return `zm-${crypto.randomBytes(3).toString('hex')}`;
};

// 1. Create a new meeting
const createMeeting = async (req, res) => {
  try {
    const { title, scheduledAt } = req.body;

    if (!title) {
      return res.status(400).json({ message: 'Meeting title is required' });
    }

    const meeting = await Meeting.create({
      meetingCode: generateMeetingCode(),
      title,
      host: req.user._id, // comes from our protect middleware
      participants: [
        {
          user: req.user._id,
          role: 'host',
        },
      ],
      status: scheduledAt ? 'scheduled' : 'live',
      scheduledAt: scheduledAt || null,
      startedAt: scheduledAt ? null : new Date(),
    });

    return res.status(201).json({
      message: 'Meeting created successfully',
      meeting,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// 2. Join an existing meeting by code
const joinMeeting = async (req, res) => {
  try {
    const { meetingCode } = req.params;

    const meeting = await Meeting.findOne({ meetingCode });
    if (!meeting) {
      return res.status(404).json({ message: 'Meeting not found' });
    }

    if (meeting.status === 'ended') {
      return res.status(400).json({ message: 'This meeting has already ended' });
    }

    // Only add the user if they aren't already in the participants list
    const alreadyJoined = meeting.participants.some(
      (p) => p.user.toString() === req.user._id.toString()
    );

    if (!alreadyJoined) {
      meeting.participants.push({
        user: req.user._id,
        role: 'participant',
      });
      await meeting.save();
    }

    return res.status(200).json({
      message: 'Joined meeting successfully',
      meeting,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// 3. Get all meetings created or joined by the logged-in user
const getMyMeetings = async (req, res) => {
  try {
    const meetings = await Meeting.find({
      $or: [
        { host: req.user._id },
        { 'participants.user': req.user._id },
      ],
    })
      .populate('host', 'name email')
      .sort({ createdAt: -1 }); // newest first

    return res.status(200).json({ meetings });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

module.exports = { createMeeting, joinMeeting, getMyMeetings };