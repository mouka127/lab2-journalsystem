import { createRemoteJWKSet, jwtVerify } from 'jose';

const issuer = process.env.KEYCLOAK_ISSUER || 'http://localhost:8180/realms/journal';
const keys = createRemoteJWKSet(new URL(
    process.env.KEYCLOAK_JWKS_URI || (issuer + '/protocol/openid-connect/certs')
));

function hasRole(roles, name) {
    return roles.includes(name);
}

export async function requireAuth(req, res, next) {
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
            issuer: issuer,
        });
        const roles = checked.payload.realm_access?.roles ?? [];
        const reader = hasRole(roles, 'PATIENT') || hasRole(roles, 'DOCTOR') || hasRole(roles, 'STAFF');
        const editor = hasRole(roles, 'DOCTOR') || hasRole(roles, 'STAFF');
        if (req.method === 'GET' && reader) {
            next();
            return;
        }
        if (req.method !== 'GET' && editor) {
            next();
            return;
        }
        res.status(403).json({ error: 'Behörighet saknas' });
    } catch (err) {
        res.status(401).json({ error: 'Ogiltig token' });
    }
}