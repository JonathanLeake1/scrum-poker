const {
  ensureTablesExist,
  getRoom,
  getParticipants,
  saveParticipant,
  sanitizeParticipants,
} = require("../shared/storage");

module.exports = async function (context, req) {
  const { roomId, userId, name, isSpectator } = req.body || {};

  if (!roomId || !userId || !name) {
    context.res = { status: 400, body: { error: "roomId, userId, and name are required" } };
    return;
  }

  await ensureTablesExist();

  const room = await getRoom(roomId);
  if (!room) {
    context.res = { status: 404, body: { error: "Room not found" } };
    return;
  }

  await saveParticipant({
    roomId,
    userId,
    name,
    isSpectator: isSpectator || false,
    hasVoted: false,
    vote: null,
    isFacilitator: false,
  });

  // Add user to SignalR group for this room
  context.bindings.signalRGroupActions = [
    {
      userId,
      groupName: roomId,
      action: "add",
    },
  ];

  const participants = await getParticipants(roomId);
  const sanitized = sanitizeParticipants(participants, room.votesRevealed);

  // Notify everyone in the room
  context.bindings.signalRMessages = [
    {
      target: "participantJoined",
      groupName: roomId,
      arguments: [{ participants: sanitized, newParticipant: { userId, name, isSpectator } }],
    },
  ];

  context.res = {
    status: 200,
    body: {
      room: {
        roomId,
        storyName: room.storyName || "",
        votesRevealed: room.votesRevealed,
        timerActive: room.timerActive,
        timerDuration: room.timerDuration,
        timerStartTime: room.timerStartTime,
      },
      participants: sanitized,
    },
  };
};
