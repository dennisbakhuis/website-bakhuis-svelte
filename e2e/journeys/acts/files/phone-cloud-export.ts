import { rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { gzipSync } from 'node:zlib';

/**
 * A Shearwater Cloud export with made-up Perdix dives, after the server's tests
 * (tests/pnf_builder.py). Every call takes its own serial, so the dives are always new.
 */

const RECORD = 32;

export interface PhoneDive {
  number: number;
  /** Local time as written by the computer. */
  start: Date;
  maxDepth: number;
  minutes: number;
}

function record(kind: number, fields: Record<number, Buffer> = {}): Buffer {
  const raw = Buffer.alloc(RECORD);
  raw[0] = kind;
  for (const [offset, value] of Object.entries(fields)) value.copy(raw, Number(offset));
  return raw;
}

function int(value: number, size: number): Buffer {
  const raw = Buffer.alloc(size);
  raw.writeUIntBE(value, 0, size);
  return raw;
}

const bytes = (...values: number[]) => Buffer.from(values);
const seconds = (moment: Date) => Math.floor(moment.getTime() / 1000);

function blob(dive: PhoneDive, serial: number): Buffer {
  const duration = dive.minutes * 60;
  const profile = [0, dive.maxDepth / 2, dive.maxDepth, dive.maxDepth / 2, 3, 0, 0];
  const depths = Array.from(
    { length: duration / 10 },
    (_, index) => profile[Math.floor((index / (duration / 10)) * profile.length)]!,
  );
  const records = [
    record(0x10, {
      2: int(dive.number, 2),
      4: bytes(55, 85),
      12: int(seconds(dive.start), 4),
      20: bytes(32),
    }),
    record(0x11, { 16: int(1013, 2), 18: int(serial, 4) }),
    record(0x12),
    record(0x13, { 3: int(1020, 2) }),
    record(0x14, { 1: bytes(1), 16: bytes(13), 17: int(1, 2) }),
    record(0x15, { 23: int(10_000, 2) }),
    ...depths.map((depth) =>
      record(0x01, {
        1: int(Math.round(depth * 10), 2),
        8: bytes(32, 0, 99),
        12: bytes(0x10),
        14: bytes(20),
      }),
    ),
    record(0x20, {
      4: int(Math.round(dive.maxDepth * 10), 2),
      6: int(duration, 3),
      12: int(seconds(dive.start) + duration, 4),
    }),
    record(0xff, { 2: int(serial, 4), 13: bytes(6) }),
  ];
  const body = Buffer.concat(records);
  const length = Buffer.alloc(4);
  length.writeUInt32LE(body.length);
  return Buffer.concat([length, gzipSync(body)]);
}

export function writeCloudExport(file: string, serial: number, dives: PhoneDive[]): void {
  rmSync(file, { force: true });
  const database = new DatabaseSync(file);
  const serialText = serial.toString(16).toUpperCase();
  database.exec(
    'CREATE TABLE log_data (log_id varchar primary key not null, file_name varchar, format varchar, data_bytes_1 blob)',
  );
  database.exec(
    'CREATE TABLE dive_details (DiveId varchar primary key not null, SerialNumber varchar, DiveDate datetime, DiveNumber varchar)',
  );
  dives.forEach((dive, index) => {
    const id = `72343176${String(seconds(dive.start)).padStart(10, '0')}`;
    database
      .prepare('INSERT INTO log_data VALUES (?, ?, ?, ?)')
      .run(id, `Perdix AI[${serialText}]#${index}`, 'sw-pnf', blob(dive, serial));
    database
      .prepare('INSERT INTO dive_details VALUES (?, ?, ?, ?)')
      .run(
        id,
        serialText,
        dive.start.toISOString().slice(0, 19).replace('T', ' '),
        String(dive.number),
      );
  });
  database.close();
}
