import { sandboxReady } from './astra.js';
import { Studio } from './studio.js';
import { raceServer } from './race.js';
import { RecordBook } from './record.js';

const records = new RecordBook(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_PUBLISHABLE_KEY,
  process.env.RACE_WRITE_TOKEN,
);
await records.sync();
const port = Number(process.env.PORT || 2567);
const key = process.env.OPENAI_API_KEY?.trim();
const ready = key && await sandboxReady();
if (key && !ready) console.warn('Astra sandbox check failed. Custom requests disabled.');
const studio = new Studio(records, ready ? key : '', process.env.ASTRA_DAILY_USD,
  undefined, !process.env.RENDER);
await raceServer(records, studio).listen(port, process.env.RENDER ? '0.0.0.0' : '127.0.0.1');
console.log('Star Scoop race server listening on port', port);
