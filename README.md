# EE561 – Single-Phase PFC Rectifiers (Student-Led Module)

METU EE561 Advanced Static Power Conversion, Fall 2026 · **Kaan Demirkoparan**

Module home page: <https://kaandemirkoparan.github.io/EE561_Presentation/>

Presentation: <https://kaandemirkoparan.github.io/EE561_Presentation/Interactive_Deck/>

The slides open in the browser (Chrome or Edge) and run offline: arrow keys to advance, `F` for full screen, `O` for the slide index, `N` for speaker notes and the clock, `L` for reading notes. Every plot is computed live in the browser.

## Outline (22 slides, ≈ 45 min)

| Part | Slides | Topic |
|---|---|---|
| Introduction | 1–3 | Title, resources, roadmap |
| 1 · Why PFC? | 4–6 | Diode bridge + C, PF = distortion × displacement, IEC 61000-3-2 limits |
| 2 · The boost PFC | 7–9 | Ideal rectifier (resistor emulation), duty cycle over a line cycle, 2ω ripple and hold-up |
| 3 · Control | 10–12 | Average current-mode control, voltage-loop bandwidth, input-voltage feedforward |
| 4 · Modes and design | 13–14 | CCM / CrCM / DCM, 1 kW design calculator |
| 5 · Bridgeless | 15–19 | Conduction loss, totem-pole operation, reverse recovery (why GaN/SiC), zero-crossing spike, products |
| Wrap-up | 20–22 | Take-aways, questions, references |

This module extends the boost-PFC case study at the end of the instructor’s *Control and Modelling* module. It is single-phase only; the three-phase Vienna rectifier is a separate talk.

## Repository layout

```
index.html              module home page (GitHub Pages)
Interactive_Deck/       the slides: index.html, deck.css, pfc.css, js/, img/
  js/kit.js, deck.js    deck engine (from the multilevel-converter decks, see below)
  js/sim-line.js        diode bridge, PF, IEC limits, ideal rectifier, duty cycle, 2ω ripple
  js/sim-ctl.js         average model of the boost PFC with its control loops
  js/sim-topo.js        schematics, operating modes, design calculator, bridgeless comparison
references/             references and further reading
```

## Models: what to say if asked

- **Diode bridge** (slides 4–6): time-domain model of the bridge with 1.5 mH + 0.5 Ω line/filter impedance, ideal diodes with a 0.9 V drop each, resistive load.
- **Boost PFC control** (slides 6, 11, 12): average model. The current loop is taken as ideal (i_L = i_ref), the voltage loop is a PI with crossover f_c and its zero at f_c/4, the load is constant power. Over-voltage protection stops switching above 432 V.
- **Modes, losses, reverse recovery, zero crossing** (slides 13, 15, 17, 18): analytical waveforms and illustrative device values, not data-sheet numbers.

## Credits

Deck engine (`kit.js`, `deck.js`, `deck.css`, the ODTÜ and PowerLab logos) adapted from the EE561 multilevel-converter decks by Sefer İdacı and M. Aytunç Evlice, [aytunc-evlice/EE561-Presentation](https://github.com/aytunc-evlice/EE561-Presentation).
