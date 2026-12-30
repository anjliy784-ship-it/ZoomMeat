const express = require('express');
const { protect } = require('../middleware/auth.middleware');
const {
  createMeeting,
  joinMeeting,
  getMyMeetings,
} = require('../controllers/meeting.controller');
const Transcript = require('../models/transcript.model');

const router = express.Router();

// Every meeting route requires a valid JWT token
router.use(protect);

router.post('/', createMeeting);
router.get('/', getMyMeetings);
router.post('/:meetingCode/join', joinMeeting);

// Save (or update) AI summary for a meeting
router.post('/:meetingCode/summary', async (req, res) => {
  try {
    const { meetingCode } = req.params;
    const { transcript, summary, action_items } = req.body;

    const saved = await Transcript.findOneAndUpdate(
      { meetingCode },
      {
        meetingCode,
        transcript: transcript || '',
        summary: summary || '',
        actionItems: action_items || [],
        createdBy: req.user._id,
      },
      { upsert: true, new: true }
    );

    res.json({ success: true, data: saved });
  } catch (err) {
    console.error('Save summary error:', err);
    res.status(500).json({ message: 'Failed to save AI summary.' });
  }
});

// Get saved AI summary for a meeting
router.get('/:meetingCode/summary', async (req, res) => {
  try {
    const { meetingCode } = req.params;
    const saved = await Transcript.findOne({ meetingCode });
    res.json({ data: saved || null });
  } catch (err) {
    console.error('Fetch summary error:', err);
    res.status(500).json({ message: 'Failed to load AI summary.' });
  }
});

module.exports = router;

