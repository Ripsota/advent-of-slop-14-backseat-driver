import './style.css';
import { sound } from './audio';
import { BackseatGame, type HudSnapshot } from './game';
import type { CommandType } from './types';
import { VoiceCommander } from './voice';

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Missing #app in index.html');

app.innerHTML = `
  <header class="top-hud">
    <div class="hud-row">
      <div class="hud-stats">
        <div class="stat-pill gifts" id="hud-gifts">🎁 Gifts: 0 / 12</div>
        <div class="stat-pill clock" id="hud-clock">⏰ 01:15</div>
        <div class="stat-pill speed" id="hud-speed">🦌 Pace: CRUISE</div>
      </div>
      <div class="hud-controls">
        <div class="shout-meter-wrap" title="Microphone shout level">
          <span>📢</span>
          <div class="shout-meter-track">
            <div class="shout-meter-fill" id="shout-fill"></div>
          </div>
        </div>
        <button type="button" class="pill-btn" id="mic-btn">🎙️ Mic: OFF</button>
        <button type="button" class="pill-btn" id="sound-btn">🔊 Sound: ON</button>
      </div>
    </div>

    <div class="lookout-strip" aria-live="polite">
      <div class="lookout-badge">
        <strong>🧝 Elf Lookout</strong>
        <span>Ahead of sleigh</span>
      </div>
      <div class="lookout-cards" id="lookout-cards">
        <div class="notice-card chimney">🔭 Scanning the Christmas Eve skyline…</div>
      </div>
    </div>
  </header>

  <section class="stage-wrap">
    <canvas id="game-canvas"></canvas>

    <div class="overlay" id="title-overlay">
      <div class="card">
        <span class="card-eyebrow">Christmas Eve Sleigh Dispatch</span>
        <h1>🎅 Backseat Driver</h1>
        <p>
          Rudolph &amp; the team are flying the sleigh — <strong>you’re Santa in the back</strong>,
          shouting orders through your megaphone to dodge hazards and drop <strong>12 gifts</strong> into chimneys before midnight!
        </p>

        <div class="tips-grid">
          <div class="tip-box">
            <strong>🗣️ Shout or Tap Orders</strong>
            Turn on the <b>Mic</b> and shout <i>“UP!”</i>, <i>“DOWN!”</i>, <i>“FASTER!”</i>, <i>“SLOW!”</i>, <i>“DROP!”</i> — or use the megaphone buttons &amp; arrow keys + Space!
          </div>
          <div class="tip-box">
            <strong>🧝 Read Elf Lookout First</strong>
            The top Elf Lookout warns you about trees, thunderclouds &amp; spires <b>before</b> they appear on screen so you can steer early!
          </div>
          <div class="tip-box">
            <strong>🎁 Hit the Chimneys</strong>
            Aim with the dotted drop arc below the sleigh and shout <i>“DROP!”</i> over glowing chimneys.
          </div>
          <div class="tip-box">
            <strong>⏰ Beat Midnight (75s)</strong>
            Use <i>FASTER!</i> on clear skies and <i>SLOW!</i> to line up tricky drops. Bonking obstacles costs 2s!
          </div>
        </div>

        <div class="card-actions">
          <button type="button" class="primary-btn" id="start-btn">🛷 Launch Sleigh!</button>
          <button type="button" class="secondary-btn" id="start-mic-btn">🎙️ Enable Mic &amp; Launch!</button>
        </div>
      </div>
    </div>

    <div class="overlay" id="end-overlay" hidden>
      <div class="card">
        <span class="card-eyebrow" id="end-eyebrow">Flight Report</span>
        <h1 id="end-title">🎄 Christmas Saved!</h1>
        <p id="end-subtitle"></p>
        <div class="result-stats" id="end-stats"></div>
        <div class="card-actions">
          <button type="button" class="primary-btn" id="retry-btn">🛷 Fly Another Route!</button>
        </div>
      </div>
    </div>
  </section>

  <footer class="command-deck">
    <div class="command-buttons">
      <button type="button" class="cmd-btn cmd-up" data-cmd="up">
        <span class="cmd-main">⬆️ UP! / CLIMB!</span>
        <span class="cmd-sub">W or ↑ · Shout “UP”</span>
      </button>
      <button type="button" class="cmd-btn cmd-down" data-cmd="down">
        <span class="cmd-main">⬇️ DOWN! / DIVE!</span>
        <span class="cmd-sub">S or ↓ · Shout “DOWN”</span>
      </button>
      <button type="button" class="cmd-btn cmd-drop" data-cmd="drop">
        <span class="cmd-main">🎁 DROP GIFT!</span>
        <span class="cmd-sub">Space · Shout “DROP”</span>
      </button>
      <button type="button" class="cmd-btn cmd-faster" data-cmd="faster">
        <span class="cmd-main">⚡ FASTER! / MUSH!</span>
        <span class="cmd-sub">D or → · Shout “FASTER”</span>
      </button>
      <button type="button" class="cmd-btn cmd-slower" data-cmd="slower">
        <span class="cmd-main">🛑 SLOW! / WHOA!</span>
        <span class="cmd-sub">A or ← · Shout “SLOW”</span>
      </button>
    </div>
    <div class="voice-status-bar">
      <span id="voice-status">Mic off (buttons &amp; keyboard active)</span>
      <span class="voice-transcript" id="reaction-status">Waiting for Santa’s orders!</span>
    </div>
  </footer>
`;

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
const hudGifts = document.querySelector<HTMLElement>('#hud-gifts')!;
const hudClock = document.querySelector<HTMLElement>('#hud-clock')!;
const hudSpeed = document.querySelector<HTMLElement>('#hud-speed')!;
const lookoutCards = document.querySelector<HTMLElement>('#lookout-cards')!;
const micBtn = document.querySelector<HTMLButtonElement>('#mic-btn')!;
const soundBtn = document.querySelector<HTMLButtonElement>('#sound-btn')!;
const shoutFill = document.querySelector<HTMLElement>('#shout-fill')!;
const voiceStatus = document.querySelector<HTMLElement>('#voice-status')!;
const reactionStatus = document.querySelector<HTMLElement>('#reaction-status')!;

