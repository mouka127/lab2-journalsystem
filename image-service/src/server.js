import express from 'express';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import swaggerUi from 'swagger-ui-express';
import apiExceptionHandler from './apiExceptionHandler.js';
import imageController from './imageController.js';
import * as imageRepository from './imageRepository.js';
import { requireDoctor } from './auth.js';

const PORT = Number(process.env.PORT || 8080);
const openApi = JSON.parse(readFileSync(new URL('./openapi.json', import.meta.url), 'utf8'));

export function createApp() {
    const app = express();
    app.use(express.json({ limit: '5mb' }));
    app.use(function (req, res, next) {
        res.set('Access-Control-Allow-Origin', '*');
        res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        if (req.method === 'OPTIONS') {
            res.sendStatus(204);
            return;
        }
        next();
    });

    app.get('/health', function (req, res) {
        res.type('text/plain').send('UP');
    });

    app.get('/openapi', function (req, res) {
        res.json(openApi);
    });
    app.use('/swagger', swaggerUi.serve, swaggerUi.setup(openApi));

    app.use('/api/images', requireDoctor);
    app.use('/api/images', imageController);
    app.use(apiExceptionHandler);
    return app;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
    await imageRepository.init();
    createApp().listen(PORT, function () {
        console.log('image-service on ' + PORT);
    });
}
