const { TableClient, TableServiceClient, odata } = require("@azure/data-tables");

const ROOMS_TABLE = "ScrumPokerRooms";
const PARTICIPANTS_TABLE = "ScrumPokerParticipants";

function getClient(tableName) {
  return TableClient.fromConnectionString(
    process.env.AZURE_STORAGE_CONNECTION_STRING,
    tableName
  );
}

async function ensureTablesExist() {
  const service = TableServiceClient.fromConnectionString(
    process.env.AZURE_STORAGE_CONNECTION_STRING
  );
  for (const table of [ROOMS_TABLE, PARTICIPANTS_TABLE]) {
    try {
      await service.createTable(table);
    } catch (e) {
      // Table already exists — ignore
    }
  }
}

async function getRoom(roomId) {
  const client = getClient(ROOMS_TABLE);
  try {
    return await client.getEntity(roomId, "room");
  } catch {
    return null;
  }
}

async function saveRoom(room) {
  const client = getClient(ROOMS_TABLE);
  await client.upsertEntity(
    { partitionKey: room.roomId, rowKey: "room", ...room },
    "Replace"
  );
}

async function getParticipants(roomId) {
  const client = getClient(PARTICIPANTS_TABLE);
  const results = [];
  const entities = client.listEntities({
    queryOptions: { filter: odata`PartitionKey eq ${roomId}` },
  });
  for await (const entity of entities) {
    results.push(entity);
  }
  return results;
}

async function saveParticipant(participant) {
  const client = getClient(PARTICIPANTS_TABLE);
  await client.upsertEntity(
    {
      partitionKey: participant.roomId,
      rowKey: participant.userId,
      ...participant,
    },
    "Replace"
  );
}

async function clearVotes(roomId) {
  const participants = await getParticipants(roomId);
  const client = getClient(PARTICIPANTS_TABLE);
  for (const p of participants) {
    await client.upsertEntity(
      { ...p, vote: null, hasVoted: false },
      "Replace"
    );
  }
}

function sanitizeParticipants(participants, revealVotes = false) {
  return participants.map((p) => ({
    userId: p.rowKey,
    name: p.name,
    isSpectator: p.isSpectator,
    hasVoted: p.hasVoted || false,
    vote: revealVotes && !p.isSpectator ? p.vote : null,
  }));
}

module.exports = {
  ensureTablesExist,
  getRoom,
  saveRoom,
  getParticipants,
  saveParticipant,
  clearVotes,
  sanitizeParticipants,
};