const titleOverlay = document.querySelector<HTMLElement>('#title-overlay')!;
const endOverlay = document.querySelector<HTMLElement>('#end-overlay')!;
const endEyebrow = document.querySelector<HTMLElement>('#end-eyebrow')!;
const endTitle = document.querySelector<HTMLElement>('#end-title')!;
const endSubtitle = document.querySelector<HTMLElement>('#end-subtitle')!;
const endStats = document.querySelector<HTMLElement>('#end-stats')!;

const startBtn = document.querySelector<HTMLButtonElement>('#start-btn')!;
const startMicBtn = document.querySelector<HTMLButtonElement>('#start-mic-btn')!;
const retryBtn = document.querySelector<HTMLButtonElement>('#retry-btn')!;

const cmdButtons = new Map<CommandType, HTMLButtonElement>();
document.querySelectorAll<HTMLButtonElement>('.cmd-btn').forEach((btn) => {
  const cmd = btn.dataset.cmd as CommandType | undefined;
  if (cmd) cmdButtons.set(cmd, btn);
});

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function flashButton(cmd: CommandType): void {
  const btn = cmdButtons.get(cmd);
  if (!btn) return;
  btn.classList.add('pressed');
  setTimeout(() => btn.classList.remove('pressed'), 130);
}

function renderHud(snap: HudSnapshot): void {
  const { stats, phase, speedMode, upcomingNotices, lastReaction } = snap;
  hudGifts.textContent = `🎁 Gifts: ${stats.delivered} / ${stats.goal}`;
  hudClock.textContent = `⏰ ${formatTime(stats.timeRemaining)}`;
  hudClock.classList.toggle('urgent', phase === 'playing' && stats.timeRemaining <= 15);

  const speedLabel =
    speedMode === 'dash' ? 'TURBO DASH!' : speedMode === 'slow' ? 'STEADY' : 'CRUISE';
  hudSpeed.textContent = `🦌 Pace: ${speedLabel}`;
  reactionStatus.textContent = lastReaction;

  if (phase !== 'playing') {
    lookoutCards.innerHTML =
      '<div class="notice-card chimney">🔭 Elf Lookout will call out obstacles before they enter your screen!</div>';
  } else if (upcomingNotices.length === 0) {
    lookoutCards.innerHTML =
      '<div class="notice-card safe">✨ Clear winter sky ahead!</div>';
  } else {
    lookoutCards.innerHTML = upcomingNotices
      .map((n) => {
        if (n.type === 'chimney') {
          return `
            <div class="notice-card chimney">
              <span>${n.emoji} ${n.title}:</span>
              <span>${n.instruction}</span>
              <span class="notice-dist">${n.distanceMeters}m</span>
            </div>
          `;
        }
        const cls = n.needsLaneChange
          ? n.urgency === 'now'
            ? 'notice-card warn urgent-now'
            : 'notice-card warn'
          : 'notice-card safe';
        return `
          <div class="${cls}">
            <span>${n.emoji} ${n.title}:</span>
            <span>${n.instruction}</span>
            <span class="notice-dist">${n.distanceMeters}m</span>
          </div>
        `;
      })
      .join('');
  }

  titleOverlay.hidden = phase !== 'title';
  if (phase === 'won' || phase === 'lost') {
    endOverlay.hidden = false;
    const accuracy =
      stats.giftsDropped > 0
        ? Math.round((stats.delivered / stats.giftsDropped) * 100)
        : 0;
    const rating =
      phase === 'won'
        ? stats.obstaclesHit === 0
          ? 'Supreme Sleigh Commander'
          : stats.voiceCommands > 0
            ? 'Loud & Heroic Backseat Boss'
            : 'Master Chimney Sniper'
        : 'Backseat Navigator in Training';

    endEyebrow.textContent = phase === 'won' ? 'Mission Complete!' : 'Midnight Struck!';
    endTitle.textContent =
      phase === 'won' ? '🎄 Christmas Saved!' : '☀️ The Sun Is Rising!';
    endSubtitle.textContent =
      phase === 'won'
        ? `You shouted ${stats.commandsGiven} orders and delivered all ${stats.goal} gifts with ${stats.timeRemaining.toFixed(1)}s to spare! Reindeer Verdict: "${rating}"`
        : `You delivered ${stats.delivered} of ${stats.goal} presents before midnight. Rudolph says: "Less shouting at the clouds, more dropping gifts!"`;

    endStats.innerHTML = `
      <div class="result-stat"><strong>${stats.delivered}/${stats.goal}</strong><span>Gifts Delivered</span></div>
      <div class="result-stat"><strong>${accuracy}%</strong><span>Chimney Accuracy</span></div>
      <div class="result-stat"><strong>${stats.obstaclesHit}</strong><span>Hazards Bonked</span></div>
    `;
  } else {
    endOverlay.hidden = true;
  }
}

