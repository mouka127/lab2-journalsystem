import keycloak from './keycloak';

const API = '/api';

function authHeaders(extra) {
    return Object.assign({ Authorization: 'Bearer ' + keycloak.token }, extra);
}

async function post(path, body) {
    const res = await fetch(API + path, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(body),
    });

    if (!res.ok) {
        throw new Error('Request failed: ' + res.status);
    }

    const text = await res.text();
    if (text === '') {
        return null;
    }
    return JSON.parse(text);
}

async function get(path) {
    const res = await fetch(API + path, { headers: authHeaders() });
    if (!res.ok) {
        throw new Error('Request failed: ' + res.status);
    }
    return res.json();
}

export function createUser(body) {
    return post('/users/create', body);
}

export function login(body) {
    return post('/users/login', body);
}

export function createEncounter(body) {
    return post('/encounters/new', body);
}

export function createObservation(body) {
    return post('/observations/new', body);
}

export function createCondition(body) {
    return post('/conditions/new', body);
}

export async function getPatientInfo(patientId) {
    const patient = await get('/patients/' + patientId);
    const journal = await get('/patients/' + patientId + '/journal');
    patient.conditions = journal.conditions || [];
    patient.encounters = journal.encounters || [];
    return patient;
}

export function getAllPatients() {
    return get('/patients/all');
}

export function getPractitioners() {
    return get('/practitioners/all');
}

export function createThread(body) {
    return post('/messages/threads/new', body);
}

export function sendMessage(body) {
    return post('/messages/send', body);
}

export function getThreadsForPatient(patientId) {
    return get('/messages/threads/patient/' + patientId);
}

export function getThreadsForPractitioner(practitionerId) {
    return get('/messages/threads/practitioner/' + practitionerId);
}

export function getMessagesInThread(threadId) {
    return get('/messages/thread/' + threadId);
}

function queryString(params) {
    const search = new URLSearchParams();
    const keys = Object.keys(params);
    for (let i = 0; i < keys.length; i++) {
        const value = params[keys[i]];
        if (value !== undefined && value !== null && String(value).trim() !== '') {
            search.set(keys[i], value);
        }
    }
    const text = search.toString();
    if (text === '') {
        return '';
    }
    return '?' + text;
}

export function searchPatients(params) {
    return get('/search/patients' + queryString(params));
}

export function searchPractitioners(name) {
    return get('/search/practitioners' + queryString({ name: name }));
}

export function searchPractitionerPatients(practitionerId) {
    return get('/search/practitioners/' + practitionerId + '/patients');
}

export function searchPractitionerEncounters(practitionerId, date) {
    return get('/search/practitioners/' + practitionerId + '/encounters?date=' + encodeURIComponent(date));
}

export function listImages(patientId) {
    return get('/images?patientId=' + patientId);
}

export async function loadImageObjectUrl(id) {
    const res = await fetch(API + '/images/' + id + '/file', { headers: authHeaders() });
    if (!res.ok) {
        throw new Error('Request failed: ' + res.status);
    }
    return URL.createObjectURL(await res.blob());
}

export async function uploadImage(file, patientId, practitionerId, encounterId) {
    const body = new FormData();
    body.append('file', file);
    body.append('patientId', String(patientId));
    body.append('practitionerId', String(practitionerId));
    if (encounterId !== undefined && encounterId !== null && encounterId !== '') {
        body.append('encounterId', String(encounterId));
    }
    const res = await fetch(API + '/images', { method: 'POST', headers: authHeaders(), body: body });
    if (!res.ok) {
        throw new Error('Request failed: ' + res.status);
    }
    return res.json();
}

export function annotateImage(id, body) {
    return post('/images/' + id + '/annotate', body);
}