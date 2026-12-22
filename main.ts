// Fastest Phone Normalizer (Node 22): messy phone numbers to E.164 or INVALID.
// Grader contract: read the only file /input/<id>.in, write /output/<id>.out,
// one answer per input line. Local fallbacks: argv in/out files, else stdin.
// One pass over the bytes, no regex, no per-line strings. The 46 calling
// codes sit in typed-array tables (code 1 special-cased), each entry packing
// allowed national lengths as a bitmask shifted left 1, plus a trunk-0 flag.
// Answers go into one preallocated buffer. A line is abandoned as soon as a
// step settles it INVALID (bad char, second/misplaced +, bad extension tail,
// or >18 digits: 011 + 3-digit code + trunk 0 + 11-digit national = 18 max).

function main(fs) {
  // code,value pairs; value = (lengthMask << 1) | trunkFlag.
  const DATA =
    "1,2048;20,3585;27,1025;30,2048;31,1025;32,1537;33,1025;34,1024;" +
    "39,8064;40,1025;41,1025;44,3073;45,512;46,1793;47,512;48,1024;" +
    "49,8065;51,1537;52,2048;55,6145;56,1024;60,3585;61,1025;64,3585;" +
    "65,512;66,1537;81,3073;82,3585;84,3073;86,6145;90,2049;91,2049;" +
    "92,3073;94,1025;212,1025;234,2561;254,1025;351,1024;353,1793;" +
    "380,1025;420,1024;852,512;886,1537;966,1025;971,1537;972,1537";
  const T2 = new Int32Array(100);
  const T3 = new Int32Array(1000);
  let num = 0, code = 0;
  for (let i = 0; i <= DATA.length; i++) {
    const c = i < DATA.length ? DATA.charCodeAt(i) : 59; // ';'
    if (c >= 48 && c <= 57) num = num * 10 + (c - 48);
    else if (c === 44) { code = num; num = 0; } // ','
    else {
      if (code >= 100) T3[code] = num;
      else if (code >= 10) T2[code] = num;
      num = 0;
    }
  }

  // Extension tail at buf[i..e): marker (x, ext, ext., extension, # in any
  // letter case), blanks, 1-6 digits, blanks, end. Returns true if exact.
  function extOk(buf, i, e) {
    const c = buf[i] | 32; // fold letter case; '#' (35) becomes 35|32=35
    let m;
    if (buf[i] === 35) m = i + 1; // '#'
    else if (c === 120) m = i + 1; // 'x'
    else if (c === 101) { // 'e': must be ext, ext. or extension
      if (i + 2 >= e || (buf[i + 1] | 32) !== 120 || (buf[i + 2] | 32) !== 116)
        return false;
      if (
        i + 8 < e &&
        (buf[i + 3] | 32) === 101 && (buf[i + 4] | 32) === 110 &&
        (buf[i + 5] | 32) === 115 && (buf[i + 6] | 32) === 105 &&
        (buf[i + 7] | 32) === 111 && (buf[i + 8] | 32) === 110
      ) m = i + 9; // 'extension'
      else if (i + 3 < e && buf[i + 3] === 46) m = i + 4; // 'ext.'
      else m = i + 3; // 'ext'
    } else return false;
    while (m < e && (buf[m] === 32 || buf[m] === 9)) m++;
    let d = 0;
    while (m < e && buf[m] >= 48 && buf[m] <= 57) { m++; d++; }
    if (d === 0 || d > 6) return false;
    while (m < e && (buf[m] === 32 || buf[m] === 9)) m++;
    return m === e;
  }

  function solve(buf) {
    const len = buf.length;
    // Worst case is an empty line: 1 input byte -> "INVALID\n" (8 bytes).
    const out = Buffer.allocUnsafe(len * 8 + 16);
    const dig = new Uint8Array(32);
    let o = 0, pos = 0;
    while (pos < len) {
      let nl = buf.indexOf(10, pos);
      let e, next;
      if (nl === -1) { e = len; next = len; }
      else { e = nl; next = nl + 1; }
      if (e > pos && buf[e - 1] === 13) e--; // CR of a CR LF ending

      let n = 0;      // digits collected
      let plus = 0;
      let bad = 0;
      for (let i = pos; i < e; i++) {
        const c = buf[i];
        if (c >= 48 && c <= 57) {
          dig[n] = c - 48; // n <= 18 here: the next line breaks past that
          if (++n > 18) { bad = 1; break; }
        } else if (
          c === 32 || c === 45 || c === 46 || c === 40 ||
          c === 41 || c === 47 || c === 9
        ) {
          // noise: space, tab, hyphen, dot, slash, brackets
        } else if (c === 43) { // '+'
          if (plus || n > 0) { bad = 1; break; }
          plus = 1;
        } else if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 35) {
          if (!extOk(buf, i, e)) bad = 1;
          break; // the tail, good or bad, ends the number part
        } else { bad = 1; break; }
      }
      pos = next;

      if (!bad && n > 0) {
        let off = 0; // index in dig where calling code starts
        if (!plus) {
          if (dig[0] === 0) {
            if (n >= 2 && dig[1] === 0) off = 2;                    // 00
            else if (n >= 3 && dig[1] === 1 && dig[2] === 1) off = 3; // 011
            else bad = 1; // trunk 0 naming no country
          } else if (n === 10 && dig[0] >= 2) {
            // Ten digits, first 2-9: North American national number.
            out[o++] = 43; out[o++] = 49; // "+1"
            for (let j = 0; j < 10; j++) out[o++] = dig[j] + 48;
            out[o++] = 10;
            continue;
          }
        }
        if (!bad) {
          const rem = n - off;
          let cl = 0, v = 0; // calling-code length and table value
          if (rem >= 1 && dig[off] === 1) { cl = 1; v = 2048; }
          else if (rem >= 2 && (v = T2[dig[off] * 10 + dig[off + 1]]) !== 0) cl = 2;
          else if (rem >= 3 && (v = T3[dig[off] * 100 + dig[off + 1] * 10 + dig[off + 2]]) !== 0) cl = 3;
          if (cl === 0) bad = 1;
          else {
            let ns = off + cl;      // national number start in dig
            let nl2 = rem - cl;     // national number length
            if ((v & 1) && nl2 > 0 && dig[ns] === 0) { ns++; nl2--; } // trunk 0
            const italy = cl === 2 && dig[off] === 3 && dig[off + 1] === 9;
            if (
              nl2 < 1 || nl2 > 11 || ((v >> 1) & (1 << nl2)) === 0 ||
              (dig[ns] === 0 && !italy) ||
              (cl === 1 && dig[ns] < 2)
            ) bad = 1;
            else {
              out[o++] = 43; // '+'
              for (let j = off; j < off + cl; j++) out[o++] = dig[j] + 48;
              for (let j = ns; j < n; j++) out[o++] = dig[j] + 48;
              out[o++] = 10;
              continue;
            }
          }
        }
      }
      // INVALID\n
      out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
      out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    }
    return out.subarray(0, o);
  }

  const argv = process.argv;
  if (argv.length > 2) {
    const res = solve(fs.readFileSync(argv[2]));
    if (argv.length > 3) fs.writeFileSync(argv[3], res);
    else fs.writeSync(1, res);
    return;
  }
  let name = null;
  try { name = fs.readdirSync("/input")[0]; } catch { name = null; }
  if (name) {
    const res = solve(fs.readFileSync("/input/" + name));
    const outName = name.endsWith(".in") ? name.slice(0, -3) + ".out" : name + ".out";
    fs.writeFileSync("/output/" + outName, res);
  } else {
    fs.writeSync(1, solve(fs.readFileSync(0)));
  }
}

if (typeof require !== "undefined") {
  main(require("node:fs"));
} else {
  import("node:fs").then(main);
}
