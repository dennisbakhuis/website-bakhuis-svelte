/**
 * Stands in for the public Overpass servers: the containers know their host names as this one
 * (compose.yml), so the server's own code runs unchanged and nothing leaves the Mac. It draws a
 * lake shore, a jetty and a wreck around the point in the question. While the file `down` exists
 * it answers 504, for the journey that sees Overpass fail.
 */
import { existsSync, readFileSync } from 'node:fs';
import https from 'node:https';

const DIR = '/overpass';
const HOSTS = ['overpass-api.de', 'overpass.kumi.systems', 'lz4.overpass-api.de'];

function answer(lat, lon) {
  const at = (east, south) => ({
    lat: lat - south / 110574,
    lon: lon + east / (111320 * Math.cos((lat * Math.PI) / 180)),
  });
  const ring = Array.from({ length: 25 }, (_, i) => {
    const angle = (i / 24) * 2 * Math.PI;
    return at(260 * Math.cos(angle), 180 * Math.sin(angle) + 20 * Math.sin(3 * angle));
  });
  const line = (id, tags, points) => ({
    type: 'way',
    id,
    tags,
    nodes: points.map((_, i) => id * 100 + (i % 24)),
    geometry: points,
  });
  return {
    version: 0.6,
    generator: 'journey stub',
    elements: [
      line(1001, { natural: 'water', name: 'Testplas' }, ring),
      line(1002, { man_made: 'pier' }, [at(-258, 0), at(-215, 5)]),
      { type: 'node', id: 1003, ...at(90, -60), tags: { historic: 'wreck', name: 'Testwrak' } },
    ],
  };
}

https
  .createServer(
    { key: readFileSync(`${DIR}/key.pem`), cert: readFileSync(`${DIR}/cert.pem`) },
    (request, response) => {
      let body = '';
      request.on('data', (chunk) => (body += chunk));
      request.on('end', () => {
        const query = new URLSearchParams(body).get('data') ?? '';
        const point = /around:\d+,(-?[\d.]+),(-?[\d.]+)/.exec(query);
        const down = existsSync(`${DIR}/down`) || !point || !HOSTS.includes(request.headers.host);
        response.writeHead(down ? 504 : 200, { 'content-type': 'application/json' });
        response.end(down ? '{}' : JSON.stringify(answer(Number(point[1]), Number(point[2]))));
      });
    },
  )
  .listen(443);
