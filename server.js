const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const ROOM = "public-room";

// Website files main folder se load hongi
app.use(express.static(__dirname));

// Online users
function updateRoomUsers() {
    const room = io.sockets.adapter.rooms.get(ROOM);
    const users = [];

    if (room) {
        for (const id of room) {
            const socket = io.sockets.sockets.get(id);
            if (socket) {
                users.push({
                    id,
                    name: socket.data.username || "Guest"
                });
            }
        }
    }

    io.to(ROOM).emit("room users", users);
}

// Socket connection
io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    // Text chat
    socket.on("chat message", (data) => {
        if (!data || !data.message) return;

        io.emit("chat message", {
            username: String(data.username || "Guest"),
            message: String(data.message)
        });
    });

    // Voice room join
    socket.on("join voice room", (username) => {
        socket.data.username = String(username || "Guest");

        if (socket.rooms.has(ROOM)) return;

        socket.join(ROOM);

        const otherUsers = Array.from(
            io.sockets.adapter.rooms.get(ROOM) || []
        ).filter(id => id !== socket.id);

        socket.emit("existing users", otherUsers);

        socket.to(ROOM).emit("user joined", {
            id: socket.id,
            name: socket.data.username
        });

        updateRoomUsers();
    });

    // Voice signaling
    socket.on("offer", (data) => {
        io.to(data.to).emit("offer", {
            offer: data.offer,
            from: socket.id
        });
    });

    socket.on("answer", (data) => {
        io.to(data.to).emit("answer", {
            answer: data.answer,
            from: socket.id
        });
    });

    socket.on("ice-candidate", (data) => {
        io.to(data.to).emit("ice-candidate", {
            candidate: data.candidate,
            from: socket.id
        });
    });

    // Voice room leave
    socket.on("leave voice room", () => {
        socket.leave(ROOM);
        socket.to(ROOM).emit("user left", socket.id);
        updateRoomUsers();
    });

    socket.on("disconnect", () => {
        if (socket.rooms.has(ROOM)) {
            socket.to(ROOM).emit("user left", socket.id);
            socket.leave(ROOM);
            updateRoomUsers();
        }
        console.log("User disconnected:", socket.id);
    });
});

server.listen(PORT, "0.0.0.0", () => {
    console.log("Server running on port " + PORT);
});