const game = new BackseatGame(canvas, renderHud);

const voice = new VoiceCommander({
  onCommand: (cmd, heardText) => {
    flashButton(cmd);
    game.issueCommand(cmd, true);
    voiceStatus.textContent = `🎙️ Heard "${heardText}" → ${cmd.toUpperCase()}!`;
  },
  onTranscript: (text) => {
    voiceStatus.textContent = `🎙️ Listening: "${text.slice(-38)}"`;
  },
  onVolume: (level) => {
    shoutFill.style.width = `${Math.round(level * 100)}%`;
  },
  onStatusChange: (active, statusText) => {
    micBtn.textContent = active ? '🎙️ Mic: LIVE' : '🎙️ Mic: OFF';
    micBtn.classList.toggle('mic-on', active);
    voiceStatus.textContent = statusText;
  },
});

if (!voice.isSupported()) {
  micBtn.title = 'Web Speech API not supported in this browser';
  startMicBtn.hidden = true;
}

cmdButtons.forEach((btn, cmd) => {
  btn.addEventListener('click', () => {
    flashButton(cmd);
    game.issueCommand(cmd, false);
  });
});

micBtn.addEventListener('click', () => {
  void voice.toggle();
});

soundBtn.addEventListener('click', () => {
  const muted = sound.toggleMute();
  soundBtn.textContent = muted ? '🔇 Sound: OFF' : '🔊 Sound: ON';
});

startBtn.addEventListener('click', () => {
  game.startGame();
});

startMicBtn.addEventListener('click', async () => {
  await voice.start();
  game.startGame();
});

retryBtn.addEventListener('click', () => {
  game.startGame();
});

window.addEventListener('keydown', (event) => {
  if (event.repeat && event.code === 'Space') return;
  const key = event.key.toLowerCase();
  let cmd: CommandType | null = null;
  if (key === 'arrowup' || key === 'w') cmd = 'up';
  else if (key === 'arrowdown' || key === 's') cmd = 'down';
  else if (key === 'arrowright' || key === 'd') cmd = 'faster';
  else if (key === 'arrowleft' || key === 'a') cmd = 'slower';
  else if (event.code === 'Space' || key === 'enter') {
    if (game.getPhase() === 'title' && key === 'enter') {
      game.startGame();
      return;
    }
    cmd = 'drop';
  }

  if (cmd) {
    event.preventDefault();
    flashButton(cmd);
    game.issueCommand(cmd, false);
  }
});

window.addEventListener('resize', () => {
  game.resize();
});

game.startLoop();
