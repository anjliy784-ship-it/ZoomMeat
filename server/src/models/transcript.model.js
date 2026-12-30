const mongoose = require('mongoose');

const transcriptSchema = new mongoose.Schema(
  {
    meetingCode: { type: String, required: true, unique: true },
    transcript: { type: String, default: '' },
    summary: { type: String, default: '' },
    actionItems: { type: [String], default: [] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.Transcript || mongoose.model('Transcript', transcriptSchema);