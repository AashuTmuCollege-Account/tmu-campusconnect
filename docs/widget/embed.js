/**
 * TMU CampusConnect — Static Demo Embed Script
 * Renders the floating Graduation Cap FAB and interactive TMU Amber chat window.
 */
(function () {
  const scriptEl = document.currentScript || {};
  const scriptSrc = scriptEl.src || '';
  let widgetUrl = './widget/index.html';
  if (scriptSrc) {
    widgetUrl = scriptSrc.replace(/embed\.js(?:\?.*)?$/, 'index.html');
  }

  const style = document.createElement('style');
  style.textContent = `
    #uni-chat-fab {
      position: fixed; bottom: 24px; right: 24px; z-index: 99999;
      width: 60px; height: 60px; border-radius: 50%;
      background: linear-gradient(135deg, #FFB106, #e69500);
      border: none; cursor: pointer; box-shadow: 0 4px 24px rgba(255,177,6,0.5);
      font-size: 28px; display: flex; align-items: center; justify-content: center;
      transition: all 0.3s; animation: fabPulse 2s ease-in-out infinite;
    }
    #uni-chat-fab:hover { transform: scale(1.1); box-shadow: 0 6px 32px rgba(255,177,6,0.7); }
    @keyframes fabPulse {
      0%, 100% { box-shadow: 0 4px 24px rgba(255,177,6,0.5); }
      50%       { box-shadow: 0 4px 32px rgba(255,177,6,0.8); }
    }
    #uni-chat-frame-wrap {
      position: fixed; bottom: 100px; right: 24px; z-index: 99998;
      width: 380px; height: 560px;
      border-radius: 16px; overflow: hidden;
      box-shadow: 0 20px 60px rgba(0,0,0,0.45);
      transform: scale(0.8) translateY(20px);
      opacity: 0; pointer-events: none;
      transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    #uni-chat-frame-wrap.open {
      transform: scale(1) translateY(0);
      opacity: 1; pointer-events: all;
    }
    #uni-chat-iframe {
      width: 100%; height: 100%; border: none;
    }
    @media (max-width: 480px) {
      #uni-chat-frame-wrap { width: calc(100vw - 20px); right: 10px; bottom: 90px; }
    }
  `;
  document.head.appendChild(style);

  const fab = document.createElement('button');
  fab.id = 'uni-chat-fab';
  fab.title = 'TMU CampusConnect AI Assistant';
  fab.innerHTML = '🎓';
  document.body.appendChild(fab);

  const wrap = document.createElement('div');
  wrap.id = 'uni-chat-frame-wrap';
  const iframe = document.createElement('iframe');
  iframe.id = 'uni-chat-iframe';
  iframe.src = widgetUrl;
  iframe.title = 'TMU CampusConnect AI Assistant';
  wrap.appendChild(iframe);
  document.body.appendChild(wrap);

  let isOpen = false;
  fab.addEventListener('click', () => {
    isOpen = !isOpen;
    wrap.classList.toggle('open', isOpen);
    fab.innerHTML = isOpen ? '✕' : '🎓';
  });
})();
