const { getRoom, getParticipants, sanitizeParticipants } = require("../shared/storage");

module.exports = async function (context, req) {
  const roomId = context.bindingData.roomId;

  const room = await getRoom(roomId);
  if (!room) {
    context.res = { status: 404, body: { error: "Room not found" } };
    return;
  }

  const participants = await getParticipants(roomId);
  const sanitized = sanitizeParticipants(participants, room.votesRevealed);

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
