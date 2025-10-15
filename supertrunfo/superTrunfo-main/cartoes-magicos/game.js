// Consolidated game.js (frontend) — client logic for Cartões Mágicos
document.addEventListener('DOMContentLoaded', ()=>{
  // Troca o número do deck pelo nome selecionado
  function updateDeckNames() {
    const playerDeckName = window.selectedDeckName || 'Deck Principal';
    const opponentDeckName = window.opponentDeckName || 'Deck Secundário';
    document.querySelector('.player-bottom .deck-count').textContent = playerDeckName;
    document.querySelector('.player-top .deck-count').textContent = opponentDeckName;
  }
  // Define deck do oponente diferente do jogador
  if(!window.opponentDeckName || window.opponentDeckName === window.selectedDeckName) {
    // Sugestão: pega um nome diferente do cards_data.json
    (async function setOpponentDeck(){
      const data = await loadLocalCardsData();
      if(data) {
        const keys = Object.keys(data);
        let oppKey = keys.find(k => (data[k].name || k) !== window.selectedDeckName);
        window.opponentDeckName = oppKey ? (data[oppKey].name || oppKey) : 'Deck Secundário';
        updateDeckNames();
      }
    })();
  } else {
    updateDeckNames();
  }
  const opponentHand = document.querySelector('.player-top .player-hand');
  // Botão Alternar Decks: alterna visibilidade dos painéis de deck dos jogadores
  const btnToggleDecks = document.getElementById('btn-toggle-decks');
  btnToggleDecks && btnToggleDecks.addEventListener('click', () => {
    window.location.href = 'cards.html';
  });
  const drawBtns = document.querySelectorAll('.draw-btn');
  const playerHand = document.querySelector('.player-bottom .player-hand');
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const chatMessages = document.getElementById('chat-messages');
  const turnIndicator = document.getElementById('turn-indicator');

  function createCard(title, img, stats){
    const card = document.createElement('div');
    card.className = 'elemento__cartao floating';
    card.style.width = '120px';
    card.style.height = '180px';
    card.style.margin = '0 4px';
    card.style.padding = '0';
    card.style.position = 'relative';
    // Imagem de fundo
    if(img){
      const im = document.createElement('img');
      im.src = img; im.alt = title; im.className = 'elemento__foto__cobertura';
      im.style.width = '100%';
      im.style.height = '100%';
      im.style.objectFit = 'cover';
      im.style.position = 'absolute';
      im.style.top = '0';
      im.style.left = '0';
      card.appendChild(im);
    }
    // Nome
    const nameEl = document.createElement('div');
    nameEl.className = 'elemento__titulo';
    nameEl.textContent = title || 'Carta';
    nameEl.style.position = 'absolute';
    nameEl.style.bottom = '8px';
    nameEl.style.left = '0';
    nameEl.style.width = '100%';
    nameEl.style.textAlign = 'center';
    nameEl.style.fontWeight = 'bold';
    nameEl.style.fontSize = '1em';
    nameEl.style.color = '#fff';
    nameEl.style.textShadow = '0 1px 4px #000';
    card.appendChild(nameEl);
    // Atributos
    if(stats){
      const statsEl = document.createElement('div');
      statsEl.className = 'elemento__stats';
      statsEl.style.position = 'absolute';
      statsEl.style.top = '8px';
      statsEl.style.left = '0';
      statsEl.style.width = '100%';
      statsEl.style.textAlign = 'left';
      statsEl.style.fontSize = '0.95em';
      statsEl.style.color = '#aee2ff';
      statsEl.style.textShadow = '0 1px 4px #000';
      // Função para criar barra
      function statBar(label, value, max=100) {
        const pct = Math.max(0, Math.min(1, value/max));
        return `<div style='margin-bottom:4px;'>
          <div style='font-size:0.97em;'>${label}</div>
          <div style='background:#222; border-radius:6px; height:10px; width:90%;'>
            <div style='height:10px; border-radius:6px; background:linear-gradient(90deg,#7fd7ff,#4fa3e3); width:${pct*100}%;'></div>
          </div>
        </div>`;
      }
      statsEl.innerHTML = statBar('Força', stats.forca) + statBar('Agilidade', stats.agilidade) + statBar('Magia', stats.magia);
      card.appendChild(statsEl);
    }
    setTimeout(()=>card.classList.remove('floating'),300);
    return card;
  }

  // try to connect to socket.io if available
  let socket = null;
  try{ if(window.io) socket = io(); }catch(e){ socket = null; }

  function appendChat(who, text){
    const item = document.createElement('div'); item.className='chat-item';
    const whoEl = document.createElement('div'); whoEl.className='chat-who'; whoEl.textContent = who;
    const txt = document.createElement('div'); txt.className='chat-text'; txt.textContent = text;
    item.appendChild(whoEl); item.appendChild(txt);
    chatMessages && chatMessages.appendChild(item);
    if(chatMessages) chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  if(socket){
    socket.on('connect', ()=> console.log('socket connected', socket.id));
    socket.on('state', s => { if(s.turnOwner && turnIndicator) turnIndicator.textContent = 'Turno: ' + s.turnOwner; });
    socket.on('chat:message', m => appendChat(m.who || 'Player', m.text || m));
    socket.on('draw:card', d => { if(d.player === 'player'){ const c = createCard(d.card.title, d.card.img); playerHand.appendChild(c); } });
    socket.on('turn:update', t => { if(turnIndicator) turnIndicator.textContent = 'Turno: ' + t.turnOwner; });
  }

  // interactions
  // Carregar dados das cartas para uso local
  let localCardsData = null;
  async function loadLocalCardsData() {
    if(localCardsData) return localCardsData;
    try {
      const res = await fetch('cards_data.json');
      localCardsData = await res.json();
    } catch(e) {
      localCardsData = null;
    }
    return localCardsData;
  }

  drawBtns.forEach(btn => btn.addEventListener('click', async ()=>{
    const player = btn.dataset.player;
    if(socket) {
      socket.emit('draw:request', player);
    } else if(player === 'player') {
      // Limite de 5 cartas na mão
      if(playerHand && playerHand.children.length >= 5) {
        showToast('Limite de 5 cartas atingido!');
        return;
      }
      // Pega uma carta aleatória do cards_data.json
      const data = await loadLocalCardsData();
      if(data && Object.keys(data).length > 0) {
        const keys = Object.keys(data);
        const randKey = keys[Math.floor(Math.random()*keys.length)];
        const cardInfo = data[randKey];
        const title = cardInfo.name || randKey;
        const img = cardInfo['3d'] || cardInfo.img || null;
        const stats = cardInfo.stats || null;
        playerHand.appendChild(createCard(title, img, stats));

         // Oponente compra carta automaticamente de deck diferente
         if(opponentHand && opponentHand.children.length < 5) {
           // Filtra cartas que não sejam do deck do jogador
           let oppKeys = keys.filter(k => (data[k].name || k) !== window.selectedDeckName);
           if(oppKeys.length === 0) oppKeys = keys;
           let oppKey = oppKeys[Math.floor(Math.random()*oppKeys.length)];
           const oppInfo = data[oppKey];
           const oppTitle = oppInfo.name || oppKey;
           const oppImg = oppInfo['3d'] || oppInfo.img || null;
           const oppStats = oppInfo.stats || null;
           opponentHand.appendChild(createCard(oppTitle, oppImg, oppStats));
         }
      } else {
        playerHand.appendChild(createCard('Carta (dados não encontrados)'));
      }
    }
  }));

  document.querySelectorAll('.deck-toggle').forEach(t => t.addEventListener('click', ()=>{
    const expanded = t.getAttribute('aria-expanded') === 'true'; t.setAttribute('aria-expanded', String(!expanded));
    const panel = t.nextElementSibling; if(panel) panel.setAttribute('aria-hidden', String(expanded));
  }));

  chatForm && chatForm.addEventListener('submit', e => { e.preventDefault(); const txt = chatInput.value.trim(); if(!txt) return; if(socket){ socket.emit('chat:send', txt); chatInput.value=''; } else { appendChat('Você (local)', txt); chatInput.value=''; } });

  function showToast(text, timeout = 2600){
    let toast = document.querySelector('.game-toast');
    if(!toast){ toast = document.createElement('div'); toast.className = 'game-toast'; Object.assign(toast.style,{position:'fixed',right:'18px',bottom:'18px',padding:'10px 14px',background:'#071018',color:'#cfeefb',borderRadius:'8px',zIndex:9999,transition:'opacity 220ms'}); document.body.appendChild(toast); }
    toast.textContent = text; toast.style.opacity = '1'; clearTimeout(toast._tm); toast._tm = setTimeout(()=> toast.style.opacity = '0', timeout);
  }

  // handle ?card= parameter — load artwork info from frontend/cards_data.json when available
  (async function handleCardParam(){
    try{
      const params = new URLSearchParams(window.location.search);
      const cardParam = params.get('card');
      if(!cardParam) return;
      let data = null;
      try{ const res = await fetch('cards_data.json'); data = await res.json(); }catch(e){ data = null; }
      const info = data && data[cardParam] ? data[cardParam] : null;
      const title = (info && info.name) ? info.name : cardParam;
  // Atualiza nome do deck
  window.selectedDeckName = title;
  if(typeof updateDeckNames === 'function') updateDeckNames();
  showToast('Carta importada: ' + title);
    }catch(e){ /* ignore */ }
  })();

  // keyboard shortcut T to end-turn
  document.addEventListener('keydown', e => {
    if(e.key.toLowerCase() === 't'){
      if(socket) socket.emit('turn:end');
      else if(turnIndicator){ const cur = turnIndicator.textContent.replace('Turno: ','') || 'player'; const next = cur === 'player' ? 'opponent' : 'player'; turnIndicator.textContent = 'Turno: ' + next; }
    }
  });
});
