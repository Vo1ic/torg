(function (root) {
  "use strict";

  var WALK_AWAY = 18000; // 30 год * 600 грн/год
  var MAX_ROUNDS = 4;

  var PERSONAS = {
    skrudzh: {
      id: "skrudzh", name: "Скрудж Петрович", role: "власник дрібного бізнесу",
      start: 15000, max: 22000, step: 0.35,
      open: "15 000 — і це ще щедро. Більше не дам.",
      lines: [
        "Та за що такі гроші? Мені сусід за пляшку зробить.",
        "Ну добре, трохи докину. Але це остання ціна.",
        "Я бачу, ти вмієш торгуватись. Але рамки є.",
        "Останнє слово: {offer}. Більше за цю роботу не заплачу."
      ]
    },
    kvapka: {
      id: "kvapka", name: "Олена Термінова", role: "продюсерка, у неї «все на вчора»",
      start: 19000, max: 27000, step: 0.45,
      open: "18 500, але зробити треба на вчора. Час — гроші.",
      lines: [
        "Слухай, дедлайн горить. Якщо ти швидкий — домовимось.",
        "Ще трохи можу підняти, але ти маєш назвати срок.",
        "Окей, я бачу, що ти не панікуєш. Це добре.",
        "Максимум, що можу: {offer}. І без зривів дедлайну."
      ]
    },
    buro: {
      id: "buro", name: "Відділ закупівель", role: "бюрократ із регламентом",
      start: 14000, max: 21000, step: 0.30,
      open: "14 000 за договором. Передоплати немає, оплата після акта.",
      lines: [
        "У нас регламент. Ціна має бути обґрунтована кошторисом.",
        "Можемо переглянути суму, якщо обсяг зафіксований у додатку.",
        "Бюджет обмежений, але трохи місця є.",
        "Фінальна пропозиція: {offer}. Умови — як у договорі."
      ]
    }
  };

  function fmt(n) { return Math.round(n).toLocaleString("uk-UA"); }

  function createGame(personaId) {
    var p = PERSONAS[personaId] || PERSONAS.skrudzh;
    return {
      persona: p, round: 0, clientOffer: p.start, status: "negotiating",
      playerCounter: null, finalPrice: null, terms: { advance: false, revisions: false },
      log: [{ who: "client", text: p.open }]
    };
  }

  function clientLine(state, playerCounter) {
    var p = state.persona;
    var idx = Math.min(state.round, p.lines.length - 1);
    return p.lines[idx].replace("{offer}", fmt(state.clientOffer));
  }

  function counter(state, amount, terms) {
    if (state.status !== "negotiating") return state;
    var p = state.persona;
    var amt = Math.floor(Number(amount));
    if (!isFinite(amt) || amt <= 0) {
      state.log.push({ who: "system", text: "Назви конкретну суму в гривнях." });
      return state;
    }
    state.terms = {
      advance: !!(terms && terms.advance),
      revisions: !!(terms && terms.revisions)
    };
    state.playerCounter = amt;
    state.log.push({ who: "player", text: fmt(amt) + " грн" + (state.terms.advance ? " · аванс 50%" : "") + (state.terms.revisions ? " · 2 правки" : "") });

    if (amt <= p.max) {
      var room = p.max - state.clientOffer;
      var nearMax = amt >= state.clientOffer + room * 0.70;
      if (nearMax || state.round >= MAX_ROUNDS - 1) {
        state.finalPrice = amt;
        state.status = "deal";
        state.log.push({ who: "client", text: "Домовились: " + fmt(amt) + " грн. Готуй договір." });
        return state;
      }
      var raise = (Math.min(amt, p.max) - state.clientOffer) * p.step;
      state.clientOffer = Math.min(p.max, Math.floor(state.clientOffer + Math.max(500, raise)) / 100 * 100);
      state.round += 1;
      state.log.push({ who: "client", text: clientLine(state, amt) });
      return state;
    }

    // player asked above client's hidden max
    state.clientOffer = Math.min(p.max, Math.max(state.clientOffer, Math.floor(state.clientOffer * 1.12 / 100) * 100));
    state.round += 1;
    if (state.round >= MAX_ROUNDS) {
      state.log.push({ who: "client", text: "Це вище бюджету. Максимум: " + fmt(p.max) + " грн. Вирішуй." });
      state.clientOffer = p.max;
    } else {
      state.log.push({ who: "client", text: "Дорого. У мене бюджет інший. Можу підняти до " + fmt(state.clientOffer) + " грн." });
    }
    return state;
  }

  function acceptClientOffer(state) {
    if (state.status !== "negotiating") return state;
    state.finalPrice = state.clientOffer;
    state.status = "deal";
    state.log.push({ who: "player", text: "Приймаю " + fmt(state.clientOffer) + " грн." });
    state.log.push({ who: "client", text: "Тоді домовились." });
    return state;
  }

  function walk(state) {
    if (state.status !== "negotiating") return state;
    state.status = "no-deal";
    state.log.push({ who: "player", text: "Ні, за такі гроші не працюю." });
    state.log.push({ who: "client", text: "Шкода. Якщо передумаєш — ти знаєш, де мене шукати." });
    return state;
  }

  function score(state) {
    var p = state.persona;
    var out = { gain: 0, vsWalk: null, rating: "—", label: "", terms: state.terms };
    if (state.status === "deal") {
      out.gain = state.finalPrice - p.start;
      out.vsWalk = state.finalPrice - WALK_AWAY;
      if (state.finalPrice >= p.max * 0.95) { out.rating = "S"; out.label = "Вибила максимум"; }
      else if (state.finalPrice >= WALK_AWAY * 1.15) { out.rating = "A"; out.label = "Дуже вигідна угода"; }
      else if (state.finalPrice >= WALK_AWAY) { out.rating = "B"; out.label = "Вигідно, в межах цілі"; }
      else { out.rating = "C"; out.label = "Нижче твоєї межі — краще було тиснути"; }
    } else if (state.status === "no-deal") {
      out.vsWalk = 0;
      out.rating = "D";
      out.label = "Ви пішли. Вихід — теж результат";
    }
    return out;
  }

  var api = {
    WALK_AWAY: WALK_AWAY, PERSONAS: PERSONAS, fmt: fmt,
    createGame: createGame, counter: counter, acceptClientOffer: acceptClientOffer, walk: walk, score: score
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.Torg = api;
})(typeof window !== "undefined" ? window : globalThis);
