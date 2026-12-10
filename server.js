const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);

const io = new Server(server);

const PORT = 3000;
const ROOM = "public-room";

// Public folder se website load hogi
app.use(express.static(path.join(__dirname, "public")));

// Online users ki list update
function updateRoomUsers() {
    const room = io.sockets.adapter.rooms.get(ROOM);
    const users = [];

    if (room) {
        for (const id of room) {
            const socket = io.sockets.sockets.get(id);

            if (socket) {
                users.push({
                    id: id,
                    name: socket.data.username || "Guest"
                });
            }
        }
    }

    console.log("ONLINE USERS:", users);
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

        const alreadyJoined = socket.rooms.has(ROOM);

        if (alreadyJoined) return;

        console.log("JOIN:", socket.data.username);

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

    // Voice signal
    socket.on("voice signal", (data) => {

        if (!data || !data.to || !data.signal) return;

        io.to(data.to).emit("voice signal", {
            signal: data.signal,
            from: socket.id
        });
    });

    // Leave voice room
    socket.on("leave voice room", () => {

        if (!socket.rooms.has(ROOM)) return;

        console.log("USER LEFT:", socket.data.username);

        socket.to(ROOM).emit("user left", socket.id);

        socket.leave(ROOM);

        updateRoomUsers();
    });

    // Disconnect
    socket.on("disconnect", () => {

        console.log("User disconnected:", socket.id);

        if (socket.rooms.has(ROOM)) {
            socket.to(ROOM).emit("user left", socket.id);
            socket.leave(ROOM);
        }

        updateRoomUsers();
    });

});

// Start server
server.listen(PORT, () => {
    console.log("Server running on port " + PORT);
});