const { getRoom, saveRoom, getParticipants, sanitizeParticipants } = require("../shared/storage");

module.exports = async function (context, req) {
  const { roomId, facilitatorToken } = req.body || {};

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

  await saveRoom({ ...room, roomId, votesRevealed: true, timerActive: false });

  const participants = await getParticipants(roomId);
  const sanitized = sanitizeParticipants(participants, true);

  // Calculate average (excluding spectators and non-voters)
  const votes = sanitized.filter((p) => !p.isSpectator && p.vote !== null).map((p) => Number(p.vote));
  const average = votes.length > 0 ? (votes.reduce((a, b) => a + b, 0) / votes.length).toFixed(1) : null;

  context.bindings.signalRMessages = [
    {
      target: "votesRevealed",
      groupName: roomId,
      arguments: [{ participants: sanitized, average }],
    },
  ];

  context.res = { status: 200, body: { success: true } };
};
