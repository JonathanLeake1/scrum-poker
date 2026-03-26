const { v4: uuidv4 } = require("uuid");
const { ensureTablesExist, saveRoom, saveParticipant } = require("../shared/storage");

module.exports = async function (context, req) {
  const { name, userId } = req.body || {};

  if (!name || !userId) {
    context.res = { status: 400, body: { error: "name and userId are required" } };
    return;
  }

  await ensureTablesExist();

  const roomId = uuidv4().substring(0, 8).toUpperCase();
  const facilitatorToken = uuidv4();

  await saveRoom({
    roomId,
    facilitatorToken,
    storyName: "",
    votesRevealed: false,
    timerActive: false,
    timerDuration: 0,
    timerStartTime: null,
    createdAt: new Date().toISOString(),
  });

  await saveParticipant({
    roomId,
    userId,
    name,
    isSpectator: false,
    hasVoted: false,
    vote: null,
    isFacilitator: true,
  });

  context.res = {
    status: 200,
    body: { roomId, facilitatorToken },
  };
};
