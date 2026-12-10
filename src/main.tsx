import { registerAppWorker } from './services/appInstall';
import { initTelegramMiniApp, isTelegramMiniApp } from './services/telegramMiniApp';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Снимаем «заглушку» сразу после того, как React отрисовал приложение:
// в index.html лежит статическая SEO-разметка (её видит Яндекс и медленный
// Googlebot), но пока приложение не готово, она скрыта классом
// fr-shell-pending на <html>. Без этого гость успевал увидеть её на долю
// секунды — «мелькнула какая-то заглушка».
initTelegramMiniApp();
if (!isTelegramMiniApp()) {
  registerAppWorker();
}

const rootEl = document.getElementById('root')!;
createRoot(rootEl).render(<App />);

requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    document.documentElement.classList.add('fr-app-mounted');
    document.documentElement.classList.remove('fr-shell-pending');
  });
});
