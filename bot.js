const mineflayer = require('mineflayer');

const HOST = 'play.lostdrkc.in';
const USERNAME = 'billionior';
const ALLOWED_TPA_USER = 'yehheropie';
const PASSWORD = process.env.BOT_PASSWORD;

// 5 hours 40 mins
const SESSION_MS = (5 * 60 + 40) * 60 * 1000;

let bot;
let serverJoined = false;
let shuttingDown = false;
let loginSent = false;
let reconnectAttempts = 0;

function getReconnectDelayMs() {
  const baseMs = Math.min(600_000, 60_000 * Math.pow(2, reconnectAttempts));
  const jitterMs = Math.floor(Math.random() * 15_000);
  return baseMs + jitterMs;
}

function startBot() {
  if (shuttingDown) return;

  console.log(`[BOT] Connecting to ${HOST} as ${USERNAME}...`);
  serverJoined = false;
  loginSent = false;

  bot = mineflayer.createBot({
    host: HOST,
    username: USERNAME,
    auth: 'offline',
    version: false
  });

  bot.on('spawn', () => {
    reconnectAttempts = 0;
    console.log('[BOT] Spawned in server.');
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

    // Only login (already manually registered)
    if (!loginSent && lower.includes('/login')) {
      if (!PASSWORD) {
        console.log('[ERROR] BOT_PASSWORD secret missing!');
        return;
      }
      loginSent = true;
      console.log('[BOT] Logging in...');
      bot.chat(`/login ${PASSWORD}`);
      setTimeout(() => {
        if (bot) bot.chat('/server Survival');
        serverJoined = true;
      }, 3000);
      return;
    }

    if (
      !serverJoined &&
      (lower.includes('successfully logged in') || lower.includes('welcome'))
    ) {
      serverJoined = true;
      setTimeout(() => {
        if (bot) bot.chat('/server Survival');
      }, 2000);
    }

    // Only accept TPA from yehheropie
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
    console.log('[BOT] Kicked:', JSON.stringify(reason));
  });

  bot.on('error', (err) => {
    console.log('[BOT] Error:', err.message);
  });

  bot.on('end', () => {
    if (shuttingDown) {
      console.log('[BOT] Session ended cleanly.');
      process.exit(0);
    }
    const delayMs = getReconnectDelayMs();
    reconnectAttempts += 1;
    console.log(`[BOT] Disconnected. Reconnecting in ${Math.round(delayMs / 1000)}s...`);
    setTimeout(startBot, delayMs);
  });
}

// Anti-AFK jump every 60s
setInterval(() => {
  if (bot && bot.entity && !shuttingDown) {
    bot.setControlState('jump', true);
    setTimeout(() => bot && bot.setControlState('jump', false), 300);
  }
}, 60000);

// Clean shutdown at 5h 40m
setTimeout(() => {
  console.log('[BOT] 5h 40m reached. Closing bot...');
  shuttingDown = true;
  if (bot) bot.quit();
  setTimeout(() => process.exit(0), 5000);
}, SESSION_MS);

startBot();
