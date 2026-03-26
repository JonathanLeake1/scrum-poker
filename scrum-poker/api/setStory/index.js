const { getRoom, saveRoom } = require("../shared/storage");

module.exports = async function (context, req) {
  const { roomId, facilitatorToken, storyName } = req.body || {};

  if (!roomId || !facilitatorToken || storyName === undefined) {
    context.res = { status: 400, body: { error: "roomId, facilitatorToken, and storyName are required" } };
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

  await saveRoom({ ...room, roomId, storyName });

  context.bindings.signalRMessages = [
    {
      target: "storyUpdated",
      groupName: roomId,
      arguments: [{ storyName }],
    },
  ];

  context.res = { status: 200, body: { success: true } };
};
