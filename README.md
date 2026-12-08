# PLC Lab

**Live:** https://wallerbotics.github.io/plc-lab/

A ladder-logic simulator in the browser. Each PLC program runs every 10 ms against an animated model of the machine it controls, so you can press the buttons and watch both the machine and the ladder diagram react.

## Programs

| Program | Source | Machine |
|---|---|---|
| Elevator, 3 floors | IDEC WindLDR (`Elevador 3 pisos.LDR`) | Elevator |
| Elevator, 2 floors | IDEC WindLDR (`Elevador 2 pisos.LDR`) | Elevator |
| Bottling plant | IDEC WindLDR (`Planta de Envasado.LDR`) | Conveyor and filler |
| Stacker | IDEC WindLDR (`Apiladora.LDR`) | Inputs panel |
| Automatic door | IDEC WindLDR (`Puerta Automática.LDR`) | Inputs panel |
| Elevator, 2 and 3 floors | Siemens STEP 7 ([siemensSTEP7](https://github.com/wallerbotics/siemensSTEP7)) | Elevator |
| Crane with electromagnet | Siemens STEP 7 | Crane |

The IDEC programs are the original instruction lists from the [plc-ladder](https://github.com/wallerbotics/plc-ladder) `.LDR` files. They run unmodified: LOD/AND/OR, the block and branch instructions, SET/RST, TIM timers (100 ms base), CNT counters and the M8120 initialize pulse.

The Siemens networks are rebuilt from the titles and comments in the STEP 7 project. The compiled MC7 code was not decoded. Motor outputs that the project doesn't name were assigned for the simulation. Networks added only to drive those outputs are labeled "added for the simulation", and names inferred from the logic carry an asterisk.

## Bugs found by simulating

- **Elevator, 3 floors**:
  - In the floor A rung, the floor C button condition (`AND I0003`) is missing after `BPP`, so on reaching A the car goes back up to C by itself.
  - Arriving at A from C resets `M0002` instead of `M0010`.
- **Bottling plant**: rung 6 resets `M0010` instead of `M0003`. With large bottles, only the first bottle fills for the full 7 s; the following ones get about 1 s.

Each program starts as the original. The **Try the suggested fix** button runs the corrected version.

## Run locally

Static files, no build step:

```bash
python3 -m http.server 8000
```
