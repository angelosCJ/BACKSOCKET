const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const mongoose = require("mongoose");
const Message = require("./message");
require("dotenv").config();
const dns = require("node:dns/promises");


// Force Node.js to use Cloudflare + Google DNS
dns.setServers(["1.1.1.1", "8.8.8.8"]);

const PORT = process.env.PORT;
const MONGO_URL = process.env.URL

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json());

// ---- CONNECT TO MONGO ----
mongoose
  .connect(`${MONGO_URL}`)
  .then(() => console.log("MongoDB Connected"))
  .catch((err) => console.log("Mongo error:", err));

const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  // ---- JOIN ROOM ----
  socket.on("join_room", async (roomName) => {
    socket.join(roomName);

    const history = await Message.find({ room: roomName })
      .sort({ timestamp: 1 })
      .limit(50);

    socket.emit("message_history", history);

    socket.to(roomName).emit("receive_message", {
      message: `🔔 A user joined room: ${roomName}`,
      timestamp: new Date()
    });
  });

  // ---- SEND MESSAGE ----
 socket.on("send_message", async (data) => {
  const { room, message, sender } = data;

  try {
    const saved = await Message.create({
      room,
      message,
      sender: sender || socket.id
    });

    io.to(room).emit("receive_message", {
      _id: saved._id,
      message: saved.message,
      sender: saved.sender,
      room: saved.room,
      timestamp: saved.timestamp
    });

  } catch (err) {
    console.error("Error saving message:", err);
  }
});

  // ---- DELETE MESSAGE ----
  socket.on("delete_message", async ({ messageId, room }) => {
    try {
      const deletedMsg = await Message.findByIdAndUpdate(
        messageId,
        { deleted: true, message: "This message was deleted" },
        { new: true }
      );

      if (!deletedMsg) return;

      io.to(room).emit("message_deleted", {
        messageId: deletedMsg._id,
        message: deletedMsg.message
      });

    } catch (err) {
      console.error("Delete error:", err);
    }
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

server.listen(PORT, () => {
  console.log("Server is live on port",PORT);
});
