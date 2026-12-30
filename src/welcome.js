import './welcome.css';

const screen = document.getElementById('welcome-screen');
const enterButton = document.getElementById('welcome-enter');
const errorMessage = document.getElementById('welcome-error');
const versionLabel = document.getElementById('welcome-version');
const buildTime = import.meta.env.VITE_VERSION_TIME;
if (versionLabel && buildTime) {
  const date = new Date(buildTime);
  if (!Number.isNaN(date.getTime())) {
    versionLabel.textContent = `Версия от ${date.toLocaleTimeString('ru-RU', {hour:'2-digit', minute:'2-digit', hour12:false})}`;
  }
}
const nicknamePanel = document.getElementById('nickname-panel');
const nicknameInput = document.getElementById('nickname-input');
const nicknameSubmit = document.getElementById('nickname-submit');
const API_URL = 'https://ynknghqlaiawksuekgtx.supabase.co/functions/v1/stoicism-api';

screen.style.backgroundImage = `url("${import.meta.env.BASE_URL}assets/ui/welcome-background.jpg")`;

let authSession = null;
let busy = false;

async function api(action, payload = {}) {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, session: authSession, ...payload })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Ошибка соединения с сервером.');
  return result;
}

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
}

async function startGame(profile, save) {
  let startupPhase = 'загрузка состояния персонажа с сервера';
  enterButton.disabled = true;
  nicknameSubmit.disabled = true;
  try {
    const telegram = window.Telegram?.WebApp;
    telegram?.ready();
    telegram?.expand();
    const characterResult = await api('character_load');
    window.StoicismSession = { apiUrl: API_URL, session: authSession, profile, save, character: characterResult.character, characterUpdatedAt: characterResult.character?.updated_at || null, api };
    document.body.classList.add('ui-booting');
    screen.hidden = true;
    document.body.classList.add('game-active');
    startupPhase = 'загрузка игрового движка';
    await import('./main.js');
    startupPhase = 'загрузка интерфейса здоровья';
    await import('./health-hud.js');
    startupPhase = 'восстановление состояния персонажа';
    window.StoicismHealth?.loadPersistedState(window.StoicismSession.character);
    window.StoicismCharacterSave?.();
    startupPhase = 'загрузка меню';
    await import('./menu.js');
  } catch (error) {
    console.error('Не удалось запустить Stoicism:', error);
    document.body.classList.remove('game-active', 'ui-booting');
    screen.hidden = false;
    const reason = String(error?.message || error || 'неизвестная ошибка').slice(0, 240);
    window.StoicismLastStartupError = { phase: startupPhase, message: reason, at: new Date().toISOString() };
    console.error('Этап запуска Stoicism:', window.StoicismLastStartupError);
    showError(`Сбой: ${startupPhase}. Причина: ${reason}`);
    enterButton.disabled = false;
    nicknameSubmit.disabled = false;
  }
}

enterButton.addEventListener('click', async () => {
  if (busy) return;
  busy = true;
  enterButton.disabled = true;
  errorMessage.hidden = true;

  const telegram = window.Telegram?.WebApp;
  const initData = telegram?.initData;
  if (!initData) {
    showError('Открой игру через меню своего Telegram-бота. В обычном браузере вход недоступен.');
    enterButton.disabled = false;
    busy = false;
    return;
  }

  try {
    telegram.ready();
    telegram.expand();
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'auth', initData })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Не удалось подтвердить Telegram.');
    authSession = result.session;

    if (!result.profile?.username) {
      enterButton.hidden = true;
      nicknamePanel.hidden = false;
      nicknameInput.focus();
      busy = false;
      return;
    }

    const loaded = await api('load');
    busy = false;
    await startGame(result.profile, loaded.save);
  } catch (error) {
    console.error('Ошибка авторизации Stoicism:', error);
    showError(error.message || 'Не удалось войти через Telegram.');
    enterButton.disabled = false;
    busy = false;
  }
});

nicknameSubmit.addEventListener('click', async () => {
  if (busy) return;
  const username = nicknameInput.value.trim();
  if (!/^[A-Za-z]{3,14}$/.test(username)) {
    showError('Ник должен содержать 3–14 английских букв без цифр.');
    return;
  }
  busy = true;
  nicknameSubmit.disabled = true;
  errorMessage.hidden = true;
  try {
    const created = await api('set_username', { username });
    const loaded = await api('load');
    busy = false;
    await startGame(created.profile, loaded.save);
  } catch (error) {
    showError(error.message || 'Не удалось сохранить ник.');
    nicknameSubmit.disabled = false;
    busy = false;
  }
});

nicknameInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') nicknameSubmit.click();
});
