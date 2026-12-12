// Firebase web config for project forge-6726d.
// authDomain is <project-id>.web.app so sign-in stays on the app's own domain. These values are public; firestore.rules protects the data.
const liveConfig = {
  apiKey: 'AIzaSyCooLks5mcJkMRnf9clA6PT2KA0wr1Kj-0',
  authDomain: 'forge-6726d.web.app',
  projectId: 'forge-6726d',
  appId: '1:498296540233:web:359391bc50fcda8eeb8398',
};

/** Local test mode (npm run dev:local) and the data tests talk to the emulators on this PC. */
export const useEmulators = import.meta.env.MODE === 'emulator' || import.meta.env.MODE === 'test';

export const firebaseConfig = useEmulators
  ? { apiKey: 'demo-key', authDomain: 'localhost', projectId: 'demo-forge', appId: 'demo-app' }
  : liveConfig;

export const isConfigured = Object.values(firebaseConfig).every(Boolean);
