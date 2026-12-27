import './welcome.css';

const screen = document.getElementById('welcome-screen');
const enterButton = document.getElementById('welcome-enter');
const errorMessage = document.getElementById('welcome-error');

screen.style.backgroundImage = `url("${import.meta.env.BASE_URL}assets/ui/welcome-background.jpg")`;

enterButton.addEventListener('click', async () => {
  if (enterButton.disabled) return;

  enterButton.disabled = true;
  errorMessage.hidden = true;
  document.body.classList.add('game-active');
  screen.hidden = true;

  try {
    // Игра и её интерфейсы создаются только после явного входа.
    await import('./main.js');
    await import('./health-hud.js');
    await import('./menu.js');
  } catch (error) {
    console.error('Не удалось запустить Stoicism:', error);
    document.body.classList.remove('game-active');
    screen.hidden = false;
    errorMessage.hidden = false;
    enterButton.disabled = false;
  }
});
