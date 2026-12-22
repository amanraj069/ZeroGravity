import { io, Socket } from "socket.io-client";
import API_BASE_URL from "@/config/api";

let socket: Socket | null = null;
/** The last attempt to connect failed, and none has worked since */
let unreachable = false;

// Rooms to rejoin on every (re)connect: Socket.IO drops room membership on reconnect
const quizRooms = new Set<string>();
const quizHostRooms = new Set<string>();

// The server closing the connection (signed out elsewhere, a restart) is the one drop Socket.IO
// doesn't come back from by itself
const SERVER_CLOSED_RETRY_MS = 2000;

/** The app's one live connection, opened the first time a screen needs it */
export const getSocket = (): Socket => {
  if (!socket) {
    socket = io(API_BASE_URL, {
      transports: ["websocket"],
      withCredentials: true,
      // Fallback for when the auth cookie isn't sent cross-site; the server
      // tries this and the cookie, using whichever is valid
      auth: (cb) => {
        let token: string | null = null;
        try {
          token = localStorage.getItem("authToken");
        } catch {}
        cb(token ? { token } : {});
      },
    });

    socket.on("connect_error", () => {
      unreachable = true;
    });
    socket.on("connect", () => {
      unreachable = false;
      quizRooms.forEach((quizId) => socket?.emit("quiz:join-room", { quizId }));
      quizHostRooms.forEach((quizId) =>
        socket?.emit("quiz:join-host-room", { quizId }),
      );
    });
    socket.on("disconnect", (reason) => {
      if (reason === "io server disconnect") setTimeout(() => socket?.connect(), SERVER_CLOSED_RETRY_MS);
    });
  } else if (!socket.active) {
    // Closed on signing out: a screen needs it again
    socket.connect();
  }
  return socket;
};

/** True while the live connection is known to be down, so nothing needs to wait for it */
export const isSocketUnreachable = () => unreachable;

/** The server reads who you are when the connection opens, so signing in opens it again */
export const reconnectSocket = () => {
  if (socket?.active) socket.disconnect().connect();
};

/** Signed out: stop receiving anything meant for that person */
export const closeSocket = () => {
  quizRooms.clear();
  quizHostRooms.clear();
  socket?.disconnect();
};

export const joinQuizRoom = (quizId: string) => {
  quizRooms.add(quizId);
  const s = getSocket();
  s.emit("quiz:join-room", { quizId });
};

// Host-only room carrying live vote counts; the server checks the caller owns the quiz
export const joinQuizHostRoom = (quizId: string) => {
  quizHostRooms.add(quizId);
  getSocket().emit("quiz:join-host-room", { quizId });
};
