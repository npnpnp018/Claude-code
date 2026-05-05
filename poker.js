#!/usr/bin/env node
'use strict';

const readline = require('readline');

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RANK_VAL = { '2':2,'3':3,'4':4,'5':5,'6':6,'7':7,'8':8,'9':9,'10':10,'J':11,'Q':12,'K':13,'A':14 };

const PAYOUTS = [
  { name: 'Royal Flush',     mult: 800 },
  { name: 'Straight Flush',  mult: 50  },
  { name: 'Four of a Kind',  mult: 25  },
  { name: 'Full House',      mult: 9   },
  { name: 'Flush',           mult: 6   },
  { name: 'Straight',        mult: 4   },
  { name: 'Three of a Kind', mult: 3   },
  { name: 'Two Pair',        mult: 2   },
  { name: 'Jacks or Better', mult: 1   },
];

function createDeck() {
  const deck = [];
  for (const suit of SUITS)
    for (const rank of RANKS)
      deck.push({ suit, rank, val: RANK_VAL[rank] });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function displayCards(cards, held = []) {
  const top    = cards.map(() => '┌─────────┐').join('  ');
  const mid    = cards.map(c => `│    ${c.suit}    │`).join('  ');
  const bot    = cards.map(() => '└─────────┘').join('  ');
  const rankT  = cards.map(c => `│ ${c.rank.padEnd(2)}       │`).join('  ');
  const rankB  = cards.map(c => `│       ${c.rank.padStart(2)} │`).join('  ');
  const labels = cards.map((_, i) => held[i] ? '   HELD    ' : `    [${i + 1}]    `).join('  ');
  console.log(top);
  console.log(rankT);
  console.log(mid);
  console.log(rankB);
  console.log(bot);
  console.log(labels);
}

function evaluate(cards) {
  const vals  = cards.map(c => c.val).sort((a, b) => a - b);
  const suits = cards.map(c => c.suit);

  const isFlush    = suits.every(s => s === suits[0]);
  const isStraight = new Set(vals).size === 5 && vals[4] - vals[0] === 4;
  const isWheel    = vals.join() === '2,3,4,5,14'; // A-2-3-4-5

  const counts = {};
  for (const v of vals) counts[v] = (counts[v] || 0) + 1;
  const freq = Object.values(counts).sort((a, b) => b - a);

  if (isFlush && isStraight && vals[0] === 10) return 'Royal Flush';
  if (isFlush && (isStraight || isWheel))      return 'Straight Flush';
  if (freq[0] === 4)                           return 'Four of a Kind';
  if (freq[0] === 3 && freq[1] === 2)          return 'Full House';
  if (isFlush)                                 return 'Flush';
  if (isStraight || isWheel)                   return 'Straight';
  if (freq[0] === 3)                           return 'Three of a Kind';
  if (freq[0] === 2 && freq[1] === 2)          return 'Two Pair';
  if (freq[0] === 2) {
    const pairVal = +Object.entries(counts).find(([, v]) => v === 2)[0];
    if (pairVal >= 11) return 'Jacks or Better';
  }
  return 'No Win';
}

function payout(hand, bet) {
  const entry = PAYOUTS.find(p => p.name === evaluate(hand));
  return entry ? bet * entry.mult : 0;
}

async function main() {
  const rl  = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = q => new Promise(res => rl.question(q, res));

  let chips = 100;

  console.log('\n╔══════════════════════════════════╗');
  console.log('║   VIDEO POKER  Jacks or Better   ║');
  console.log('╚══════════════════════════════════╝');
  console.log('\n  Payout table:');
  for (const p of PAYOUTS)
    console.log(`    ${p.name.padEnd(22)} ${String(p.mult).padStart(3)}x`);

  while (chips > 0) {
    const maxBet = Math.min(chips, 20);
    console.log(`\n${'─'.repeat(36)}`);
    console.log(`  Chips: ${chips}`);

    let bet;
    while (true) {
      const raw = await ask(`  Bet (1–${maxBet}), or q to quit: `);
      if (raw.trim().toLowerCase() === 'q') {
        console.log(`\nThanks for playing! Final chips: ${chips}\n`);
        rl.close();
        return;
      }
      bet = parseInt(raw, 10);
      if (Number.isInteger(bet) && bet >= 1 && bet <= maxBet) break;
      console.log(`  Please enter a number between 1 and ${maxBet}.`);
    }

    chips -= bet;

    const deck = createDeck();
    let hand   = deck.splice(0, 5);

    console.log('\n  ── DEAL ──');
    displayCards(hand);

    // Hold selection
    const held = Array(5).fill(false);
    const raw  = await ask('\n  Hold which cards? (e.g. 1 3 5 / Enter = none): ');
    raw.trim().split(/\s+/).forEach(n => {
      const i = parseInt(n, 10) - 1;
      if (i >= 0 && i < 5) held[i] = true;
    });

    // Draw replacements
    for (let i = 0; i < 5; i++)
      if (!held[i]) hand[i] = deck.shift();

    console.log('\n  ── DRAW ──');
    displayCards(hand, held);

    const result  = evaluate(hand);
    const winAmt  = payout(hand, bet);
    chips        += winAmt;

    console.log(`\n  Hand: ${result}`);
    if (winAmt > 0)
      console.log(`  ★ Win! +${winAmt} chips  (chips: ${chips})`);
    else
      console.log(`  No win.  (chips: ${chips})`);
  }

  console.log('\n  Out of chips — Game over!\n');
  rl.close();
}

main();
