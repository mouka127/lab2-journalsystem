import DoctorPage from './pages/DoctorPage';
import PatientPage from './pages/PatientPage';
import keycloak from './keycloak';

function currentUser() {
    const parsed = keycloak.tokenParsed || {};
    const roles = parsed.realm_access && parsed.realm_access.roles ? parsed.realm_access.roles : [];
    let role = 'PATIENT';
    if (roles.includes('DOCTOR')) {
        role = 'DOCTOR';
    } else if (roles.includes('STAFF')) {
        role = 'STAFF';
    }
    return {
        firstName: parsed.given_name || parsed.preferred_username || '',
        role: role,
        userId: Number(parsed.userId || 0),
        patientId: Number(parsed.patientId || 0),
        practitionerId: Number(parsed.practitionerId || 0),
    };
}

export default function App() {
    const user = currentUser();

    function logout() {
        keycloak.logout({ redirectUri: window.location.origin });
    }

    if (user.role === 'DOCTOR' || user.role === 'STAFF') {
        return <DoctorPage user={user} onLogout={logout} />;
    }

    return <PatientPage user={user} onLogout={logout} />;
}
