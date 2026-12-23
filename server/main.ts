import { raceServer } from './race.js';
import { RecordBook } from './record.js';

const records = new RecordBook(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_PUBLISHABLE_KEY,
  process.env.RACE_WRITE_TOKEN,
);
await records.sync();
const port = Number(process.env.PORT || 2567);
await raceServer(records).listen(port, process.env.RENDER ? '0.0.0.0' : '127.0.0.1');
console.log('Star Scoop race server listening on port', port);
