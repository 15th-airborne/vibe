(() => {
  const STORAGE_KEY = 'vibe_blackjack_v1';
  const INITIAL_BALANCE = 10000;
  const NUM_DECKS = 6;
  const RESHUFFLE_THRESHOLD = 52;

  const SUITS = [
    { symbol: '♠', red: false },
    { symbol: '♥', red: true },
    { symbol: '♦', red: true },
    { symbol: '♣', red: false },
  ];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  const state = {
    phase: 'BETTING', // BETTING | INSURANCE | PLAYER_TURN | DEALER_TURN | SETTLED
    balance: INITIAL_BALANCE,
    currentBet: 0,
    lastBet: 100,
    insuranceBet: 0,
    shoe: [],
    dealerCards: [],
    hideDealerHole: true,
    hands: [], // { cards: [], bet: number, isSplit: boolean, doubled: boolean, stood: boolean, resultText: '', outcome: '' }
    activeHandIdx: 0,
    isBusy: false,
    muted: false,
    stats: {
      games: 0,
      wins: 0,
      blackjacks: 0,
      peakBalance: INITIAL_BALANCE,
    },
  };

  // DOM
  const $ = (id) => document.getElementById(id);
  const el = {
    shoeInfo: $('shoeInfo'),
    soundBtn: $('soundBtn'),
    rulesBtn: $('rulesBtn'),
    balanceDisplay: $('balanceDisplay'),
    betDisplay: $('betDisplay'),
    dealerScore: $('dealerScore'),
    dealerCards: $('dealerCards'),
    banner: $('banner'),
    bannerText: $('bannerText'),
    playerHands: $('playerHands'),
    bettingControls: $('bettingControls'),
    insuranceControls: $('insuranceControls'),
    playControls: $('playControls'),
    settledControls: $('settledControls'),
    clearBetBtn: $('clearBetBtn'),
    rebetBtn: $('rebetBtn'),
    allInBtn: $('allInBtn'),
    dealBtn: $('dealBtn'),
    noInsuranceBtn: $('noInsuranceBtn'),
    buyInsuranceBtn: $('buyInsuranceBtn'),
    hitBtn: $('hitBtn'),
    standBtn: $('standBtn'),
    doubleBtn: $('doubleBtn'),
    splitBtn: $('splitBtn'),
    rescueBtn: $('rescueBtn'),
    changeBetBtn: $('changeBetBtn'),
    nextRoundBtn: $('nextRoundBtn'),
    rulesModal: $('rulesModal'),
    closeModalBtn: $('closeModalBtn'),
    resetStatsBtn: $('resetStatsBtn'),
    statGames: $('statGames'),
    statWinRate: $('statWinRate'),
    statBJ: $('statBJ'),
    statPeak: $('statPeak'),
  };

  // Web Audio Sound Synthesizer
  let audioCtx = null;
  function getAudio() {
    if (state.muted) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration = 0.08, type = 'sine', gainVal = 0.08, delay = 0) {
    const ctx = getAudio();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  const sfx = {
    chip: () => playTone(1150, 0.05, 'triangle', 0.07),
    deal: () => playTone(320, 0.06, 'sine', 0.06),
    win: () => {
      playTone(523.25, 0.1, 'triangle', 0.08, 0);
      playTone(659.25, 0.12, 'triangle', 0.08, 0.08);
      playTone(783.99, 0.18, 'triangle', 0.09, 0.16);
    },
    bj: () => {
      playTone(523.25, 0.1, 'triangle', 0.09, 0);
      playTone(659.25, 0.1, 'triangle', 0.09, 0.07);
      playTone(783.99, 0.12, 'triangle', 0.09, 0.14);
      playTone(1046.5, 0.28, 'triangle', 0.1, 0.22);
    },
    lose: () => {
      playTone(220, 0.14, 'sawtooth', 0.05, 0);
      playTone(174.61, 0.2, 'sawtooth', 0.05, 0.11);
    },
  };

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function formatMoney(n) {
    return `${Math.round(n).toLocaleString('zh-CN')} 元`;
  }

  // Persistence
  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (typeof data.balance === 'number' && data.balance >= 0) {
        state.balance = Math.round(data.balance);
      }
      if (typeof data.lastBet === 'number' && data.lastBet > 0) {
        state.lastBet = Math.round(data.lastBet);
      }
      if (typeof data.muted === 'boolean') {
        state.muted = data.muted;
      }
      if (data.stats && typeof data.stats === 'object') {
        state.stats = {
          games: Number(data.stats.games) || 0,
          wins: Number(data.stats.wins) || 0,
          blackjacks: Number(data.stats.blackjacks) || 0,
          peakBalance: Number(data.stats.peakBalance) || INITIAL_BALANCE,
        };
      }
    } catch (_) {}
  }

  function saveState() {
    try {
      if (state.balance > state.stats.peakBalance) {
        state.stats.peakBalance = state.balance;
      }
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          balance: state.balance,
          lastBet: state.lastBet,
          muted: state.muted,
          stats: state.stats,
        })
      );
    } catch (_) {}
  }

  // Shoe & Cards
  function buildShoe() {
    const deck = [];
    for (let d = 0; d < NUM_DECKS; d++) {
      for (const suit of SUITS) {
        for (const rank of RANKS) {
          deck.push({ rank, suit: suit.symbol, red: suit.red });
        }
      }
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    state.shoe = deck;
  }

  function drawCard() {
    if (state.shoe.length === 0) buildShoe();
    return state.shoe.pop();
  }

  function cardPoint(card) {
    if (card.rank === 'A') return 11;
    if (['K', 'Q', 'J', '10'].includes(card.rank)) return 10;
    return Number(card.rank);
  }

  function evaluateHand(cards) {
    let total = 0;
    let aces = 0;
    for (const c of cards) {
      if (c.rank === 'A') {
        aces++;
        total += 11;
      } else {
        total += cardPoint(c);
      }
    }
    while (total > 21 && aces > 0) {
      total -= 10;
      aces--;
    }
    return {
      total,
      soft: aces > 0,
      isBlackjack: cards.length === 2 && total === 21,
      isBust: total > 21,
    };
  }

  function renderCardEl(card, hidden = false) {
    const div = document.createElement('div');
    if (hidden) {
      div.className = 'card back';
      return div;
    }
    div.className = `card${card.red ? ' red' : ''}`;
    div.innerHTML = `
      <div class="card-corner top">
        <span class="card-rank">${card.rank}</span>
        <span class="card-suit-sm">${card.suit}</span>
      </div>
      <div class="card-center">${card.suit}</div>
      <div class="card-corner bottom">
        <span class="card-rank">${card.rank}</span>
        <span class="card-suit-sm">${card.suit}</span>
      </div>
    `;
    return div;
  }

  // UI Rendering
  function setBanner(text, tone = '') {
    el.bannerText.textContent = text;
    el.banner.className = `center-banner${tone ? ' ' + tone : ''}`;
  }

  function render() {
    el.shoeInfo.textContent = `牌靴剩余: ${state.shoe.length} 张`;
    el.soundBtn.innerHTML = state.muted
      ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>';
    el.balanceDisplay.textContent = formatMoney(state.balance);

    const totalHandBet = state.hands.reduce((acc, h) => acc + h.bet, 0);
    const shownBet = state.phase === 'BETTING' ? state.currentBet : totalHandBet + state.insuranceBet;
    el.betDisplay.textContent = formatMoney(shownBet);

    // Dealer
    el.dealerCards.innerHTML = '';
    if (state.dealerCards.length === 0) {
      el.dealerCards.innerHTML = '<div class="empty-slot">等待发牌</div>';
      el.dealerScore.textContent = '-';
      el.dealerScore.className = 'score-badge';
    } else {
      state.dealerCards.forEach((c, idx) => {
        const hidden = idx === 1 && state.hideDealerHole;
        el.dealerCards.appendChild(renderCardEl(c, hidden));
      });
      if (state.hideDealerHole) {
        const firstVal = cardPoint(state.dealerCards[0]);
        el.dealerScore.textContent = `${firstVal} + ?`;
        el.dealerScore.className = 'score-badge';
      } else {
        const evalD = evaluateHand(state.dealerCards);
        el.dealerScore.textContent = evalD.isBlackjack
          ? 'BJ 21'
          : evalD.isBust
          ? `爆牌 ${evalD.total}`
          : `${evalD.total}${evalD.soft ? ' (软)' : ''}`;
        el.dealerScore.className = 'score-badge';
      }
    }

    // Player Hands
    el.playerHands.innerHTML = '';
    if (state.hands.length === 0) {
      el.playerHands.innerHTML = `
        <div class="hand-box active">
          <div class="zone-header">
            <span class="zone-title">闲家 Player</span>
            <span class="score-badge">-</span>
          </div>
          <div class="cards-row">
            <div class="empty-slot">${state.currentBet > 0 ? `已下注 ${formatMoney(state.currentBet)}，点击发牌` : '选择下方筹码下注'}</div>
          </div>
        </div>
      `;
    } else {
      state.hands.forEach((hand, idx) => {
        const box = document.createElement('div');
        const isActive = state.phase === 'PLAYER_TURN' && idx === state.activeHandIdx;
        box.className = `hand-box${isActive ? ' active' : ''}`;

        const ev = evaluateHand(hand.cards);
        const label = state.hands.length > 1 ? `第 ${idx + 1} 手` : '闲家 Player';
        let scoreLabel = `${ev.total}${ev.soft && !ev.isBlackjack ? ' (软)' : ''}`;
        if (!hand.isSplit && ev.isBlackjack) scoreLabel = 'BJ 21';
        if (ev.isBust) scoreLabel = `爆牌 ${ev.total}`;

        let badgeTone = '';
        if (hand.outcome === 'win' || hand.outcome === 'bj') badgeTone = ' win';
        else if (hand.outcome === 'lose') badgeTone = ' lose';
        else if (hand.outcome === 'push') badgeTone = ' push';

        const header = document.createElement('div');
        header.className = 'zone-header';
        header.innerHTML = `
          <div>
            <span class="zone-title">${label}</span>
            <span class="hand-bet-tag">${formatMoney(hand.bet)}</span>
          </div>
          <span class="score-badge${badgeTone}">${scoreLabel}</span>
        `;
        box.appendChild(header);

        const row = document.createElement('div');
        row.className = 'cards-row';
        hand.cards.forEach((c) => row.appendChild(renderCardEl(c, false)));
        box.appendChild(row);

        if (hand.resultText) {
          const res = document.createElement('div');
          res.className = 'hand-result-tag';
          res.style.color =
            hand.outcome === 'win' || hand.outcome === 'bj'
              ? '#86efac'
              : hand.outcome === 'lose'
              ? '#fca5a5'
              : '#fde047';
          res.textContent = hand.resultText;
          box.appendChild(res);
        }
        el.playerHands.appendChild(box);
      });
    }

    // Controls visibility
    el.bettingControls.classList.toggle('hidden', state.phase !== 'BETTING');
    el.insuranceControls.classList.toggle('hidden', state.phase !== 'INSURANCE');
    el.playControls.classList.toggle('hidden', state.phase !== 'PLAYER_TURN');
    el.settledControls.classList.toggle('hidden', state.phase !== 'SETTLED');

    if (state.phase === 'BETTING') {
      document.querySelectorAll('.chip').forEach((btn) => {
        const val = Number(btn.dataset.val);
        btn.disabled = state.isBusy || state.balance < val;
      });
      el.clearBetBtn.disabled = state.isBusy || state.currentBet === 0;
      el.rebetBtn.disabled = state.isBusy || state.lastBet <= 0 || state.balance < state.lastBet;
      el.allInBtn.disabled = state.isBusy || state.balance <= 0;
      el.dealBtn.disabled = state.isBusy || state.currentBet <= 0;
    }

    if (state.phase === 'INSURANCE') {
      const insCost = Math.floor(state.hands[0].bet / 2);
      el.buyInsuranceBtn.textContent = `买保险 (${formatMoney(insCost)})`;
      el.buyInsuranceBtn.disabled = state.isBusy || state.balance < insCost;
      el.noInsuranceBtn.disabled = state.isBusy;
    }

    if (state.phase === 'PLAYER_TURN') {
      const hand = state.hands[state.activeHandIdx];
      const canDouble = hand && hand.cards.length === 2 && state.balance >= hand.bet;
      const canSplit =
        hand &&
        state.hands.length === 1 &&
        hand.cards.length === 2 &&
        cardPoint(hand.cards[0]) === cardPoint(hand.cards[1]) &&
        state.balance >= hand.bet;
      el.hitBtn.disabled = state.isBusy;
      el.standBtn.disabled = state.isBusy;
      el.doubleBtn.disabled = state.isBusy || !canDouble;
      el.splitBtn.disabled = state.isBusy || !canSplit;
    }

    if (state.phase === 'SETTLED') {
      const broke = state.balance < 10;
      el.rescueBtn.classList.toggle('hidden', !broke);
      el.nextRoundBtn.disabled = broke;
    }

    // Stats Modal
    el.statGames.textContent = state.stats.games;
    const rate = state.stats.games > 0 ? Math.round((state.stats.wins / state.stats.games) * 100) : 0;
    el.statWinRate.textContent = `${rate}%`;
    el.statBJ.textContent = state.stats.blackjacks;
    el.statPeak.textContent = state.stats.peakBalance.toLocaleString('zh-CN');
  }

  // Betting Actions
  function addBet(amount) {
    if (state.phase !== 'BETTING' || state.isBusy) return;
    if (state.balance < amount) return;
    sfx.chip();
    state.balance -= amount;
    state.currentBet += amount;
    setBanner(`已下注 ${formatMoney(state.currentBet)}，可继续加注或点击发牌`);
    render();
  }

  function clearBet() {
    if (state.phase !== 'BETTING' || state.isBusy || state.currentBet === 0) return;
    sfx.chip();
    state.balance += state.currentBet;
    state.currentBet = 0;
    setBanner('请先下注，点击「发牌」开始游戏');
    render();
  }

  function rebet() {
    if (state.phase !== 'BETTING' || state.isBusy) return;
    const totalAvail = state.balance + state.currentBet;
    if (totalAvail < state.lastBet) return;
    sfx.chip();
    state.balance = totalAvail - state.lastBet;
    state.currentBet = state.lastBet;
    setBanner(`已重复上局下注 ${formatMoney(state.currentBet)}`);
    render();
  }

  function allIn() {
    if (state.phase !== 'BETTING' || state.isBusy || state.balance <= 0) return;
    sfx.chip();
    state.currentBet += state.balance;
    state.balance = 0;
    setBanner(`全押 ${formatMoney(state.currentBet)}！祝你好运！`);
    render();
  }

  // Game Flow
  async function startDeal() {
    if (state.phase !== 'BETTING' || state.isBusy || state.currentBet <= 0) return;
    state.isBusy = true;
    state.lastBet = state.currentBet;

    if (state.shoe.length < RESHUFFLE_THRESHOLD) {
      buildShoe();
      setBanner('牌靴余牌不足，已自动重新洗牌！');
      render();
      await sleep(500);
    }

    state.dealerCards = [];
    state.hideDealerHole = true;
    state.insuranceBet = 0;
    state.hands = [
      {
        cards: [],
        bet: state.currentBet,
        isSplit: false,
        doubled: false,
        stood: false,
        resultText: '',
        outcome: '',
      },
    ];
    state.currentBet = 0;
    state.activeHandIdx = 0;
    state.phase = 'PLAYER_TURN';
    setBanner('正在发牌...');
    render();

    // Deal 4 cards alternately
    state.hands[0].cards.push(drawCard());
    sfx.deal();
    render();
    await sleep(220);

    state.dealerCards.push(drawCard());
    sfx.deal();
    render();
    await sleep(220);

    state.hands[0].cards.push(drawCard());
    sfx.deal();
    render();
    await sleep(220);

    state.dealerCards.push(drawCard());
    sfx.deal();
    render();

    const dealerUp = state.dealerCards[0];
    const insCost = Math.floor(state.hands[0].bet / 2);

    // Offer insurance if dealer shows Ace and player can afford it
    if (dealerUp.rank === 'A' && state.balance >= insCost && insCost > 0) {
      state.phase = 'INSURANCE';
      state.isBusy = false;
      setBanner('庄家明牌为 A，是否购买保险？');
      render();
      return;
    }

    await checkInitialBlackjacks();
  }

  async function resolveInsurance(buy) {
    if (state.phase !== 'INSURANCE' || state.isBusy) return;
    state.isBusy = true;
    const insCost = Math.floor(state.hands[0].bet / 2);
    if (buy && state.balance >= insCost) {
      state.balance -= insCost;
      state.insuranceBet = insCost;
      sfx.chip();
    }
    await checkInitialBlackjacks();
  }

  async function checkInitialBlackjacks() {
    const dealerEval = evaluateHand(state.dealerCards);
    const playerEval = evaluateHand(state.hands[0].cards);

    if (dealerEval.isBlackjack || playerEval.isBlackjack) {
      state.hideDealerHole = false;
      state.phase = 'SETTLED';
      settleRound();
      state.isBusy = false;
      render();
      return;
    }

    if (state.insuranceBet > 0) {
      setBanner('庄家不是 Blackjack，保险未中，请继续操作');
    } else {
      setBanner('轮到你了：要牌、停牌、加倍或分牌');
    }
    state.phase = 'PLAYER_TURN';
    state.isBusy = false;
    render();
  }

  async function playerHit() {
    if (state.phase !== 'PLAYER_TURN' || state.isBusy) return;
    state.isBusy = true;
    const hand = state.hands[state.activeHandIdx];
    hand.cards.push(drawCard());
    sfx.deal();
    render();

    const ev = evaluateHand(hand.cards);
    if (ev.isBust) {
      hand.stood = true;
      hand.resultText = '爆牌';
      await sleep(300);
      await advanceHandOrDealer();
    } else if (ev.total === 21) {
      hand.stood = true;
      await sleep(260);
      await advanceHandOrDealer();
    } else {
      state.isBusy = false;
      render();
    }
  }

  async function playerStand() {
    if (state.phase !== 'PLAYER_TURN' || state.isBusy) return;
    state.isBusy = true;
    state.hands[state.activeHandIdx].stood = true;
    await advanceHandOrDealer();
  }

  async function playerDouble() {
    if (state.phase !== 'PLAYER_TURN' || state.isBusy) return;
    const hand = state.hands[state.activeHandIdx];
    if (hand.cards.length !== 2 || state.balance < hand.bet) return;
    state.isBusy = true;
    sfx.chip();
    state.balance -= hand.bet;
    hand.bet *= 2;
    hand.doubled = true;
    hand.cards.push(drawCard());
    sfx.deal();
    hand.stood = true;
    render();
    await sleep(360);
    await advanceHandOrDealer();
  }

  async function playerSplit() {
    if (state.phase !== 'PLAYER_TURN' || state.isBusy) return;
    const hand = state.hands[0];
    if (
      state.hands.length !== 1 ||
      hand.cards.length !== 2 ||
      cardPoint(hand.cards[0]) !== cardPoint(hand.cards[1]) ||
      state.balance < hand.bet
    ) {
      return;
    }
    state.isBusy = true;
    sfx.chip();
    state.balance -= hand.bet;

    const cardA = hand.cards[0];
    const cardB = hand.cards[1];
    state.hands = [
      { cards: [cardA], bet: hand.bet, isSplit: true, doubled: false, stood: false, resultText: '', outcome: '' },
      { cards: [cardB], bet: hand.bet, isSplit: true, doubled: false, stood: false, resultText: '', outcome: '' },
    ];
    state.activeHandIdx = 0;
    setBanner('已分牌！先操作第 1 手');
    render();
    await sleep(240);

    state.hands[0].cards.push(drawCard());
    sfx.deal();
    render();
    await sleep(240);

    state.hands[1].cards.push(drawCard());
    sfx.deal();
    render();

    state.isBusy = false;
    render();
  }

  async function advanceHandOrDealer() {
    if (state.activeHandIdx + 1 < state.hands.length) {
      state.activeHandIdx++;
      setBanner(`轮到第 ${state.activeHandIdx + 1} 手操作`);
      state.isBusy = false;
      render();
      return;
    }

    // Check if all hands busted
    const anyAlive = state.hands.some((h) => !evaluateHand(h.cards).isBust);
    state.phase = 'DEALER_TURN';
    state.hideDealerHole = false;
    setBanner('庄家亮牌...');
    render();
    await sleep(420);

    if (anyAlive) {
      while (evaluateHand(state.dealerCards).total < 17) {
        state.dealerCards.push(drawCard());
        sfx.deal();
        render();
        await sleep(420);
      }
    }

    state.phase = 'SETTLED';
    settleRound();
    state.isBusy = false;
    render();
  }

  function settleRound() {
    const dealerEval = evaluateHand(state.dealerCards);
    let totalReturn = 0;
    let totalStake = state.insuranceBet;
    let winsInRound = 0;
    let bjsInRound = 0;

    // Insurance payout
    let insMsg = '';
    if (state.insuranceBet > 0) {
      if (dealerEval.isBlackjack) {
        const insReturn = state.insuranceBet * 3;
        totalReturn += insReturn;
        insMsg = `（保险赔付 +${formatMoney(state.insuranceBet * 2)}）`;
      } else {
        insMsg = '（保险未中）';
      }
    }

    for (const hand of state.hands) {
      totalStake += hand.bet;
      const ev = evaluateHand(hand.cards);
      const isNaturalBJ = !hand.isSplit && ev.isBlackjack;

      if (ev.isBust) {
        hand.outcome = 'lose';
        hand.resultText = `爆牌 -${formatMoney(hand.bet)}`;
      } else if (isNaturalBJ && !dealerEval.isBlackjack) {
        const payout = Math.floor(hand.bet * 2.5);
        totalReturn += payout;
        hand.outcome = 'bj';
        hand.resultText = `Blackjack! +${formatMoney(payout - hand.bet)}`;
        winsInRound++;
        bjsInRound++;
      } else if (dealerEval.isBlackjack && !isNaturalBJ) {
        hand.outcome = 'lose';
        hand.resultText = `庄家 BJ -${formatMoney(hand.bet)}`;
      } else if (isNaturalBJ && dealerEval.isBlackjack) {
        totalReturn += hand.bet;
        hand.outcome = 'push';
        hand.resultText = '双方 BJ 平局';
      } else if (dealerEval.isBust) {
        totalReturn += hand.bet * 2;
        hand.outcome = 'win';
        hand.resultText = `庄家爆牌 +${formatMoney(hand.bet)}`;
        winsInRound++;
      } else if (ev.total > dealerEval.total) {
        totalReturn += hand.bet * 2;
        hand.outcome = 'win';
        hand.resultText = `胜 +${formatMoney(hand.bet)}`;
        winsInRound++;
      } else if (ev.total < dealerEval.total) {
        hand.outcome = 'lose';
        hand.resultText = `负 -${formatMoney(hand.bet)}`;
      } else {
        totalReturn += hand.bet;
        hand.outcome = 'push';
        hand.resultText = '平局退回';
      }
    }

    state.balance += totalReturn;
    const net = totalReturn - totalStake;

    state.stats.games += state.hands.length;
    state.stats.wins += winsInRound;
    state.stats.blackjacks += bjsInRound;
    saveState();

    if (bjsInRound > 0 && net > 0) {
      sfx.bj();
      setBanner(`BlackJack！净赢 ${formatMoney(net)}${insMsg}`, 'win');
    } else if (net > 0) {
      sfx.win();
      setBanner(`恭喜获胜！净赢 ${formatMoney(net)}${insMsg}`, 'win');
    } else if (net < 0) {
      sfx.lose();
      setBanner(`本局净负 ${formatMoney(Math.abs(net))}${insMsg}`, 'lose');
    } else {
      setBanner(`本局平局，筹码已退回${insMsg}`, 'push');
    }
  }

  function nextRoundSameBet() {
    if (state.phase !== 'SETTLED' || state.isBusy) return;
    if (state.balance < 10) return;
    const bet = Math.min(state.lastBet, state.balance);
    state.balance -= bet;
    state.currentBet = bet;
    state.dealerCards = [];
    state.hands = [];
    state.phase = 'BETTING';
    startDeal();
  }

  function backToBetting() {
    if (state.phase !== 'SETTLED' || state.isBusy) return;
    state.dealerCards = [];
    state.hands = [];
    state.currentBet = 0;
    state.phase = 'BETTING';
    setBanner('请先下注，点击「发牌」开始游戏');
    render();
  }

  function claimRescue() {
    if (state.balance >= 10) return;
    state.balance += 5000;
    saveState();
    sfx.win();
    setBanner('已领取 5,000 元救济金，祝你东山再起！', 'win');
    backToBetting();
  }

  function resetAll() {
    state.balance = INITIAL_BALANCE;
    state.currentBet = 0;
    state.lastBet = 100;
    state.dealerCards = [];
    state.hands = [];
    state.phase = 'BETTING';
    state.stats = { games: 0, wins: 0, blackjacks: 0, peakBalance: INITIAL_BALANCE };
    buildShoe();
    saveState();
    el.rulesModal.classList.add('hidden');
    setBanner('已重置为初始 10,000 元筹码');
    render();
  }

  // Event Listeners
  document.querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => addBet(Number(btn.dataset.val)));
  });
  el.clearBetBtn.addEventListener('click', clearBet);
  el.rebetBtn.addEventListener('click', rebet);
  el.allInBtn.addEventListener('click', allIn);
  el.dealBtn.addEventListener('click', startDeal);

  el.noInsuranceBtn.addEventListener('click', () => resolveInsurance(false));
  el.buyInsuranceBtn.addEventListener('click', () => resolveInsurance(true));

  el.hitBtn.addEventListener('click', playerHit);
  el.standBtn.addEventListener('click', playerStand);
  el.doubleBtn.addEventListener('click', playerDouble);
  el.splitBtn.addEventListener('click', playerSplit);

  el.nextRoundBtn.addEventListener('click', nextRoundSameBet);
  el.changeBetBtn.addEventListener('click', backToBetting);
  el.rescueBtn.addEventListener('click', claimRescue);

  el.soundBtn.addEventListener('click', () => {
    state.muted = !state.muted;
    saveState();
    render();
  });
  el.rulesBtn.addEventListener('click', () => {
    render();
    el.rulesModal.classList.remove('hidden');
  });
  el.closeModalBtn.addEventListener('click', () => el.rulesModal.classList.add('hidden'));
  el.rulesModal.addEventListener('click', (e) => {
    if (e.target === el.rulesModal) el.rulesModal.classList.add('hidden');
  });
  el.resetStatsBtn.addEventListener('click', resetAll);

  // Init
  loadSave();
  buildShoe();
  render();
})();
