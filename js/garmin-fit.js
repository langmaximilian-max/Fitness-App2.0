// ═══════════════════════════════════════════════════════════════
// GARMIN .FIT BINARY ENCODER — StrengthIQ (Iteration 6)
// Zero-dependency, spec-compliant FIT 2.0 Strength Training Activity Encoder
// ═══════════════════════════════════════════════════════════════

(function(root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof window !== 'undefined') {
    window.GarminFit = api;
    window.exportWorkoutToGarminFit = api.exportWorkoutToGarminFit;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';

  // FIT Epoch: 1989-12-31T00:00:00Z in Unix seconds
  var FIT_EPOCH_OFFSET = 631065600;

  // Official Garmin FIT CRC-16 nibble lookup table
  var CRC_TABLE = [
    0x0000, 0xCC01, 0xD801, 0x1401,
    0xF001, 0x3C01, 0x2801, 0xE401,
    0xA001, 0x6C01, 0x7801, 0xB401,
    0x5001, 0x9C01, 0x8801, 0x4401
  ];

  // FIT Base Types
  var BASE_TYPE = {
    ENUM:   0x00, // 1 byte
    UINT8:  0x02, // 1 byte
    UINT16: 0x84, // 2 bytes (endian-capable)
    UINT32: 0x86  // 4 bytes (endian-capable)
  };

  // Standard Garmin FIT exercise_category IDs
  var FIT_CATEGORY = {
    BENCH_PRESS:       0,
    CALF_RAISE:        4,
    CURL:              7,
    DEADLIFT:          8,
    FLYE:              10,
    LATERAL_RAISE:     12,
    LEG_CURL:          14,
    LUNGE:             15,
    PULL_UP:           17,
    PLANK:             19,
    PUSH_UP:           20,
    ROW:               23,
    SHOULDER_PRESS:    24,
    SQUAT:             28,
    TRICEPS_EXTENSION: 30,
    UNKNOWN:           65534
  };

  function fitCrc16(bytes, start, end) {
    var crc = 0;
    var s = start || 0;
    var e = (end !== undefined && end !== null) ? end : bytes.length;
    for (var i = s; i < e; i++) {
      var byte = bytes[i] & 0xFF;
      var tmp = CRC_TABLE[crc & 0x0F];
      crc = (crc >> 4) & 0x0FFF;
      crc = crc ^ tmp ^ CRC_TABLE[byte & 0x0F];

      tmp = CRC_TABLE[crc & 0x0F];
      crc = (crc >> 4) & 0x0FFF;
      crc = crc ^ tmp ^ CRC_TABLE[(byte >> 4) & 0x0F];
    }
    return crc & 0xFFFF;
  }

  function toFitTimestamp(unixMs) {
    var sec = Math.floor((Number(unixMs) || Date.now()) / 1000);
    var fitSec = sec - FIT_EPOCH_OFFSET;
    return fitSec > 0 ? (fitSec >>> 0) : 0;
  }

  function mapExerciseToFitCategory(exName) {
    var n = String(exName || '').toLowerCase();
    // Specific matches first before broader ones
    if (/bankdrück|bench|chest press|brustpresse|floor press/.test(n)) return FIT_CATEGORY.BENCH_PRESS;
    if (/kniebeug|squat|beinpresse|leg press|hackenschmidt|hack squat|beinstrecker|leg ext/.test(n)) return FIT_CATEGORY.SQUAT;
    if (/kreuzheb|deadlift|rdl|rumänisch|hip thrust|good morning/.test(n)) return FIT_CATEGORY.DEADLIFT;
    if (/rudern|row|t-bar/.test(n)) return FIT_CATEGORY.ROW;
    if (/schulterdrück|shoulder press|overhead press|ohp|military|arnold press/.test(n)) return FIT_CATEGORY.SHOULDER_PRESS;
    if (/beinbeuger|leg curl|hamstring curl/.test(n)) return FIT_CATEGORY.LEG_CURL;
    if (/curl|bizeps|hammer|scott|preacher/.test(n)) return FIT_CATEGORY.CURL;
    if (/trizeps|tricep|skull|pushdown|french press|overhead ext|dips|kickback/.test(n)) return FIT_CATEGORY.TRICEPS_EXTENSION;
    if (/klimmzug|klimmzüg|pull-up|pullup|chin-up|latzug|lat pull|pulldown/.test(n)) return FIT_CATEGORY.PULL_UP;
    if (/liegestütz|push-up|pushup/.test(n)) return FIT_CATEGORY.PUSH_UP;
    if (/plank|unterarmstütz|hollow|ab wheel|crunch|sit-up|beinheben/.test(n)) return FIT_CATEGORY.PLANK;
    if (/ausfallschritt|lunge|split squat|bulgarisch|step-up/.test(n)) return FIT_CATEGORY.LUNGE;
    if (/fliegende|flye|fly|butterfly|pec deck|cable cross/.test(n)) return FIT_CATEGORY.FLYE;
    if (/seitheben|lateral raise|frontheben|face pull|reverse fly|vorg.*heben/.test(n)) return FIT_CATEGORY.LATERAL_RAISE;
    if (/waden|calf/.test(n)) return FIT_CATEGORY.CALF_RAISE;
    return FIT_CATEGORY.UNKNOWN;
  }

  // Growable little-endian byte writer
  function ByteWriter() {
    this.buf = [];
  }
  ByteWriter.prototype.u8 = function(v) {
    this.buf.push(v & 0xFF);
  };
  ByteWriter.prototype.u16 = function(v) {
    var x = v & 0xFFFF;
    this.buf.push(x & 0xFF, (x >>> 8) & 0xFF);
  };
  ByteWriter.prototype.u32 = function(v) {
    var x = v >>> 0;
    this.buf.push(x & 0xFF, (x >>> 8) & 0xFF, (x >>> 16) & 0xFF, (x >>> 24) & 0xFF);
  };
  ByteWriter.prototype.writeDefinition = function(localMsgNum, globalMsgNum, fields) {
    // Definition record header: bit 6 = 1 (0x40), bits 0-3 = localMsgNum
    this.u8(0x40 | (localMsgNum & 0x0F));
    this.u8(0); // reserved
    this.u8(0); // architecture: 0 = little-endian
    this.u16(globalMsgNum);
    this.u8(fields.length);
    for (var i = 0; i < fields.length; i++) {
      this.u8(fields[i].num);
      this.u8(fields[i].size);
      this.u8(fields[i].type);
    }
  };
  ByteWriter.prototype.writeData = function(localMsgNum, fields, values) {
    // Data record header: bit 6 = 0, bits 0-3 = localMsgNum
    this.u8(localMsgNum & 0x0F);
    for (var i = 0; i < fields.length; i++) {
      var f = fields[i];
      var val = values[i];
      if (f.size === 1) this.u8(val);
      else if (f.size === 2) this.u16(val);
      else if (f.size === 4) this.u32(val);
    }
  };
  ByteWriter.prototype.toUint8Array = function() {
    return new Uint8Array(this.buf);
  };

  // Message field schemas
  var FILE_ID_FIELDS = [
    { num: 0, size: 1, type: BASE_TYPE.ENUM },   // type (4 = activity)
    { num: 1, size: 2, type: BASE_TYPE.UINT16 }, // manufacturer (1 = garmin)
    { num: 2, size: 2, type: BASE_TYPE.UINT16 }, // product (0)
    { num: 4, size: 4, type: BASE_TYPE.UINT32 }  // time_created
  ];

  var SPORT_FIELDS = [
    { num: 0, size: 1, type: BASE_TYPE.ENUM },   // sport (10 = training)
    { num: 1, size: 1, type: BASE_TYPE.ENUM }    // sub_sport (20 = strength_training)
  ];

  var EVENT_FIELDS = [
    { num: 253, size: 4, type: BASE_TYPE.UINT32 }, // timestamp
    { num: 0,   size: 1, type: BASE_TYPE.ENUM },   // event (0 = timer)
    { num: 1,   size: 1, type: BASE_TYPE.ENUM }    // event_type (0 = start, 4 = stop_all)
  ];

  var SET_FIELDS = [
    { num: 254, size: 4, type: BASE_TYPE.UINT32 }, // timestamp
    { num: 0,   size: 4, type: BASE_TYPE.UINT32 }, // duration (ms, scale 1000)
    { num: 3,   size: 2, type: BASE_TYPE.UINT16 }, // repetitions
    { num: 4,   size: 2, type: BASE_TYPE.UINT16 }, // weight (scale 16 -> kg * 16)
    { num: 5,   size: 1, type: BASE_TYPE.UINT8 },  // set_type (1 = active, 0 = rest)
    { num: 6,   size: 4, type: BASE_TYPE.UINT32 }, // start_time
    { num: 7,   size: 2, type: BASE_TYPE.UINT16 }, // category (exercise_category)
    { num: 9,   size: 2, type: BASE_TYPE.UINT16 }  // weight_display_unit (1 = kg)
  ];

  var LAP_FIELDS = [
    { num: 253, size: 4, type: BASE_TYPE.UINT32 }, // timestamp
    { num: 2,   size: 4, type: BASE_TYPE.UINT32 }, // start_time
    { num: 7,   size: 4, type: BASE_TYPE.UINT32 }, // total_elapsed_time (ms)
    { num: 8,   size: 4, type: BASE_TYPE.UINT32 }, // total_timer_time (ms)
    { num: 25,  size: 1, type: BASE_TYPE.ENUM },   // sport (10)
    { num: 39,  size: 1, type: BASE_TYPE.ENUM }    // sub_sport (20)
  ];

  var SESSION_FIELDS = [
    { num: 253, size: 4, type: BASE_TYPE.UINT32 }, // timestamp
    { num: 2,   size: 4, type: BASE_TYPE.UINT32 }, // start_time
    { num: 5,   size: 1, type: BASE_TYPE.ENUM },   // sport (10)
    { num: 6,   size: 1, type: BASE_TYPE.ENUM },   // sub_sport (20)
    { num: 7,   size: 4, type: BASE_TYPE.UINT32 }, // total_elapsed_time (ms)
    { num: 8,   size: 4, type: BASE_TYPE.UINT32 }, // total_timer_time (ms)
    { num: 11,  size: 2, type: BASE_TYPE.UINT16 }  // total_calories (kcal)
  ];

  var ACTIVITY_FIELDS = [
    { num: 253, size: 4, type: BASE_TYPE.UINT32 }, // timestamp
    { num: 0,   size: 4, type: BASE_TYPE.UINT32 }, // total_timer_time (ms)
    { num: 1,   size: 2, type: BASE_TYPE.UINT16 }, // num_sessions (1)
    { num: 2,   size: 1, type: BASE_TYPE.ENUM },   // type (0 = manual)
    { num: 3,   size: 1, type: BASE_TYPE.ENUM },   // event (26 = activity)
    { num: 4,   size: 1, type: BASE_TYPE.ENUM },   // event_type (1 = stop)
    { num: 5,   size: 4, type: BASE_TYPE.UINT32 }  // local_timestamp
  ];

  function _resolveWorkoutStartEndMs(wk) {
    var startMs = wk.startedAt ? Date.parse(wk.startedAt) : NaN;
    var endMs = wk.finishedAt ? Date.parse(wk.finishedAt) : NaN;

    if (isNaN(startMs)) {
      if (wk.date) {
        startMs = Date.parse(wk.date + 'T17:00:00');
      }
      if (isNaN(startMs)) startMs = Date.now() - 45 * 60000;
    }

    // Count total sets for sensible fallback duration
    var totalSets = 0;
    (wk.exercises || []).forEach(function(ex) {
      totalSets += (ex && ex.sets) ? ex.sets.length : 0;
    });
    var estDurationMs = Math.max(10 * 60000, totalSets * 135 * 1000); // ~2m15s per set incl. rest

    if (isNaN(endMs) || endMs <= startMs) {
      endMs = startMs + estDurationMs;
    } else if (endMs - startMs > 6 * 3600000) {
      // Cap obviously forgotten open sessions at realistic duration
      endMs = startMs + estDurationMs;
    }
    return { startMs: startMs, endMs: endMs };
  }

  /**
   * Encode a StrengthIQ workout object into a spec-compliant Garmin .FIT binary Uint8Array.
   * @param {Object} wk - StrengthIQ workout object
   * @returns {Uint8Array}
   */
  function encodeWorkoutToFit(wk) {
    if (!wk || typeof wk !== 'object') {
      throw new Error('Invalid workout object for FIT export');
    }

    var times = _resolveWorkoutStartEndMs(wk);
    var startMs = times.startMs;
    var endMs = times.endMs;
    var startFit = toFitTimestamp(startMs);
    var endFit = toFitTimestamp(endMs);
    var totalElapsedMs = Math.max(1000, Math.round(endMs - startMs));

    // Local timezone offset in seconds for activity.local_timestamp
    var tzOffsetSec = -new Date(endMs).getTimezoneOffset() * 60;
    var localEndFit = (endFit + tzOffsetSec) >>> 0;

    // Collect valid sets
    var activeSets = [];
    (wk.exercises || []).forEach(function(ex) {
      if (!ex || !Array.isArray(ex.sets)) return;
      var cat = mapExerciseToFitCategory(ex.name);
      ex.sets.forEach(function(s) {
        if (!s) return;
        var reps = parseInt(s.reps, 10) || 0;
        var kg = parseFloat(s.kg) || 0;
        if (s.done || reps > 0 || kg > 0) {
          activeSets.push({
            exName: ex.name,
            category: cat,
            reps: Math.max(0, Math.min(65534, reps)),
            kg: Math.max(0, kg),
            isWarmup: s.type === 'W'
          });
        }
      });
    });

    // Distribute active sets & rest sets evenly across the workout window
    var setRecords = [];
    var nActive = activeSets.length;
    if (nActive > 0) {
      var totalSec = Math.max(nActive * 45, Math.round(totalElapsedMs / 1000));
      var slotSec = totalSec / nActive;
      var activeSec = Math.max(15, Math.min(60, Math.round(slotSec * 0.35)));
      var restSec = Math.max(10, Math.round(slotSec - activeSec));
      var cursorFit = startFit;

      for (var i = 0; i < nActive; i++) {
        var st = activeSets[i];
        var sStart = cursorFit;
        var sEnd = sStart + activeSec;
        var weightEncoded = Math.min(65534, Math.max(0, Math.round(st.kg * 16)));
        setRecords.push({
          timestamp: sEnd,
          durationMs: activeSec * 1000,
          reps: st.reps,
          weight: weightEncoded,
          setType: 1, // active
          startTime: sStart,
          category: st.category,
          weightUnit: 1 // kg
        });
        cursorFit = sEnd;

        // Insert rest interval between sets (except after final set)
        if (i < nActive - 1) {
          var rStart = cursorFit;
          var rEnd = rStart + restSec;
          setRecords.push({
            timestamp: rEnd,
            durationMs: restSec * 1000,
            reps: 0,
            weight: 0,
            setType: 0, // rest
            startTime: rStart,
            category: FIT_CATEGORY.UNKNOWN,
            weightUnit: 1 // kg
          });
          cursorFit = rEnd;
        }
      }
      if (cursorFit > endFit) {
        endFit = cursorFit;
        totalElapsedMs = Math.max(1000, (endFit - startFit) * 1000);
        localEndFit = (endFit + tzOffsetSec) >>> 0;
      }
    }

    // Estimate calories (~5.5 kcal/min for strength training + volume bonus)
    var durationMin = totalElapsedMs / 60000;
    var totalVolumeKg = activeSets.reduce(function(sum, s) { return sum + (s.kg * s.reps); }, 0);
    var estCalories = Math.max(10, Math.min(65534, Math.round(durationMin * 5.5 + totalVolumeKg * 0.008)));

    var dataWriter = new ByteWriter();

    // 1. file_id (global 0, local 0)
    dataWriter.writeDefinition(0, 0, FILE_ID_FIELDS);
    dataWriter.writeData(0, FILE_ID_FIELDS, [4, 1, 0, startFit]);

    // 2. sport (global 12, local 1)
    dataWriter.writeDefinition(1, 12, SPORT_FIELDS);
    dataWriter.writeData(1, SPORT_FIELDS, [10, 20]);

    // 3. event (global 21, local 2) — timer start
    dataWriter.writeDefinition(2, 21, EVENT_FIELDS);
    dataWriter.writeData(2, EVENT_FIELDS, [startFit, 0, 0]);

    // 4. set (global 225, local 3)
    if (setRecords.length > 0) {
      dataWriter.writeDefinition(3, 225, SET_FIELDS);
      for (var j = 0; j < setRecords.length; j++) {
        var r = setRecords[j];
        dataWriter.writeData(3, SET_FIELDS, [
          r.timestamp,
          r.durationMs,
          r.reps,
          r.weight,
          r.setType,
          r.startTime,
          r.category,
          r.weightUnit
        ]);
      }
    }

    // 5. event — timer stop_all
    dataWriter.writeData(2, EVENT_FIELDS, [endFit, 0, 4]);

    // 6. lap (global 19, local 4)
    dataWriter.writeDefinition(4, 19, LAP_FIELDS);
    dataWriter.writeData(4, LAP_FIELDS, [endFit, startFit, totalElapsedMs, totalElapsedMs, 10, 20]);

    // 7. session (global 18, local 5)
    dataWriter.writeDefinition(5, 18, SESSION_FIELDS);
    dataWriter.writeData(5, SESSION_FIELDS, [endFit, startFit, 10, 20, totalElapsedMs, totalElapsedMs, estCalories]);

    // 8. activity (global 34, local 6)
    dataWriter.writeDefinition(6, 34, ACTIVITY_FIELDS);
    dataWriter.writeData(6, ACTIVITY_FIELDS, [endFit, totalElapsedMs, 1, 0, 26, 1, localEndFit]);

    var dataBytes = dataWriter.toUint8Array();
    var dataSize = dataBytes.length;

    // Build 14-byte FIT header
    var header = new Uint8Array(14);
    header[0] = 14;         // header size
    header[1] = 0x20;       // protocol version 2.0
    header[2] = 2132 & 0xFF;
    header[3] = (2132 >>> 8) & 0xFF; // profile version 2132 (LE)
    header[4] = dataSize & 0xFF;
    header[5] = (dataSize >>> 8) & 0xFF;
    header[6] = (dataSize >>> 16) & 0xFF;
    header[7] = (dataSize >>> 24) & 0xFF;
    header[8] = 0x2E;       // '.'
    header[9] = 0x46;       // 'F'
    header[10] = 0x49;      // 'I'
    header[11] = 0x54;      // 'T'
    var headerCrc = fitCrc16(header, 0, 12);
    header[12] = headerCrc & 0xFF;
    header[13] = (headerCrc >>> 8) & 0xFF;

    // Assemble full file: header (14) + data (dataSize) + file CRC (2)
    var out = new Uint8Array(14 + dataSize + 2);
    out.set(header, 0);
    out.set(dataBytes, 14);
    var fileCrc = fitCrc16(out, 0, 14 + dataSize);
    out[14 + dataSize] = fileCrc & 0xFF;
    out[14 + dataSize + 1] = (fileCrc >>> 8) & 0xFF;

    return out;
  }

  function buildFitFilename(wk) {
    var date = (wk && wk.date) ? String(wk.date) : new Date().toISOString().split('T')[0];
    var cleanName = String((wk && wk.name) || 'Workout')
      .replace(/[äÄ]/g, 'ae').replace(/[öÖ]/g, 'oe').replace(/[üÜ]/g, 'ue').replace(/ß/g, 'ss')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32) || 'Workout';
    return 'StrengthIQ_' + date + '_' + cleanName + '.fit';
  }

  function exportWorkoutToGarminFit(wid) {
    try {
      var list = (typeof WKS !== 'undefined' && Array.isArray(WKS)) ? WKS : [];
      var wk = (typeof wid === 'object' && wid !== null)
        ? wid
        : list.find(function(w) { return String(w.id) === String(wid); });
      if (!wk) {
        if (typeof showToast === 'function') showToast('Training nicht gefunden');
        return false;
      }
      var fitBytes = encodeWorkoutToFit(wk);
      var filename = buildFitFilename(wk);
      var blob = new Blob([fitBytes], { type: 'application/octet-stream' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function() { try { URL.revokeObjectURL(url); } catch (e) {} }, 2000);
      if (typeof showToast === 'function') showToast('⌚ Garmin .FIT exportiert: ' + filename);
      return true;
    } catch (e) {
      console.error('Garmin FIT export error:', e);
      if (typeof showToast === 'function') showToast('⚠️ .FIT-Export fehlgeschlagen');
      return false;
    }
  }

  return {
    FIT_EPOCH_OFFSET: FIT_EPOCH_OFFSET,
    FIT_CATEGORY: FIT_CATEGORY,
    fitCrc16: fitCrc16,
    toFitTimestamp: toFitTimestamp,
    mapExerciseToFitCategory: mapExerciseToFitCategory,
    encodeWorkoutToFit: encodeWorkoutToFit,
    buildFitFilename: buildFitFilename,
    exportWorkoutToGarminFit: exportWorkoutToGarminFit
  };
});
