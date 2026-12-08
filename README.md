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

The IDEC programs are the instruction lists from the [plc-ladder](https://github.com/wallerbotics/plc-ladder) `.LDR` files. The engine runs LOD/AND/OR, the block and branch instructions, SET/RST, TIM timers (100 ms base), CNT counters and the M8120 initialize pulse.

The Siemens networks are rebuilt from the titles and comments in the STEP 7 project. The compiled MC7 code was not decoded. Motor outputs that the project doesn't name were assigned for the simulation. Networks added only to drive those outputs are labeled "added for the simulation", and names inferred from the logic carry an asterisk.

## What works

- **Elevators (2 and 3 floors, IDEC and Siemens)**: press any floor and the car travels there and stops on the floor sensor. All six trips of the 3-floor elevator work: A↔B, B↔C and A↔C.
- **Bottling plant**: each bottle stops under the valve and fills for 7 s (large) or 5 s (small), depending on the size selector, and counters C003 and C004 count them.
- **Crane**: button A carries the load up, right and down with the electromagnet. Button B brings the crane back to the start position.
- **Automatic door and stacker**: drive the inputs from the panel and watch the ladder and the outputs respond.

## Run locally

Static files, no build step:

```bash
python3 -m http.server 8000
```
