import { readFileSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { crc32, deflateSync, gzipSync } from 'node:zlib';

/**
 * Made-up exports of a dive computer and of Subsurface, and a picture. Every dive is in 1999 and
 * the serial number belongs to no computer. The PNF records follow packages/server/tests/pnf_builder.py.
 */

export interface MadeDive {
  /** The computer's dive number: keep it above any number the log knows. */
  number: number;
  /** Local wall-clock time, `1999-03-04T10:00:00`. */
  start: string;
  maxDepth: number;
}

const DEPTHS = [0, 6, 18, 12, 9, 5, 4, 0, 0];
const SECONDS = 2400;

const seconds = (start: string) => Math.floor(Date.parse(`${start}Z`) / 1000);

function record(kind: number, fields: [number, Buffer | number[]][] = []): Buffer {
  const raw = Buffer.alloc(32);
  raw[0] = kind;
  for (const [offset, value] of fields) Buffer.from(value).copy(raw, offset);
  return raw;
}

function int(value: number, size: number): number[] {
  return Array.from({ length: size }, (_, i) => Math.floor(value / 256 ** (size - 1 - i)) % 256);
}

function pnfBlob(dive: MadeDive, serial: number): Buffer {
  const depths = DEPTHS.map((depth) => (depth === 18 ? dive.maxDepth : depth));
  const step = SECONDS / (depths.length - 2);
  const records = [
    record(0x10, [
      [2, int(dive.number, 2)],
      [4, [55, 85]],
      [12, int(seconds(dive.start), 4)],
      [20, [32]],
    ]),
    record(0x11, [
      [16, int(1013, 2)],
      [18, int(serial, 4)],
    ]),
    record(0x12),
    record(0x13, [[3, int(1020, 2)]]),
    record(0x14, [
      [1, [1]],
      [16, [13]],
      [17, int(1, 2)],
    ]),
    record(0x15, [[23, int(step * 1000, 2)]]),
    ...depths.map((depth) =>
      record(0x01, [
        [1, int(Math.round(depth * 10), 2)],
        [8, [32, 0, 99]],
        [12, [0x10]],
        [14, [14]],
      ]),
    ),
    record(0x20, [
      [4, int(Math.round(dive.maxDepth * 10), 2)],
      [6, int(SECONDS, 3)],
      [12, int(seconds(dive.start) + SECONDS, 4)],
    ]),
    record(0xff, [
      [2, int(serial, 4)],
      [13, [6]],
    ]),
  ];
  const body = Buffer.concat(records);
  const length = Buffer.alloc(4);
  length.writeUInt32LE(body.length);
  return Buffer.concat([length, gzipSync(body)]);
}

/** A Shearwater Cloud database; without tables it is some other SQLite file. */
export function cloudExport(
  file: string,
  serial: number,
  dives: MadeDive[],
  tables = true,
): string {
  const db = new DatabaseSync(file);
  if (!tables) db.exec('CREATE TABLE notes (id integer primary key, body text)');
  else {
    db.exec(
      'CREATE TABLE log_data (log_id varchar primary key, file_name varchar, format varchar, data_bytes_1 blob);' +
        'CREATE TABLE dive_details (DiveId varchar primary key, SerialNumber varchar, DiveDate datetime, DiveNumber varchar)',
    );
    const name = serial.toString(16).toUpperCase().padStart(8, '0');
    for (const [index, dive] of dives.entries()) {
      const id = `72343176${String(seconds(dive.start)).padStart(10, '0')}`;
      db.prepare('INSERT INTO log_data VALUES (?, ?, ?, ?)').run(
        id,
        `Perdix AI[${name}]#${index}`,
        'sw-pnf',
        pnfBlob(dive, serial),
      );
      db.prepare('INSERT INTO dive_details VALUES (?, ?, ?, ?)').run(
        id,
        name,
        dive.start.replace('T', ' '),
        String(dive.number),
      );
    }
  }
  db.close();
  return file;
}

export function perdixXml(file: string, serial: number, dive: MadeDive): string {
  const [date, time] = dive.start.split('T') as [string, string];
  const at = (offset: number) =>
    new Date((seconds(dive.start) + offset) * 1000).toISOString().slice(0, 19);
  const samples = DEPTHS.map(
    (depth, i) =>
      `<diveLogRecord><currentTime>${i * 300_000}</currentTime><currentDepth>${depth === 18 ? dive.maxDepth : depth}</currentDepth><firstStopDepth>0</firstStopDepth><ttsMins>1</ttsMins><fractionO2>0.32</fractionO2><fractionHe>0</fractionHe><currentNdl>60</currentNdl><waterTemp>12</waterTemp></diveLogRecord>`,
  ).join('');
  writeFileSync(
    file,
    `<?xml version="1.0" encoding="utf-8"?><dive version="3"><diveLog><number>${dive.number}</number><gfMin>55</gfMin><gfMax>85</gfMax><startDate>${date} ${time}</startDate><endDate>${at(SECONDS).replace('T', ' ')}</endDate><maxDepth>${dive.maxDepth}</maxDepth><maxTime>${SECONDS}</maxTime><computerSerial>${serial.toString(16).toUpperCase()}</computerSerial><decoModel>0</decoModel><startSurfacePressure>1013</startSurfacePressure><diveLogRecords>${samples}</diveLogRecords></diveLog></dive>`,
  );
  return file;
}

export function subsurfaceFile(file: string, dive: MadeDive, site: string, buddy: string): string {
  const [date, time] = dive.start.split('T') as [string, string];
  writeFileSync(
    file,
    `<divelog program='subsurface' version='3'><divesites><site uuid='0a0b0c0d' name='${site}' gps='45.100000 1.200000'/></divesites><dives><dive number='${dive.number}' date='${date}' time='${time}' duration='40:00 min' divesiteid='0a0b0c0d'><buddy>${buddy}</buddy><divecomputer model='Journey computer'><depth max='${dive.maxDepth} m' mean='9.0 m'/><temperature water='12.0 C'/><sample time='0:00 min' depth='0.0 m'/><sample time='20:00 min' depth='${dive.maxDepth} m'/><sample time='40:00 min' depth='0.0 m'/></divecomputer></dive></dives></divelog>`,
  );
  return file;
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

/** A plain coloured PNG. */
export function picture(file: string, red = 40): string {
  const [width, height] = [640, 480];
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header.set([8, 2], 8);
  const row = Buffer.concat([
    Buffer.from([0]),
    Buffer.alloc(width * 3, Buffer.from([red, 90, 140])),
  ]);
  writeFileSync(
    file,
    Buffer.concat([
      Buffer.from('89504e470d0a1a0a', 'hex'),
      chunk('IHDR', header),
      chunk('IDAT', deflateSync(Buffer.concat(Array<Buffer>(height).fill(row)))),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
  return file;
}

export const textFile = (file: string, text: string): string => {
  writeFileSync(file, text);
  return file;
};

export const sizeOf = (file: string): number => readFileSync(file).length;
