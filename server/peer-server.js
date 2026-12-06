// Optional: your own matchmaking server instead of the free public PeerJS one.
// Useful for offline LAN parties and for automated tests.
//   npm run peer           -> listens on :9000
//   open the game with ?peer=<this-computer's-ip>:9000
import { PeerServer } from 'peer';

const port = Number(process.env.PORT) || 9000;
PeerServer({ port, host: process.env.HOST || '0.0.0.0', path: '/', allow_discovery: false });
console.log(`DarwinCars matchmaking server on :${port}  (open the game with ?peer=<ip>:${port})`);
