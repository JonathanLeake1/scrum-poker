const { getRoom, saveRoom, getParticipants, clearVotes, sanitizeParticipants } = require("../shared/storage");

module.exports = async function (context, req) {
  const { roomId, facilitatorToken, storyName } = req.body || {};

  if (!roomId || !facilitatorToken) {
    context.res = { status: 400, body: { error: "roomId and facilitatorToken are required" } };
    return;
  }

  const room = await getRoom(roomId);
  if (!room) {
    context.res = { status: 404, body: { error: "Room not found" } };
    return;
  }

  if (room.facilitatorToken !== facilitatorToken) {
    context.res = { status: 403, body: { error: "Invalid facilitator token" } };
    return;
  }

  await saveRoom({
    ...room,
    roomId,
    votesRevealed: false,
    timerActive: false,
    timerStartTime: null,
    storyName: storyName !== undefined ? storyName : room.storyName,
  });

  await clearVotes(roomId);

  const participants = await getParticipants(roomId);
  const sanitized = sanitizeParticipants(participants, false);

  context.bindings.signalRMessages = [
    {
      target: "roundReset",
      groupName: roomId,
      arguments: [{ participants: sanitized, storyName: storyName !== undefined ? storyName : room.storyName }],
    },
  ];

  context.res = { status: 200, body: { success: true } };
};
