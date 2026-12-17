import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'image-swagger-'));
process.env.DATA_DIR = dataDir;
process.env.AUTH_DISABLED = 'true';

const userStub = http.createServer(function (req, res) {
    if (req.url === '/api/patients/3' || req.url === '/api/practitioners/9') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end('{}');
        return;
    }
    res.writeHead(404);
    res.end();
});

await new Promise(function (resolve) {
    userStub.listen(0, '127.0.0.1', resolve);
});
process.env.USER_SERVICE_URL = 'http://127.0.0.1:' + userStub.address().port;

const { createApp } = await import('../src/server.js');
const imageRepository = await import('../src/imageRepository.js');
await imageRepository.init();

const app = createApp();
const server = http.createServer(app);
await new Promise(function (resolve) {
    server.listen(0, '127.0.0.1', resolve);
});
const base = 'http://127.0.0.1:' + server.address().port;

test('läkare laddar upp bild, ritar och skriver text', async function () {
    const png = await sharp({
        create: { width: 40, height: 30, channels: 3, background: { r: 255, g: 255, b: 255 } },
    }).png().toBuffer();

    const form = new FormData();
    form.append('file', new Blob([png], { type: 'image/png' }), 'bild.png');
    form.append('patientId', '3');
    form.append('practitionerId', '9');
    form.append('encounterId', '4');

    const uploaded = await fetch(base + '/api/images', { method: 'POST', body: form });
    assert.equal(uploaded.status, 201);
    const image = await uploaded.json();
    assert.equal(image.patientId, 3);
    assert.equal(image.practitionerId, 9);
    assert.equal(image.contentType, 'image/png');

    const annotated = await fetch(base + '/api/images/' + image.id + '/annotate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
            practitionerId: 9,
            strokes: [{ points: [{ x: 2, y: 2 }, { x: 30, y: 20 }], color: 'red', width: 3 }],
            texts: [{ x: 4, y: 16, text: 'Fraktur', color: '#101828', size: 12 }],
        }),
    });
    assert.equal(annotated.status, 200);

    const listed = await fetch(base + '/api/images?patientId=3');
    assert.equal(listed.status, 200);
    const images = await listed.json();
    assert.equal(images.length, 1);
    assert.equal(images[0].id, image.id);

    const file = await fetch(base + '/api/images/' + image.id + '/file');
    assert.equal(file.status, 200);
    assert.equal(file.headers.get('content-type'), 'image/png');
    const bytes = Buffer.from(await file.arrayBuffer());
    assert.ok(bytes.length > png.length);
});

test('swagger beskriver bild-api:t', async function () {
    const spec = await fetch(base + '/openapi');
    assert.equal(spec.status, 200);
    const body = await spec.json();
    assert.equal(body.info.title, 'Image service');
    assert.ok(body.paths['/api/images']);
    assert.ok(body.paths['/api/images/{id}/annotate']);

    const ui = await fetch(base + '/swagger/');
    assert.equal(ui.status, 200);
    assert.match(await ui.text(), /swagger/i);
});

test.after(async function () {
    await new Promise(function (resolve) {
        server.close(resolve);
    });
    await new Promise(function (resolve) {
        userStub.close(resolve);
    });
    fs.rmSync(dataDir, { recursive: true, force: true });
});
