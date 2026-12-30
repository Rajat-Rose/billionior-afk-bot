const mineflayer = require('mineflayer');

const HOST = 'play.lostdrkc.in';
const PORT = 25565;
const USERNAME = 'billionior';
const ALLOWED_TPA_USER = 'yehheropie';
const PASSWORD = process.env.BOT_PASSWORD; // GitHub Secrets se aayega

// 5 hours 40 mins (6 hr GitHub Actions limit se pehle safely band hoga)
const SESSION_MS = (5 * 60 + 40) * 60 * 1000;

let bot;
let serverJoined = false;
let shuttingDown = false;
let authSent = false;
let reconnectAttempts = 0;

function getReconnectDelayMs() {
  // 1m -> 2m -> 4m -> 8m -> 10m max + random jitter
  const baseMs = Math.min(600_000, 60_000 * Math.pow(2, reconnectAttempts));
  const jitterMs = Math.floor(Math.random() * 15_000);
  return baseMs + jitterMs;
}

function startBot() {
  if (shuttingDown) return;

  console.log(`[BOT] Connecting to ${HOST}:${PORT} as ${USERNAME}...`);
  serverJoined = false;
  authSent = false;

  bot = mineflayer.createBot({
    host: HOST,
    port: PORT,
    username: USERNAME,
    auth: 'offline', // cracked/offline server auth (AuthMe/LoginSecurity)
    version: false   // auto-detect server version
  });

  bot.on('spawn', () => {
    reconnectAttempts = 0; // successful join -> reset backoff
    console.log('[BOT] Spawned in server.');
    // Fallback: agar 8 sec tak auth prompt na aaye to direct /server Survival try karega
    setTimeout(() => {
      if (!serverJoined && bot && bot.entity) {
        console.log('[BOT] Fallback: sending /server Survival');
        bot.chat('/server Survival');
        serverJoined = true;
      }
    }, 8000);
  });

  bot.on('messagestr', (message) => {
    const msg = message.trim();
    const lower = msg.toLowerCase();
    console.log(`[CHAT] ${msg}`);

    // 1. Register handling
    if (!authSent && lower.includes('/register')) {
      if (!PASSWORD) {
        console.log('[ERROR] BOT_PASSWORD secret missing!');
        return;
      }
      authSent = true;
      console.log('[BOT] Registering...');
      bot.chat(`/register ${PASSWORD} ${PASSWORD}`);
      setTimeout(() => {
        if (bot) bot.chat('/server Survival');
        serverJoined = true;
      }, 3000);
      return;
    }

    // 2. Login handling
    if (!authSent && lower.includes('/login')) {
      if (!PASSWORD) {
        console.log('[ERROR] BOT_PASSWORD secret missing!');
        return;
      }
      authSent = true;
      console.log('[BOT] Logging in...');
      bot.chat(`/login ${PASSWORD}`);
      setTimeout(() => {
        if (bot) bot.chat('/server Survival');
        serverJoined = true;
      }, 3000);
      return;
    }

    // 3. Successful login/register confirm hone par Survival join
    if (
      !serverJoined &&
      (lower.includes('successfully logged in') ||
        lower.includes('successfully registered') ||
        lower.includes('welcome'))
    ) {
      serverJoined = true;
      setTimeout(() => {
        if (bot) bot.chat('/server Survival');
      }, 2000);
    }

    // 4. Only accept TPA from yehheropie
    if (
      lower.includes(ALLOWED_TPA_USER.toLowerCase()) &&
      (lower.includes('requested to teleport') ||
        lower.includes('has requested to teleport') ||
        lower.includes('wants to teleport') ||
        lower.includes('/tpaccept'))
    ) {
      console.log(`[BOT] Accepting TPA from ${ALLOWED_TPA_USER}`);
      bot.chat('/tpaccept');
    }
  });

  bot.on('kicked', (reason) => {
    console.log('[BOT] Kicked:', reason);
  });

  bot.on('error', (err) => {
    console.log('[BOT] Error:', err.message);
  });

  bot.on('end', () => {
    if (shuttingDown) {
      console.log('[BOT] Session ended cleanly for auto-restart.');
      process.exit(0);
    }
    const delayMs = getReconnectDelayMs();
    reconnectAttempts += 1;
    console.log(`[BOT] Disconnected. Reconnecting in ${Math.round(delayMs / 1000)}s...`);
    setTimeout(startBot, delayMs);
  });
}

// Anti-AFK (har 60 sec mein halka jump taaki server AFK kick na kare)
setInterval(() => {
  if (bot && bot.entity && !shuttingDown) {
    bot.setControlState('jump', true);
    setTimeout(() => bot && bot.setControlState('jump', false), 300);
  }
}, 60000);

// 5h 40m baad clean shutdown -> GitHub Actions next run trigger karega
setTimeout(() => {
  console.log('[BOT] 5h 40m reached. Closing bot so next workflow can start...');
  shuttingDown = true;
  if (bot) bot.quit();
  setTimeout(() => process.exit(0), 5000);
}, SESSION_MS);

startBot();
