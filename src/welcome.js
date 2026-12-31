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
const characterCreator = document.getElementById('character-creator');
const characterCreateSubmit = document.getElementById('character-create-submit');
const characterFields = {
  gender: document.getElementById('character-gender'),
  skinTone: document.getElementById('character-skin'),
  hairStyle: document.getElementById('character-hair'),
  hairColor: document.getElementById('character-hair-color'),
  facialHair: document.getElementById('character-facial-hair'),
  facialHairColor: document.getElementById('character-beard-color')
};
const facialHairField = document.getElementById('facial-hair-field');
const beardColorField = document.getElementById('beard-color-field');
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

let pendingStart = null;

function updateFacialHairVisibility() {
  const female = characterFields.gender.value === 'female';
  facialHairField.hidden = female;
  beardColorField.hidden = female;
  if (female) characterFields.facialHair.value = 'none';
  else if (characterFields.facialHair.value === 'none') characterFields.facialHair.value = 'short_beard';
}
characterFields.gender.addEventListener('change', updateFacialHairVisibility);

function showCharacterCreator(profile, save, characterResult) {
  pendingStart = { profile, save };
  enterButton.hidden = true;
  nicknamePanel.hidden = true;
  characterCreator.hidden = false;
  characterCreateSubmit.disabled = false;
  const saved = characterResult.character?.appearance || {};
  characterFields.gender.value = saved.gender || 'male';
  characterFields.skinTone.value = saved.skinTone || 'olive';
  characterFields.hairStyle.value = saved.hairStyle || 'short_01';
  characterFields.hairColor.value = saved.hairColor || 'dark_brown';
  characterFields.facialHair.value = saved.facialHair || 'short_beard';
  characterFields.facialHairColor.value = saved.facialHairColor || 'dark_brown';
  updateFacialHairVisibility();
}

async function launchGame(profile, save, characterResult) {
  let startupPhase = 'запуск игрового движка';
  enterButton.disabled = true;
  nicknameSubmit.disabled = true;
  characterCreateSubmit.disabled = true;
  try {
    const telegram = window.Telegram?.WebApp;
    telegram?.ready();
    telegram?.expand();
    window.StoicismSession = { apiUrl: API_URL, session: authSession, profile, save, character: characterResult.character, characterUpdatedAt: characterResult.character?.updated_at || null, api };
    document.body.classList.add('ui-booting');
    screen.hidden = true;
    document.body.classList.add('game-active');
    startupPhase = 'загрузка игрового движка';
    await import('./main.js');
    startupPhase = 'загрузка интерфейса здоровья';
    await import('./health-hud.js');
    window.StoicismHealth?.loadPersistedState(window.StoicismSession.character);
    window.StoicismCharacterSave?.();
    startupPhase = 'загрузка меню';
    await import('./menu.js');
  } catch (error) {
    console.error('Не удалось запустить Stoicism:', error);
    document.body.classList.remove('game-active', 'ui-booting');
    screen.hidden = false;
    characterCreator.hidden = false;
    const reason = String(error?.message || error || 'неизвестная ошибка').slice(0, 240);
    window.StoicismLastStartupError = { phase: startupPhase, message: reason, at: new Date().toISOString() };
    console.error('Этап запуска Stoicism:', window.StoicismLastStartupError);
    showError(`Сбой: ${startupPhase}. Причина: ${reason}`);
    enterButton.disabled = false;
    nicknameSubmit.disabled = false;
    characterCreateSubmit.disabled = false;
  }
}

async function startGame(profile, save) {
  const startupPhase = 'загрузка состояния персонажа с сервера';
  enterButton.disabled = true;
  nicknameSubmit.disabled = true;
  try {
    const telegram = window.Telegram?.WebApp;
    telegram?.ready();
    telegram?.expand();
    const characterResult = await api('character_load');
    if (!characterResult.character?.appearance) {
      showCharacterCreator(profile, save, characterResult);
      return;
    }
    await launchGame(profile, save, characterResult);
  } catch (error) {
    console.error('Не удалось подготовить персонажа:', error);
    const reason = String(error?.message || error || 'неизвестная ошибка').slice(0, 240);
    window.StoicismLastStartupError = { phase: startupPhase, message: reason, at: new Date().toISOString() };
    showError(`Сбой: ${startupPhase}. Причина: ${reason}`);
    enterButton.disabled = false;
    nicknameSubmit.disabled = false;
  }
}

characterCreateSubmit.addEventListener('click', async () => {
  if (busy || !pendingStart) return;
  busy = true;
  characterCreateSubmit.disabled = true;
  errorMessage.hidden = true;
  try {
    const gender = characterFields.gender.value;
    const appearance = {
      gender, race: 'human',
      skinTone: characterFields.skinTone.value,
      hairStyle: characterFields.hairStyle.value,
      hairColor: characterFields.hairColor.value,
      facialHair: gender === 'male' ? characterFields.facialHair.value : 'none',
      facialHairColor: characterFields.facialHairColor.value
    };
    await api('appearance_save', { appearance });
    const characterResult = await api('character_load');
    const { profile, save } = pendingStart;
    pendingStart = null;
    busy = false;
    await launchGame(profile, save, characterResult);
  } catch (error) {
    showError(error.message || 'Не удалось сохранить внешность.');
    characterCreateSubmit.disabled = false;
    busy = false;
  }
});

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
