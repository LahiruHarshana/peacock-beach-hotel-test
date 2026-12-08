import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI_TEST ?? "mongodb://127.0.0.1:27018/?replicaSet=rs0";

async function supportsTransactions(client: MongoClient) {
  const session = client.startSession();
  try {
    await session.withTransaction(async () => {
      const db = client.db();
      await db.collection("_txn_probe").insertOne({ probe: true }, { session });
      await db.collection("_txn_probe").deleteOne({ probe: true }, { session });
    });
    return true;
  } catch {
    return false;
  } finally {
    await session.endSession();
  }
}

async function main() {
  const client = new MongoClient(uri);
  await client.connect();
  const status = await client.db().admin().command({ replSetGetStatus: 1 }).catch(() => null);
  const tx = await supportsTransactions(client);
  await client.close();
  const out = {
    uri: uri.replace(/\/\/[^@]+@/, "//***@"),
    replicaSetHealthy: Boolean(status?.ok),
    multiDocumentTransactions: tx,
  };
  console.log(JSON.stringify(out, null, 2));
  if (!tx) process.exit(1);
}

void main();