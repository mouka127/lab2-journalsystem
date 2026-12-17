import { createRemoteJWKSet, jwtVerify } from 'jose';

const keys = createRemoteJWKSet(new URL(
    'http://localhost:8180/realms/journal/protocol/openid-connect/certs'
));

export async function requireDoctor(req, res, next) {
    if (process.env.AUTH_DISABLED === 'true') {
        next();
        return;
    }
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (token === '') {
        res.status(401).json({ error: 'Token saknas' });
        return;
    }
    try {
        const checked = await jwtVerify(token, keys, {
            issuer: 'http://localhost:8180/realms/journal',
        });
        const roles = checked.payload.realm_access?.roles ?? [];
        if (!roles.includes('DOCTOR')) {
            res.status(403).json({ error: 'Endast läkare' });
            return;
        }
        next();
    } catch (err) {
        res.status(401).json({ error: 'Ogiltig token' });
    }
}