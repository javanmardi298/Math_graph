/**
 * Lessons for the number and rhythm scenes (src/circle/number-music.js): sequences you can hear
 * and rhythms on a wheel. One idea per step.
 */
import { circleLesson as L } from './kit.js';

const A = { scale: 'insen', root: 0, noteLow: 36, noteHigh: 60, articulation: 'legato', delay: { time: 0.375, feedback: 0.3, mix: 0.2, pingpong: true }, reverb: { decay: 3.2, mix: 0.3 } };
const dark = { background: '#05060c', ambience: false, counter: false, sparks: false };

export const NUMBER_MUSIC_LESSONS = [
  L('Sequences You Can Hear', 'numseq', [
    { lab: { mode: 'collatz', start: 27, nps: 4 }, say: 'Halve if even, 3n + 1 if odd: 27 climbs to 9232 before it falls to 1' },
    { lab: { mode: 'recaman', terms: 40, nps: 2 }, say: 'Step back by n if you can, else forward: arcs that never repeat a number' },
    { lab: { mode: 'fibmod', mod: 5, terms: 41, nps: 2 }, say: 'Fibonacci remainders mod 5 come back every 20 steps' },
    { lab: { mode: 'digits', consts: 'pi 1/7', per: 12, reveal: false, nps: 2 }, say: 'Digits as notes: π wanders, 1/7 loops 142857' },
  ], { instrument: 'kalimba', duration: 48, audio: A, look: dark, palette: 'aurora', hook: 'Can a number sequence be a melody?', title: 'Four number sequences you can hear 🔢', desc: 'Collatz, Recamán, Fibonacci mod 5 and the digits of π and 1/7, one note per term.' }),

  L('Rhythm on a Wheel', 'rhythmwheel', [
    { lab: { mode: 'euclid', rhythms: '3/8', loops: 4, spb: 2 }, say: '3 hits spread over 8 steps: the tresillo' },
    { lab: { mode: 'euclid', rhythms: '5/8', loops: 4, spb: 2 }, say: '5 over 8: the cinquillo' },
    { lab: { mode: 'euclid', rhythms: '5/12', loops: 3, spb: 3 }, say: '5 over 12: a West African bell pattern' },
    { lab: { mode: 'clocks', a: 3, b: 2, cycle: 2 }, say: 'Two hands, 3 laps against 2: they meet once a cycle' },
  ], { instrument: 'kalimba', duration: 44, bpm: 96, audio: { ...A, scale: 'hirajoshi' }, look: dark, palette: 'gold', sound: { drum: 'kick' }, hook: 'What makes a rhythm feel right?', title: 'Euclidean rhythms and 3 against 2 ⏱', desc: 'Spread k hits as evenly as possible over n steps and you get rhythms from all over the world.' }),

  L('Counting in Patterns', 'numseq', [
    { lab: { mode: 'fibmod', mod: 3, terms: 25, nps: 2 }, say: 'Mod 3 the Fibonacci numbers repeat every 8' },
    { lab: { mode: 'fibmod', mod: 7, terms: 49, nps: 3 }, say: 'Mod 7 every 16' },
    { lab: { mode: 'collatz', start: 7, nps: 2 }, say: '7 takes 16 steps to reach 1' },
  ], { instrument: 'music-box', duration: 36, audio: A, look: dark, palette: 'ocean', hook: 'Do remainders have a rhythm?', title: 'Remainders repeat: the Pisano period 🔁', desc: 'Divide the Fibonacci numbers by m and keep the remainder: the remainders always come back to 0, 1.' }),
];
