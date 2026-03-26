const { getRoom, saveRoom } = require("../shared/storage");

module.exports = async function (context, req) {
  const { roomId, facilitatorToken, duration, action } = req.body || {};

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

  let timerActive = room.timerActive;
  let timerStartTime = room.timerStartTime;
  let timerDuration = room.timerDuration;

  if (action === "start") {
    timerActive = true;
    timerDuration = duration || 60;
    timerStartTime = new Date().toISOString();
  } else if (action === "stop") {
    timerActive = false;
    timerStartTime = null;
  }

  await saveRoom({ ...room, roomId, timerActive, timerStartTime, timerDuration });

  context.bindings.signalRMessages = [
    {
      target: "timerUpdated",
      groupName: roomId,
      arguments: [{ timerActive, timerDuration, timerStartTime }],
    },
  ];

  context.res = { status: 200, body: { success: true } };
};
