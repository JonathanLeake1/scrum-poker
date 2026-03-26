const { getRoom, getParticipants, saveParticipant, sanitizeParticipants } = require("../shared/storage");

module.exports = async function (context, req) {
  const { roomId, userId, vote } = req.body || {};

  if (!roomId || !userId || vote === undefined) {
    context.res = { status: 400, body: { error: "roomId, userId, and vote are required" } };
    return;
  }

  const room = await getRoom(roomId);
  if (!room) {
    context.res = { status: 404, body: { error: "Room not found" } };
    return;
  }

  if (room.votesRevealed) {
    context.res = { status: 400, body: { error: "Votes already revealed — start a new round first" } };
    return;
  }

  const participants = await getParticipants(roomId);
  const participant = participants.find((p) => p.rowKey === userId);
  if (!participant) {
    context.res = { status: 404, body: { error: "Participant not found in room" } };
    return;
  }

  if (participant.isSpectator) {
    context.res = { status: 403, body: { error: "Spectators cannot vote" } };
    return;
  }

  await saveParticipant({ ...participant, roomId, userId, vote, hasVoted: true });

  const updatedParticipants = await getParticipants(roomId);
  const sanitized = sanitizeParticipants(updatedParticipants, false);

  context.bindings.signalRMessages = [
    {
      target: "voteReceived",
      groupName: roomId,
      arguments: [{ participants: sanitized }],
    },
  ];

  context.res = { status: 200, body: { success: true } };
};
