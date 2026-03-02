
const mongoose = require("mongoose");

const MessageSchema = new mongoose.Schema({
  room: { type: String, required: true },
  message: { type: String, required: true },
  sender: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
  deleted: { type: Boolean, default: false }  // <--- important
});

module.exports = mongoose.model("Message", MessageSchema);

