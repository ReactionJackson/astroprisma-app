const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
const UTF8_NAMES = 0x0800;
const VERSION = 20;

const CRC_TABLE = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

const crc32 = (bytes) => {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
};

const dosStamp = (date) => ({
  time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
  day: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
});

const header = (size, fields) => {
  const view = new DataView(new ArrayBuffer(size));
  fields.forEach(([at, value, bytes]) => (bytes === 4 ? view.setUint32(at, value, true) : view.setUint16(at, value, true)));
  return view;
};

export const zipFiles = (entries) => {
  const encoder = new TextEncoder();
  const { time, day } = dosStamp(new Date());
  const locals = [];
  const centrals = [];
  let offset = 0;

  entries.forEach(({ name, text }) => {
    const path = encoder.encode(name);
    const data = encoder.encode(text);
    const crc = crc32(data);

    locals.push(
      header(30, [[0, LOCAL, 4], [4, VERSION], [6, UTF8_NAMES], [10, time], [12, day], [14, crc, 4], [18, data.length, 4], [22, data.length, 4], [26, path.length]]),
      path,
      data,
    );
    centrals.push(
      header(46, [
        [0, CENTRAL, 4], [4, VERSION], [6, VERSION], [8, UTF8_NAMES], [12, time], [14, day],
        [16, crc, 4], [20, data.length, 4], [24, data.length, 4], [28, path.length], [42, offset, 4],
      ]),
      path,
    );
    offset += 30 + path.length + data.length;
  });

  const size = centrals.reduce((sum, part) => sum + part.byteLength, 0);
  const end = header(22, [[0, END, 4], [8, entries.length], [10, entries.length], [12, size, 4], [16, offset, 4]]);
  return new Blob([...locals, ...centrals, end], { type: "application/zip" });
};

export const unzipFile = (buffer, matches) => {
  const view = new DataView(buffer);
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== END) end -= 1;
  if (end < 0) return null;

  const decoder = new TextDecoder();
  let at = view.getUint32(end + 16, true);
  for (let index = 0; index < view.getUint16(end + 10, true); index += 1) {
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const name = decoder.decode(new Uint8Array(buffer, at + 46, nameLength));
    const local = view.getUint32(at + 42, true);

    if (matches(name)) {
      if (method !== 0) return null;
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      return decoder.decode(new Uint8Array(buffer, start, size));
    }
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return null;
};
