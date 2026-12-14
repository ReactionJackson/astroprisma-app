const ARCHIVE = [
  {
    name: "README.TXT",
    size: "2K",
    status: "OK",
    text: `PRISMA-TECH SYSTEMS
NT-64 NAVCOM TERMINAL: OWNER'S NOTES

Thank you for choosing a Prisma-Tech terminal. Your NT-64 was tuned at our orbital works to give a lifetime of faithful service, wherever the lanes may take you.

KEEPING YOUR TERMINAL HAPPY
- Let the phosphor warm for thirty seconds before use.
- Do not open the tube housing. There is nothing inside you can fix, and a great deal that can hurt you.
- Your terminal keeps the hours for you. Should the clock ever drift, any authorised Prisma-Tech service station will set it right.
- Firmware updates arrive on their own over the network. You need never think about them.

YOUR LOG IS YOURS
Every NT-64 keeps a private log for each registered operator, sealed to the operator who wrote it.

Should you sell your vessel, please erase your operator profile first.

We look forward to seeing you out there.`,
  },
  {
    name: "PREVOP.LOG",
    size: "6K",
    status: "DAMAGED",
    text: `RECOVERED FRAGMENTS. OPERATOR UNKNOWN.
SECTORS 0041 TO 0044. 61% LEGIBLE.

[04 NADIR 2711 · 21:40]
Third night with the beacon off. Pell says nobody hunts what they cannot hear. The cold is worse than the quiet. Burned the last of the tea to keep my hands moving.

[06 NADIR 2711 · 03:12]
Something on the long scope. Not a ship. Too ▒▒▒▒ to be a ship. It does not move when we move. Pell will not look at it.

[▒▒ NADIR 2711 · ▒▒:▒▒]
Traded the spare coil for water at a station with no name, just a number painted over another number. The woman at the lock asked me what year it was. I told her. She laughed until she had to sit down.

[11 ▒▒▒▒▒ 27▒▒ · 18:05]
Pell is gone. ░░░░░░░░░░░░ took the pod. I am leaving this running in case ░░░░░░ comes back. If you are reading this and you are not Pell, the ship is yours. Look after her. She pulls left when she is ▒▒▒▒▒.

[END OF RECOVERABLE DATA]`,
  },
  {
    name: "DIALECT.CFG",
    size: "1K",
    status: "OK",
    text: `; TRANSLATOR DIALECT TABLE, REV 9
; ENTRIES MARKED ? ARE INFERRED, NOT VERIFIED

CORE STANDARD ............ LOADED
OLD TRADE CANT ........... LOADED
DOCK HANDSIGN ............ LOADED
MINER'S CLICK ............ LOADED
EDGE PIDGIN (DUST) ....... LOADED ?
EDGE PIDGIN (SALT) ....... LOADED ?
EDGE PIDGIN (GLASS) ...... PARTIAL ?
MACHINE LITURGY .......... PARTIAL
NUMBER STATION CODE ...... NOT FOUND
CHILDREN'S COUNTING RHYME  PARTIAL

; 41 DIALECTS IN TABLE. 32 NOT SHOWN.
; LAST CALIBRATED: ▒▒ ▒▒▒▒▒ ▒▒▒▒`,
  },
  {
    name: "CORE.DMP",
    size: "64K",
    status: "CORRUPT",
    text: `MEMORY DUMP AT FAULT. CAUSE: CLOCK UNDERFLOW.

0000  50 52 49 53 4D 41 00 4E  PRISMA.N
0008  54 36 34 00 00 00 00 00  T64.....
0010  ▒▒ ▒▒ ▒▒ ▒▒ 00 00 00 00  ........
0018  45 50 4F 43 48 3D 3F 3F  EPOCH=??
0020  3F 3F 00 00 ▒▒ ▒▒ ▒▒ ▒▒  ??......
0028  ░░ ░░ ░░ ░░ ░░ ░░ ░░ ░░  ........
0030  53 54 49 4C 4C 20 48 45  STILL HE
0038  52 45 00 00 00 00 00 00  RE......
0040  ░░ ░░ ░░ ░░ ▒▒ ▒▒ ▒▒ ▒▒  ........
0048  47 4F 20 48 4F 4D 45 00  GO HOME.

[DUMP TRUNCATED]`,
  },
];

export default ARCHIVE;
