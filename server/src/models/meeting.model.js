const mongoose = require('mongoose');

const participantSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User', // links to the User model we just built
      required: true,
    },
    role: {
      type: String,
      enum: ['host', 'co-host', 'participant'],
      default: 'participant',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    leftAt: {
      type: Date,
    },
  },
  { _id: false } // no need for a separate ID inside each participant object
);

const meetingSchema = new mongoose.Schema(
  {
    meetingCode: {
      type: String,
      required: true,
      unique: true, // no two meetings can share the same code
      trim: true,
      index: true, // makes searching by meetingCode fast
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    participants: [participantSchema],
    passcodeHash: {
      type: String,
      select: false, // keeps passcode hidden in API responses
    },
    status: {
      type: String,
      enum: ['scheduled', 'live', 'ended'],
      default: 'scheduled',
    },
    scheduledAt: {
      type: Date,
    },
    startedAt: {
      type: Date,
    },
    endedAt: {
      type: Date,
    },
    settings: {
      allowChat: { type: Boolean, default: true },
      allowScreenShare: { type: Boolean, default: true },
      waitingRoom: { type: Boolean, default: false },
      autoRecord: { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
  }
);


const messageSchema = new mongoose.Schema(
  {
    meeting: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Meeting', // links to the meeting this message was sent in
      required: true,
      index: true, // makes loading a meeting's chat history fast
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User', // links to who sent the message
      required: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true, // automatically gives us createdAt (time sent)
  }
);


const transcriptSchema = new mongoose.Schema(
  {
    meeting: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Meeting',
      required: true,
      unique: true, // one transcript document per meeting
    },
    fullText: {
      type: String,
      default: '',
    },
    summary: {
      type: [String], // list of short bullet points
      default: [],
    },
    actionItems: [
      {
        task: { type: String, required: true },
        assignedTo: { type: String, default: 'Unassigned' },
        completed: { type: Boolean, default: false },
      },
    ],
  },
  {
    timestamps: true,
  }
);

const Transcript = mongoose.model('Transcript', transcriptSchema);
module.exports = Transcript;

const Message = mongoose.model('Message', messageSchema);
module.exports = Message;
const Meeting = mongoose.model('Meeting', meetingSchema);
module.exports = Meeting;