# References and further reading

## Textbook and handbooks
- R. W. Erickson and D. Maksimović, *Fundamentals of Power Electronics*, 2nd ed., Kluwer, 2001. Ch. 16 (power and harmonics in nonsinusoidal systems), Ch. 18 (pulse-width modulated rectifiers).
- onsemi, *Power Factor Correction (PFC) Handbook*, HBD853/D, Rev. 5, 2014. <https://www.onsemi.com/pub/Collateral/HBD853-D.pdf>
- onsemi, “Power factor correction stages operating in critical conduction mode,” AND8123/D, Rev. 2, 2014. <https://onsemi.com/download/application-notes/pdf/and8123-d.pdf>

## Papers
- L. Huber, Y. Jang and M. M. Jovanović, “Performance evaluation of bridgeless PFC boost rectifiers,” *IEEE Trans. Power Electron.*, vol. 23, no. 3, pp. 1381–1390, May 2008.
- Z. Chen, P. Davari and H. Wang, “Single-phase bridgeless PFC topology derivation and performance benchmarking,” *IEEE Trans. Power Electron.*, vol. 35, no. 9, pp. 9239–9250, 2020. doi:10.1109/TPEL.2020.2970005

## Standard
- IEC 61000-3-2, *Electromagnetic compatibility (EMC) — Part 3-2: Limits for harmonic current emissions (equipment input current ≤ 16 A per phase)*. Check the edition in force for exact limits.

## Controller ICs
- onsemi NCP1654 (CCM PFC controller): AND8322/D. <https://onsemi.com/download/application-notes/pdf/and8322-d.pdf>
- onsemi NCP1608 (CrCM PFC controller): AND8396/D. <https://onsemi.com/download/application-notes/pdf/and8396-d.pdf>

## Reference designs
- Texas Instruments TIDA-010062: 1 kW, 80+ Titanium, GaN CCM totem-pole bridgeless PFC and half-bridge LLC. <https://www.ti.com/tool/TIDA-010062>
- Texas Instruments TIDA-010203: 4 kW single-phase totem-pole PFC with C2000 and GaN. <https://www.ti.com/tool/TIDA-010203>
- Texas Instruments PMP20873: 99 % efficient 1 kW GaN CCM totem-pole PFC. <https://www.ti.com/tool/PMP20873>
- Infineon EVAL_2500W_PFC_GAN_A: 2.5 kW full-bridge totem-pole PFC with CoolGaN. <https://www.infineon.com/cms/en/product/evaluation-boards/eval_2500w_pfc_gan_a/>
- Infineon EVAL_3K3W_TP_PFC_CC: 3.3 kW CCM totem-pole PFC with CoolMOS. <https://www.infineon.com/cms/de/product/evaluation-boards/eval_3k3w_tp_pfc_cc/>
- Infineon REF_240W_TP_PFC_GaN: 240 W CCM totem-pole PFC with CoolGaN IPS (AN120632). <https://www.infineon.com/cms/en/product/evaluation-boards/ref_240w_tp_pfc_gan/>

## Simulation
- Plexim PLECS demo: Bridgeless boost PFC converter. <https://docs.plexim.com/plecs-demos/power-supplies/bridgeless-boost-pfc-converter/>
- Plexim PLECS demo: Totem-pole bridgeless boost PFC converter. <https://docs.plexim.com/plecs-demos/power-supplies/totem-pole-bridgeless-boost-pfc-converter/>
